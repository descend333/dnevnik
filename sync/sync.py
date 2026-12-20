#!/usr/bin/env python3
"""Синхронизация дневника «Моя школа» (Госуслуги) в web/data.json.

Только стандартная библиотека Python — устанавливать зависимости не нужно.

Использование:
    python sync/sync.py                  # POST-запрос к datamart и обновление web/data.json
    python sync/sync.py --from-file      # разобрать sync/raw_response.json без сети
    python sync/sync.py --from-file path/to/raw.json
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import time
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Iterable
from urllib import error as urlerror
from urllib import request as urlrequest
from urllib.parse import urljoin

BASE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BASE_DIR.parent
ENV_PATH = BASE_DIR / ".env"
RAW_PATH = BASE_DIR / "raw_response.json"
WEB_DATA_PATH = PROJECT_DIR / "web" / "data.json"

API_URL = "https://www.gosuslugi.ru/api/myschool/v1/datamart"
ORIGIN = "https://www.gosuslugi.ru"
REFERER = "https://www.gosuslugi.ru/school/homework"
OBJ_TYPES = ("student_events", "student_lessons", "student_homeworks_materials")
USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
REQUEST_TIMEOUT = 45


class ConfigError(Exception):
    """Не заполнены переменные окружения."""


class AuthError(Exception):
    """Cookie недействителен (HTTP 401/403)."""


class SyncError(Exception):
    """Сетевая или серверная ошибка."""


class ParseError(Exception):
    """Ответ получен, но его структуру не удалось разобрать."""

    def __init__(self, message: str, diagnostics: dict[str, Any] | None = None) -> None:
        super().__init__(message)
        self.diagnostics = diagnostics


# --------------------------------------------------------------------------- .env и настройки


def load_dotenv(path: Path = ENV_PATH) -> None:
    """Загрузить KEY=VALUE из .env, не перезатирая уже заданные переменные окружения."""
    if not path.is_file():
        return
    try:
        lines = path.read_text(encoding="utf-8-sig").splitlines()
    except OSError as exc:
        raise ConfigError(f"Не удалось прочитать {path}: {exc}") from exc

    for raw_line in lines:
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if line.lower().startswith("export "):
            line = line[7:].lstrip()
        if "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
            quote = value[0]
            value = value[1:-1]
            if quote == '"':
                value = (
                    value.replace("\\n", "\n")
                    .replace('\\"', '"')
                    .replace("\\\\", "\\")
                )
        if key and key not in os.environ:
            os.environ[key] = value


def read_config() -> dict[str, Any]:
    cookie = os.environ.get("GOSUSLUGI_COOKIE", "").strip()
    if cookie.lower().startswith("cookie:"):
        cookie = cookie[7:].strip()
    # Переносы строк внутри значения Cookie допустимы при копировании из DevTools.
    cookie = " ".join(part.strip() for part in cookie.splitlines() if part.strip())

    student_id = os.environ.get("STUDENT_ID", "").strip()
    raw_intervals = os.environ.get("INTERVAL_IDS", "")
    intervals: list[str] = []
    for part in re.split(r"[\s,;]+", raw_intervals.strip()):
        part = part.strip()
        if part and part not in intervals:
            intervals.append(part)

    missing = []
    if not cookie:
        missing.append("GOSUSLUGI_COOKIE")
    if not student_id:
        missing.append("STUDENT_ID")
    if not intervals:
        missing.append("INTERVAL_IDS")
    if missing:
        raise ConfigError(
            "Не заполнены переменные в sync/.env: "
            + ", ".join(missing)
            + ". Скопируйте sync/.env.example в sync/.env и укажите значения. "
            "Файл web/data.json не изменён."
        )

    return {"cookie": cookie, "student_id": student_id, "intervals": intervals}


def build_payload(config: dict[str, Any]) -> list[dict[str, str]]:
    payload: list[dict[str, str]] = []
    for interval_id in config["intervals"]:
        for obj_type in OBJ_TYPES:
            payload.append(
                {
                    "interval_id": interval_id,
                    "obj_type": obj_type,
                    "student_id": config["student_id"],
                }
            )
    return payload


# --------------------------------------------------------------------------- сеть и файлы


def _short_body(raw: bytes, limit: int = 350) -> str:
    text = raw[:limit].decode("utf-8", errors="replace")
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text[:limit]


def fetch_datamart(config: dict[str, Any]) -> bytes:
    url = f"{API_URL}?_={int(time.time() * 1000)}"
    body = json.dumps(
        build_payload(config), ensure_ascii=False, separators=(",", ":")
    ).encode("utf-8")
    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json, text/plain, */*",
        "Origin": ORIGIN,
        "Referer": REFERER,
        "Cookie": config["cookie"],
        "User-Agent": USER_AGENT,
    }
    req = urlrequest.Request(url, data=body, headers=headers, method="POST")

    try:
        with urlrequest.urlopen(req, timeout=REQUEST_TIMEOUT) as response:
            return response.read()
    except urlerror.HTTPError as exc:
        detail = ""
        try:
            detail = _short_body(exc.read() or b"")
        except Exception:  # noqa: BLE001 - тело ошибки не должно скрывать саму ошибку
            detail = ""
        if exc.code in (401, 403):
            raise AuthError(
                f"HTTP {exc.code}: Cookie «Госуслуг» недействителен или истёк. "
                "Обновите GOSUSLUGI_COOKIE в sync/.env и повторите запуск. "
                "Файл web/data.json не изменён."
            ) from exc
        suffix = f" Ответ сервера: {detail}" if detail else ""
        raise SyncError(
            f"Сервер вернул HTTP {exc.code}. Файл web/data.json не изменён.{suffix}"
        ) from exc
    except (urlerror.URLError, TimeoutError, OSError) as exc:
        reason = getattr(exc, "reason", exc)
        raise SyncError(
            f"Не удалось подключиться к {API_URL}: {reason}. "
            "Проверьте интернет-соединение. Файл web/data.json не изменён."
        ) from exc


def write_bytes_atomic(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    try:
        tmp.write_bytes(data)
        os.replace(tmp, path)
    finally:
        try:
            if tmp.exists():
                tmp.unlink()
        except OSError:
            pass


def write_json_atomic(path: Path, data: Any) -> None:
    text = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    write_bytes_atomic(path, text.encode("utf-8"))


def decode_response(raw: bytes) -> str:
    for encoding in ("utf-8-sig", "cp1251"):
        try:
            return raw.decode(encoding)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="replace")


def display_path(path: Path) -> str:
    try:
        return str(path.resolve().relative_to(PROJECT_DIR.resolve()))
    except ValueError:
        return str(path)


# --------------------------------------------------------------------------- разбор datamart


def _norm_key(key: Any) -> str:
    return "".join(ch for ch in str(key).lower() if ch.isalnum())


def _ci(obj: dict[str, Any]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for key, value in obj.items():
        nk = _norm_key(key)
        if nk and nk not in out:
            out[nk] = value
    return out


def _first(ci: dict[str, Any], *keys: str) -> Any:
    for key in keys:
        value = ci.get(_norm_key(key))
        if value is None:
            continue
        if isinstance(value, str) and not value.strip():
            continue
        if isinstance(value, (list, dict)) and not value:
            continue
        return value
    return None


def _scalar_text(value: Any) -> str:
    if value is None or isinstance(value, bool):
        return ""
    if isinstance(value, str):
        return value
    if isinstance(value, (int, float)):
        return str(value)
    return ""


def _first_text(ci: dict[str, Any], *keys: str) -> str:
    for key in keys:
        text = _scalar_text(ci.get(_norm_key(key))).strip()
        if text:
            return text
    return ""


def _one_line(value: Any) -> str:
    return re.sub(r"\s+", " ", _scalar_text(value)).strip()


def _html_to_text(value: Any) -> str:
    text = _scalar_text(value)
    if not text:
        return ""
    if "<" in text and ">" in text:
        text = re.sub(r"(?i)<\s*br\s*/?\s*>", "\n", text)
        text = re.sub(r"(?i)</\s*(?:p|div|li|tr|h[1-6])\s*>", "\n", text)
        text = re.sub(r"<[^>]+>", " ", text)
    import html as html_lib

    text = html_lib.unescape(text).replace("\r\n", "\n").replace("\r", "\n")
    lines = [re.sub(r"[ \t\u00a0]+", " ", line).strip() for line in text.split("\n")]
    return "\n".join(line for line in lines if line)


def _stable_id(prefix: str, *parts: Any) -> str:
    raw = "|".join(_scalar_text(p) for p in parts)
    return f"{prefix}-{hashlib.sha1(raw.encode('utf-8')).hexdigest()[:12]}"


def _valid_date(year: int, month: int, day: int) -> str:
    try:
        return date(year, month, day).isoformat()
    except ValueError:
        return ""


def parse_date_value(value: Any) -> str:
    if value is None or isinstance(value, bool):
        return ""
    if isinstance(value, (int, float)):
        ts = float(value)
        if ts > 1e12:
            ts /= 1000.0
        try:
            return datetime.fromtimestamp(ts).astimezone().date().isoformat()
        except (OverflowError, OSError, ValueError):
            return ""
    text = _scalar_text(value).strip()
    if not text:
        return ""
    m = re.search(r"(?<!\d)(\d{4})[-./](\d{1,2})[-./](\d{1,2})(?!\d)", text)
    if m:
        return _valid_date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    m = re.search(r"(?<!\d)(\d{1,2})[./](\d{1,2})[./](\d{4})(?!\d)", text)
    if m:
        return _valid_date(int(m.group(3)), int(m.group(2)), int(m.group(1)))
    m = re.fullmatch(r"(20\d{2})(\d{2})(\d{2})", text)
    if m:
        return _valid_date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    return ""


def parse_time_value(value: Any) -> str:
    if value is None or isinstance(value, bool):
        return ""
    text = _scalar_text(value).strip()
    if not text:
        return ""
    m = re.search(r"(?<!\d)(\d{1,2}):(\d{2})(?::\d{2})?(?!\d)", text)
    if not m:
        return ""
    hours, minutes = int(m.group(1)), int(m.group(2))
    if 0 <= hours <= 23 and 0 <= minutes <= 59:
        return f"{hours:02d}:{minutes:02d}"
    return ""


def extract_group_records(data: Any) -> list[dict[str, Any]]:
    """Достать список записей из поля data группы, терпимо к обёрткам."""
    if data is None:
        return []
    if isinstance(data, str):
        try:
            data = json.loads(data)
        except json.JSONDecodeError:
            return []
    if isinstance(data, dict):
        wrapped = None
        for key in ("data", "items", "records", "value", "values"):
            if key in data:
                wrapped = data[key]
                break
        if wrapped is not None and isinstance(wrapped, (list, dict, str)):
            if not (
                isinstance(wrapped, dict)
                and any(k in data for k in ("id", "uuid", "name", "title"))
            ):
                return extract_group_records(wrapped)
        # Словарь вида {"id1": {...}, "id2": {...}}.
        if data and all(isinstance(v, dict) for v in data.values()):
            return list(data.values())
        return [data]
    if isinstance(data, list):
        records: list[dict[str, Any]] = []
        for item in data:
            if isinstance(item, dict):
                records.append(item)
            elif isinstance(item, str) and item.lstrip().startswith("{"):
                try:
                    parsed = json.loads(item)
                except json.JSONDecodeError:
                    continue
                if isinstance(parsed, dict):
                    records.append(parsed)
        return records
    return []


def _flatten_record(record: dict[str, Any]) -> dict[str, Any]:
    """Поднять вложенный объект (например, {"obj_id": ..., "data": {...}})."""
    for wrapper in ("data", "attributes", "object", "payload"):
        inner = record.get(wrapper)
        if isinstance(inner, dict) and inner:
            merged = dict(inner)
            merged.update({k: v for k, v in record.items() if k != wrapper})
            return merged
    return record


def _is_delete(record: dict[str, Any]) -> bool:
    candidates = [record]
    for wrapper in ("data", "attributes", "object", "payload"):
        inner = record.get(wrapper)
        if isinstance(inner, dict):
            candidates.append(inner)
    for candidate in candidates:
        ci = _ci(candidate)
        action = _first_text(ci, "obj_action", "action", "operation").lower()
        if action in {"delete", "deleted", "remove", "removed"}:
            return True
    return False


def _group_data_list(group: dict[str, Any]) -> Any:
    ci = _ci(group)
    value = _first(ci, "data", "items", "records", "value", "values", "objects")
    return value


def _collect_keys(records: Iterable[dict[str, Any]], limit: int = 40) -> list[str]:
    keys: list[str] = []
    for record in records:
        for key in record.keys():
            if key not in keys:
                keys.append(str(key))
            if len(keys) >= limit:
                return keys
    return keys


def _looks_like_group(item: Any) -> bool:
    return isinstance(item, dict) and (
        any(_norm_key(k) in ("objtype", "objecttype") for k in item.keys())
        and any(_norm_key(k) == "data" for k in item.keys())
    )


def iter_groups(payload: Any) -> list[dict[str, Any]]:
    """Вернуть список групп {obj_type, data, ...} из ответа любой поддерживаемой формы."""
    if isinstance(payload, list):
        if payload and all(_looks_like_group(item) for item in payload):
            return [dict(item) for item in payload]
        if payload and all(isinstance(item, dict) for item in payload):
            # Иногда приходит просто список записей одного типа без обёртки.
            return [{"obj_type": "", "data": payload, "_bare": True}]
        return []
    if isinstance(payload, dict):
        # Сначала проверяем сам объект: ответ может быть одной группой, а не массивом.
        ci = _ci(payload)
        object_type = _first_text(ci, "obj_type", "object_type", "objtype")
        if object_type and _first(ci, "data", "items", "records", "value", "values") is not None:
            return [dict(payload)]

        for wrapper in ("data", "result", "response", "body"):
            if wrapper in payload and isinstance(payload[wrapper], (list, dict)):
                inner = payload[wrapper]
                groups = iter_groups(inner)
                if groups:
                    return groups
                # Словарь без обёрток может быть единственной группой.
                if isinstance(inner, list) and not inner:
                    return []

        direct_map = {
            "lessons": "student_lessons",
            "homework": "student_homeworks_materials",
            "events": "student_events",
        }
        direct_groups = [
            {"obj_type": obj_type, "data": payload[key]}
            for key, obj_type in direct_map.items()
            if isinstance(payload.get(key), list)
        ]
        if direct_groups:
            return direct_groups

        mapped: list[dict[str, Any]] = []
        for key, value in payload.items():
            nk = _norm_key(key)
            if nk.startswith("student") or nk in {
                "lessons",
                "homework",
                "events",
                "schooldata",
            }:
                mapped.append({"obj_type": str(key), "data": value})
        if mapped:
            return mapped
    return []


# --------------------------------------------------------------------------- нормализация


def _score(item: dict[str, Any]) -> int:
    return sum(1 for k, v in item.items() if k != "id" and v not in ("", None, [], {}))


def _merge_items(old: dict[str, Any], new: dict[str, Any]) -> dict[str, Any]:
    """Склеить дубли: приоритет у более полной записи, пустые поля заполняем из другой."""
    if _score(new) > _score(old):
        merged = dict(new)
        filler = old
    else:
        merged = dict(old)
        filler = new
    for key, value in filler.items():
        if key == "id":
            continue
        if merged.get(key) in ("", None, [], {}):
            merged[key] = value
    return merged


def _dedupe(
    items: Iterable[dict[str, Any]],
    key_fn=lambda item: item.get("id", ""),
) -> list[dict[str, Any]]:
    result: dict[str, dict[str, Any]] = {}
    order: list[str] = []
    for item in items:
        key = key_fn(item)
        if key not in result:
            result[key] = item
            order.append(key)
        else:
            result[key] = _merge_items(result[key], item)
    return [result[key] for key in order]


def _clean_room(value: str) -> str:
    value = _one_line(value)
    return "" if value in {"-", "—", "–", "null", "None"} else value


def normalize_lesson(record: dict[str, Any]) -> dict[str, Any] | None:
    ci = _ci(record)
    date_value = parse_date_value(
        _first(
            ci,
            "date",
            "lesson_date",
            "start_date",
            "start_datetime",
            "begin_datetime",
            "begin_date",
            "datetime",
            "date_start",
            "date_begin",
            "start",
        )
    )
    start = parse_time_value(
        _first(
            ci,
            "start_time",
            "starttime",
            "begin_time",
            "time_start",
            "start_datetime",
            "start",
            "begin_datetime",
            "begin_at",
            "start_at",
        )
    )
    end = parse_time_value(
        _first(
            ci,
            "end_time",
            "endtime",
            "finish_time",
            "time_end",
            "end_datetime",
            "end",
            "finish_datetime",
            "end_at",
        )
    )
    if not date_value:
        date_value = parse_date_value(
            _first(ci, "start_time", "start_datetime", "start", "begin_datetime")
        )
    if not date_value:
        return None

    subject = _one_line(
        _first_text(
            ci,
            "subject_name",
            "subject",
            "subject_title",
            "discipline_name",
            "discipline",
        )
    )
    room = _clean_room(
        _first_text(
            ci,
            "room",
            "cabinet",
            "classroom",
            "room_name",
            "room_number",
            "cabinet_name",
            "auditorium",
            "class_room",
        )
    )
    teacher = _first_text(
        ci,
        "teacher_fio",
        "teacher_name",
        "fio",
        "tutor_name",
        "teacher_full_name",
    )
    if not teacher:
        raw_teacher = _first(ci, "teacher", "tutor")
        if isinstance(raw_teacher, dict):
            tci = _ci(raw_teacher)
            teacher = " ".join(
                part
                for part in (
                    _first_text(tci, "lastname", "last_name", "surname", "family"),
                    _first_text(tci, "firstname", "first_name", "name"),
                    _first_text(tci, "patronymic", "middle_name", "patronymic_name"),
                )
                if part
            ) or _first_text(tci, "fio", "full_name", "display_name")
        else:
            teacher = _scalar_text(raw_teacher)
    if not teacher:
        parts = [
            _first_text(ci, "lastname", "teacher_last_name", "last_name"),
            _first_text(ci, "firstname", "teacher_first_name", "first_name"),
            _first_text(ci, "patronymic", "teacher_patronymic", "middle_name"),
        ]
        teacher = " ".join(part for part in parts if part)
    teacher = _one_line(teacher)

    theme = _one_line(
        _first_text(
            ci,
            "theme",
            "topic",
            "lesson_theme",
            "lesson_topic",
            "subject_theme",
            "theme_name",
        )
    )
    raw_id = _scalar_text(_first(ci, "lesson_id", "id", "lessonid", "uuid")).strip()
    lesson_id = raw_id or _stable_id("l", date_value, start, subject, room)
    return {
        "id": lesson_id,
        "date": date_value,
        "start": start,
        "end": end,
        "subject": subject or "Урок",
        "room": room,
        "teacher": teacher,
        "theme": theme,
    }


def _normalize_url(value: Any) -> str:
    link = _scalar_text(value).strip()
    if not link:
        return ""
    if link.startswith("//"):
        link = "https:" + link
    if link.startswith("/"):
        link = urljoin(ORIGIN, link)
    if not re.match(r"^https?://", link, flags=re.IGNORECASE):
        return ""
    return link


def normalize_materials(value: Any) -> list[dict[str, str]]:
    if not value:
        return []
    if isinstance(value, str):
        raw_items: list[Any] = [value]
    elif isinstance(value, dict):
        ci = _ci(value)
        if _first(ci, "name", "title", "filename", "url", "link", "href") is not None:
            raw_items = [value]
        else:
            raw_items = []
            for key, item in value.items():
                if isinstance(item, dict):
                    merged = {"name": str(key)}
                    merged.update(item)
                    raw_items.append(merged)
                elif isinstance(item, str):
                    raw_items.append({"name": str(key), "link": item})
    elif isinstance(value, list):
        raw_items = value
    else:
        return []

    materials: list[dict[str, str]] = []
    seen: set[tuple[str, str]] = set()

    def add(name: str, link: str) -> None:
        name = _one_line(name)
        link = _normalize_url(link)
        if not name and not link:
            return
        if not name:
            tail = link.split("?", 1)[0].rstrip("/").rsplit("/", 1)[-1]
            name = tail or "Материал"
        key = (name, link)
        if key not in seen:
            seen.add(key)
            materials.append({"name": name, "url": link})

    for item in raw_items:
        if isinstance(item, dict):
            ci = _ci(item)
            name = _first_text(ci, "name", "title", "filename", "file_name", "display_name")
            link = _first_text(
                ci, "link", "url", "href", "download_url", "file_url", "file", "src"
            )
            add(name, link)
        elif isinstance(item, str):
            text = _one_line(item)
            if not text:
                continue
            if re.match(r"^(?:https?:)?//", text, flags=re.IGNORECASE):
                add("", text)
            else:
                add(text, "")
    return materials


def normalize_homework(record: dict[str, Any]) -> dict[str, Any] | None:
    ci = _ci(record)
    materials = normalize_materials(
        _first(ci, "materials", "files", "attachments", "resources")
    )
    subject = _one_line(
        _first_text(
            ci,
            "subject_name",
            "subject",
            "subject_title",
            "discipline_name",
            "discipline",
        )
    )
    text = _html_to_text(
        _first(
            ci,
            "description",
            "text",
            "task",
            "homework",
            "homework_text",
            "content",
            "body",
            "comment",
            "note",
        )
    )
    due_date = parse_date_value(
        _first(
            ci,
            "plan_ready_date",
            "due_date",
            "deadline",
            "date_to",
            "ready_date",
            "plan_date",
            "end_date",
        )
    )
    issue_date = parse_date_value(
        _first(
            ci,
            "issue_date",
            "date_from",
            "date_given",
            "given_date",
            "start_date",
            "created_at",
            "date",
        )
    )
    if not text and materials:
        names = ", ".join(m["name"] for m in materials if m.get("name"))
        text = f"Материалы: {names}" if names else "Смотрите материалы к заданию"
    if not due_date:
        due_date = issue_date or parse_date_value(_first(ci, "date", "created_at"))
    if not issue_date:
        issue_date = parse_date_value(_first(ci, "date", "created_at"))

    has_content = bool(text or materials or subject)
    if not has_content:
        return None

    raw_id = _scalar_text(
        _first(ci, "homeworks_id", "homework_id", "id", "hw_id", "uuid", "task_id")
    ).strip()
    homework_id = raw_id or _stable_id("h", subject, due_date, text)
    lesson_id = _scalar_text(
        _first(ci, "ready_lesson_id", "lesson_id", "due_lesson_id", "lessonid")
    ).strip()
    return {
        "id": homework_id,
        "subject": subject,
        "text": text,
        "dueDate": due_date,
        "issueDate": issue_date,
        "lessonId": lesson_id,
        "materials": materials,
    }


def normalize_event(record: dict[str, Any]) -> dict[str, Any] | None:
    ci = _ci(record)
    title = _one_line(
        _first_text(
            ci,
            "event_name",
            "event_title",
            "title",
            "name",
            "subject_name",
            "subject",
            "summary",
        )
    )
    description = _html_to_text(
        _first(ci, "event_description", "description", "desc", "content", "details", "text", "note")
    )
    start_date = parse_date_value(
        _first(
            ci,
            "start_date",
            "date_start",
            "event_date",
            "date",
            "date_from",
            "begin_date",
            "start_datetime",
            "event_date_start",
            "dt_start",
            "date_begin",
            "date_start_event",
        )
    )
    end_date = parse_date_value(
        _first(
            ci,
            "end_date",
            "date_end",
            "date_to",
            "finish_date",
            "end_datetime",
            "event_date_end",
            "dt_end",
            "date_finish",
            "date_end_event",
        )
    )
    start_time = parse_time_value(
        _first(
            ci,
            "start_time",
            "time_start",
            "begin_time",
            "start_datetime",
            "start",
            "time_from",
        )
    )
    end_time = parse_time_value(
        _first(
            ci,
            "end_time",
            "time_end",
            "finish_time",
            "end_datetime",
            "end",
            "time_to",
        )
    )
    if not start_date:
        start_date = parse_date_value(
            _first(ci, "start_time", "start_datetime", "start", "end_date", "date_end")
        )
    if not end_date:
        end_date = start_date
    if start_date and end_date and end_date < start_date:
        end_date = start_date
    if not start_date and start_time:
        start_time = ""

    event_type = _one_line(
        _first_text(
            ci,
            "event_type_name",
            "event_type",
            "type_description",
            "type_name",
            "category",
            "kind",
            "type",
        )
    )
    location = _one_line(
        _first_text(ci, "location", "place", "address", "room", "cabinet", "classroom", "venue", "location_name")
    )
    if not title:
        if description:
            title = description.split("\n", 1)[0][:80]
        elif event_type:
            title = event_type
        else:
            title = "Событие"
    if not start_date and not description and not event_type:
        return None

    raw_id = _scalar_text(
        _first(ci, "event_id", "events_id", "id", "uuid", "calendar_event_id")
    ).strip()
    event_id = raw_id or _stable_id("e", title, start_date, start_time, location)
    return {
        "id": event_id,
        "title": title,
        "description": description,
        "startDate": start_date,
        "endDate": end_date,
        "startTime": start_time,
        "endTime": end_time,
        "type": event_type,
        "location": location,
    }


def _normalize_group_type(raw_type: str, records: list[dict[str, Any]]) -> str:
    nk = _norm_key(raw_type)
    if nk in {"studentlessons", "lessons", "lesson", "studentlesson", "raspisanie", "schedule"}:
        return "lessons"
    if nk in {
        "studenthomeworksmaterials",
        "studenthomeworks",
        "homeworks",
        "homework",
        "homeworksmaterials",
        "studenthomework",
        "dz",
        "tasks",
    }:
        return "homework"
    if nk in {"studentevents", "events", "event", "studentevent", "calendar", "calendarevents"}:
        return "events"
    if nk in {"lessons", "homework", "events"}:
        return raw_type
    return ""


def _guess_kind(records: list[dict[str, Any]]) -> str:
    """Если группа без obj_type — попробовать угадать по ключам записей."""
    keys: set[str] = set()
    for record in records[:5]:
        keys.update(_ci(record).keys())
    if keys & {"homeworksid", "homeworkid", "planreadydate", "description"}:
        return "homework"
    if keys & {"lessonid", "startdatetime", "enddatetime", "subjectname"} and "theme" in keys:
        return "lessons"
    if keys & {"eventid", "eventname", "eventdate", "eventtype", "startdate"}:
        return "events"
    if keys & {"startdatetime", "enddatetime", "room"}:
        return "lessons"
    return ""


def normalize_payload(payload: Any, *, updated_at: str | None = None) -> tuple[dict[str, Any], dict[str, Any]]:
    """Преобразовать ответ datamart в {updatedAt, lessons, homework, events}.

    Возвращает (нормализованные данные, диагностика структуры для печати ключей).
    """
    diagnostics: dict[str, Any] = {
        "top": type(payload).__name__,
        "groups": [],
        "unknown_types": [],
        "total_groups": 0,
    }
    if payload is None or not isinstance(payload, (list, dict)):
        raise ParseError(
            "Ответ datamart должен быть JSON-массивом или объектом; "
            f"получено: {type(payload).__name__}. Похоже, сессия истекла или API изменился.",
            diagnostics,
        )
    if isinstance(payload, list) and not payload:
        return _finish([], [], [], updated_at), diagnostics
    if isinstance(payload, dict) and not payload:
        raise ParseError(
            "Получен пустой JSON-объект вместо данных datamart. Проверьте Cookie и повторите запуск.",
            diagnostics,
        )

    groups = iter_groups(payload)
    if not groups:
        raise ParseError(
            "Не удалось распознать структуру ответа: ожидался массив групп "
            "{obj_type, interval_id, data}. Проверьте ответ в sync/raw_response.json.",
            diagnostics,
        )

    lessons: list[dict[str, Any]] = []
    homework: list[dict[str, Any]] = []
    events: list[dict[str, Any]] = []
    unknown_types: list[str] = []

    for group in groups:
        raw_group_type = _first_text(_ci(group), "obj_type", "object_type") or ""
        raw_data = _group_data_list(group)
        raw_records = extract_group_records(raw_data)
        record_keys: list[str] = []
        for record in raw_records:
            record_keys.extend(k for k in _collect_keys([record]) if k not in record_keys)
        record_keys = record_keys[:40]

        active_records: list[dict[str, Any]] = []
        for record in raw_records:
            if _is_delete(record):
                continue
            active_records.append(_flatten_record(record))

        kind = _normalize_group_type(raw_group_type, active_records)
        if not kind and not raw_group_type and group.get("_bare"):
            kind = _guess_kind(active_records)
        diagnostics["groups"].append(
            {
                "obj_type": raw_group_type or f"(без obj_type → {kind or '?'})",
                "interval_id": _scalar_text(_first(_ci(group), "interval_id", "interval")).strip(),
                "group_keys": [str(k) for k in group.keys() if k != "data"][:12],
                "records": len(active_records),
                "item_keys": record_keys,
            }
        )
        diagnostics["total_groups"] += 1

        if not kind:
            if raw_group_type and raw_group_type not in unknown_types:
                unknown_types.append(raw_group_type)
            continue
        for record in active_records:
            if kind == "lessons":
                item = normalize_lesson(record)
                if item is not None:
                    lessons.append(item)
            elif kind == "homework":
                item = normalize_homework(record)
                if item is not None:
                    homework.append(item)
            elif kind == "events":
                item = normalize_event(record)
                if item is not None:
                    events.append(item)

    diagnostics["unknown_types"] = unknown_types
    recognized = any(
        _normalize_group_type(g["obj_type"], []) or g["obj_type"].startswith("(без obj_type")
        for g in diagnostics["groups"]
    )
    if not recognized:
        raise ParseError(
            "В ответе нет известных типов данных (student_lessons, student_homeworks_materials, "
            "student_events). Проверьте INTERVAL_IDS и STUDENT_ID. "
            "Ключи ответа напечатаны выше.",
            diagnostics,
        )

    lessons = _dedupe(lessons)
    homework = _dedupe(homework)
    events = _dedupe(events)
    return _finish(lessons, homework, events, updated_at), diagnostics


def _finish(
    lessons: list[dict[str, Any]],
    homework: list[dict[str, Any]],
    events: list[dict[str, Any]],
    updated_at: str | None,
) -> dict[str, Any]:
    lessons.sort(key=lambda x: (x["date"], x["start"] or "99:99", x["subject"].casefold(), x["end"]))
    homework.sort(key=lambda x: (x["dueDate"] or "9999-99-99", x["subject"].casefold(), x["text"].casefold()))
    events.sort(key=lambda x: (x["startDate"] or "9999-99-99", x["startTime"] or "99:99", x["title"].casefold()))
    stamp = updated_at or (
        datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    )
    return {
        "updatedAt": stamp,
        "lessons": lessons,
        "homework": homework,
        "events": events,
    }


def print_schema_overview(diagnostics: dict[str, Any]) -> None:
    print("Схема ответа (ключи для отладки парсера):")
    print(f"  верхний уровень: {diagnostics.get('top', '?')}; групп: {diagnostics.get('total_groups', 0)}")
    aggregated: dict[str, dict[str, Any]] = {}
    for group in diagnostics.get("groups", []):
        obj_type = group["obj_type"]
        info = aggregated.setdefault(
            obj_type, {"groups": 0, "records": 0, "item_keys": [], "group_keys": [], "intervals": []}
        )
        info["groups"] += 1
        info["records"] += group["records"]
        if group.get("interval_id"):
            info["intervals"].append(group["interval_id"])
        for key in group.get("group_keys", []):
            if key not in info["group_keys"]:
                info["group_keys"].append(key)
        for key in group.get("item_keys", []):
            if key not in info["item_keys"]:
                info["item_keys"].append(key)

    for obj_type, info in aggregated.items():
        intervals = ", ".join(dict.fromkeys(info["intervals"])) or "—"
        print(f"  {obj_type}: групп {info['groups']}, записей {info['records']}, интервалы: {intervals}")
        if info["group_keys"]:
            print(f"    ключи группы: {', '.join(info['group_keys'])}")
        keys = info["item_keys"]
        if keys:
            shown = ", ".join(keys[:30]) + (" …" if len(keys) > 30 else "")
            print(f"    ключи записи: {shown}")
        else:
            print("    ключи записи: (записей нет)")
    if diagnostics.get("unknown_types"):
        print(f"  неизвестные obj_type (пропущены): {', '.join(diagnostics['unknown_types'])}")
    print()


# --------------------------------------------------------------------------- CLI


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Синхронизация дневника «Моя школа» (Госуслуги) в web/data.json."
    )
    parser.add_argument(
        "--from-file",
        nargs="?",
        const=str(RAW_PATH),
        default=None,
        metavar="PATH",
        help=(
            "Не обращаться к сети: разобрать сохранённый ответ "
            "(по умолчанию sync/raw_response.json) и записать web/data.json."
        ),
    )
    parser.add_argument(
        "--output",
        default=None,
        metavar="PATH",
        help="Куда записать нормализованный JSON (по умолчанию web/data.json).",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    output_path = Path(args.output).expanduser().resolve() if args.output else WEB_DATA_PATH

    try:
        if args.from_file is not None:
            raw_path = Path(args.from_file).expanduser()
            if not raw_path.is_file():
                raise ParseError(
                    f"Файл не найден: {raw_path}. Сначала выполните синхронизацию без --from-file "
                    "или укажите путь к сохранённому JSON."
                )
            raw = raw_path.read_bytes()
            print(f"Источник: {raw_path} (режим --from-file, без сети)")
        else:
            load_dotenv(ENV_PATH)
            config = read_config()
            print(
                "Запрос к datamart: "
                f"интервалов {len(config['intervals'])}, типов {len(OBJ_TYPES)}, "
                f"всего объектов {len(config['intervals']) * len(OBJ_TYPES)}…"
            )
            raw = fetch_datamart(config)
            write_bytes_atomic(RAW_PATH, raw)
            print(f"Сырой ответ сохранён: {display_path(RAW_PATH)}")

        try:
            payload = json.loads(decode_response(raw))
        except json.JSONDecodeError as exc:
            raise ParseError(
                "Ответ не является корректным JSON "
                f"(строка {exc.lineno}, столбец {exc.colno}): {exc.msg}. "
                "Часто это означает, что сессия истекла и вместо данных вернулась HTML-страница. "
                "Обновите Cookie в sync/.env. Файл web/data.json не изменён."
            ) from exc

        normalized, diagnostics = normalize_payload(payload)
        print_schema_overview(diagnostics)
        write_json_atomic(output_path, normalized)
    except AuthError as exc:
        print(f"\n[ошибка] {exc}", file=sys.stderr)
        return 2
    except ParseError as exc:
        if exc.diagnostics:
            print_schema_overview(exc.diagnostics)
        print(f"\n[ошибка] {exc}", file=sys.stderr)
        return 1
    except (ConfigError, SyncError) as exc:
        print(f"\n[ошибка] {exc}", file=sys.stderr)
        return 1
    except OSError as exc:
        print(f"\n[ошибка] Файловая ошибка: {exc}", file=sys.stderr)
        return 1

    print(f"Готово: {display_path(output_path)}")
    print(
        f"  уроков: {len(normalized['lessons'])}, "
        f"заданий: {len(normalized['homework'])}, "
        f"событий: {len(normalized['events'])}; "
        f"updatedAt: {normalized['updatedAt']}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
