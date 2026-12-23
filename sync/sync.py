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
from datetime import date, datetime, timedelta, timezone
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
WEEKLY_OBJ_TYPES = (
    "student_events",
    "student_lessons",
    "student_homeworks_materials",
    "student_marks",
)
YEAR_OBJ_TYPES = ("student_pmarks", "student_ymarks", "student_classes")
OBJ_TYPES = WEEKLY_OBJ_TYPES + YEAR_OBJ_TYPES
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

    years = academic_years_from_intervals(intervals)
    return {
        "cookie": cookie,
        "student_id": student_id,
        "intervals": intervals,
        "years": years,
    }


def academic_years_from_intervals(intervals: Iterable[str]) -> list[str]:
    """Учебные годы для итоговых оценок: последние 4 цифры INTERVAL_IDS.

    API «Моей школы» запрашивает student_pmarks/student_ymarks/student_classes
    не по недельным интервалам, а по учебному году (например, «2026»).
    """
    years: list[str] = []
    for interval in intervals:
        match = re.search(r"(\d{4})$", str(interval).strip())
        if match:
            year = match.group(1)
            if 2000 <= int(year) <= 2100 and year not in years:
                years.append(year)
    if not years:
        today = date.today()
        years.append(str(today.year - 1 if today.month < 9 else today.year))
    return sorted(years)


def build_year_payload(config: dict[str, Any]) -> list[dict[str, str]]:
    payload: list[dict[str, str]] = []
    years = config.get("years") or academic_years_from_intervals(config["intervals"])
    for year in years:
        for obj_type in YEAR_OBJ_TYPES:
            payload.append(
                {
                    "interval_id": year,
                    "obj_type": obj_type,
                    "student_id": config["student_id"],
                }
            )
    return payload


def build_weekly_payload(config: dict[str, Any]) -> list[dict[str, str]]:
    payload: list[dict[str, str]] = []
    for interval_id in config["intervals"]:
        for obj_type in WEEKLY_OBJ_TYPES:
            payload.append(
                {
                    "interval_id": interval_id,
                    "obj_type": obj_type,
                    "student_id": config["student_id"],
                }
            )
    return payload


def build_payload(config: dict[str, Any]) -> list[dict[str, str]]:
    return build_weekly_payload(config) + build_year_payload(config)


def _iso_interval_id(day: date) -> str:
    """ID недельного интервала «Моей школы»: WWYYYY по ISO-неделе."""
    iso = day.isocalendar()
    return f"{int(iso.week):02d}{iso.year}"


def _intervals_between(start: date, end: date) -> list[str]:
    intervals: list[str] = []
    if end < start:
        return intervals
    day = start
    # Ограничение защищает от слишком большого диапазона при ошибке в датах периода.
    while day <= end and len(intervals) < 60:
        interval_id = _iso_interval_id(day)
        if interval_id not in intervals:
            intervals.append(interval_id)
        day += timedelta(days=1)
    return intervals


def _periods_from_groups(groups: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    period_map: dict[str, dict[str, Any]] = {}
    for group in groups:
        if not isinstance(group, dict):
            continue
        data = group.get("data")
        if isinstance(data, list):
            _collect_period_descriptors(data, period_map)
            for record in data:
                if isinstance(record, dict):
                    _collect_period_descriptors(record, period_map)
        elif isinstance(data, dict):
            _collect_period_descriptors(data, period_map)
    return period_map


def history_intervals_for_periods(
    period_map: dict[str, dict[str, Any]], today: date | None = None
) -> list[str]:
    """Недельные интервалы активной четверти (или последней прошедшей).

    Повторяет логику клиента «Моей школы»: если сегодня попадает в четверть,
    запрашиваем недели от её начала до today+7; иначе — от конца предыдущей
    четверти до конца+7; без периодов — текущую неделю с запасом вперёд.
    """
    today = today or date.today()
    quarters: dict[str, dict[str, str]] = {}
    for period in period_map.values():
        if not _is_quarter_period(period):
            continue
        start_raw = period.get("start") or ""
        end_raw = period.get("end") or ""
        if not start_raw or not end_raw:
            continue
        try:
            date.fromisoformat(start_raw)
            date.fromisoformat(end_raw)
        except ValueError:
            continue
        key = _period_term_number(period) or period.get("period_num") or period.get("period_id") or ""
        if not key:
            continue
        current = quarters.get(key)
        if current is None:
            quarters[key] = {"start": start_raw, "end": end_raw}
            continue
        # Дубли периода могут отличаться концом на пару дней — берём полный охват.
        if start_raw < current["start"]:
            current["start"] = start_raw
        if end_raw > current["end"]:
            current["end"] = end_raw

    ranges: list[tuple[date, date]] = []
    for value in quarters.values():
        try:
            ranges.append((date.fromisoformat(value["start"]), date.fromisoformat(value["end"])))
        except ValueError:
            continue

    active = [(start, end) for start, end in ranges if start <= today <= end]
    if active:
        start, _end = max(active, key=lambda item: (item[0], item[1]))
        return _intervals_between(start, today + timedelta(days=7))
    previous = [(start, end) for start, end in ranges if end < today]
    if previous:
        start, end = max(previous, key=lambda item: item[1])
        return _intervals_between(min(start, end), end + timedelta(days=7))
    return _intervals_between(today - timedelta(days=7), today + timedelta(days=7))


def expand_history_intervals(
    intervals: Iterable[str], groups: list[dict[str, Any]], today: date | None = None
) -> list[str]:
    merged = list(dict.fromkeys(str(item).strip() for item in intervals if str(item).strip()))
    period_map = _periods_from_groups(groups)
    for interval_id in history_intervals_for_periods(period_map, today):
        if interval_id not in merged:
            merged.append(interval_id)
    return merged


# --------------------------------------------------------------------------- сеть и файлы


def _short_body(raw: bytes, limit: int = 350) -> str:
    text = raw[:limit].decode("utf-8", errors="replace")
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text[:limit]


def _post_datamart(config: dict[str, Any], payload: list[dict[str, str]]) -> bytes:
    url = f"{API_URL}?_={int(time.time() * 1000)}"
    body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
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
            suffix = f" Ответ сервера: {detail}" if detail else ""
            raise AuthError(
                f"HTTP {exc.code}: Cookie «Госуслуг» недействителен или истёк. "
                "Обновите GOSUSLUGI_COOKIE в sync/.env и повторите запуск. "
                f"Файл web/data.json не изменён.{suffix}"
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


def _parse_fetched_json(raw: bytes) -> Any:
    try:
        return json.loads(decode_response(raw))
    except json.JSONDecodeError as exc:
        raise ParseError(
            "Ответ не является корректным JSON "
            f"(строка {exc.lineno}, столбец {exc.colno}): {exc.msg}. "
            "Часто это означает, что сессия истекла и вместо данных вернулась HTML-страница. "
            "Обновите Cookie в sync/.env. Файл web/data.json не изменён."
        ) from exc


def fetch_datamart(config: dict[str, Any]) -> bytes:
    # 1. Годовые группы: student_classes даёт периоды четвертей и активную четверть.
    year_raw = _post_datamart(config, build_year_payload(config))
    year_data = _parse_fetched_json(year_raw)
    year_groups = iter_groups(year_data)

    # 2. Расширяем список недель на всю активную четверть и объединяем с INTERVAL_IDS.
    expanded_intervals = expand_history_intervals(config["intervals"], year_groups)
    resolved_config = {**config, "intervals": expanded_intervals}
    config["resolved_intervals"] = expanded_intervals

    weekly_raw = _post_datamart(resolved_config, build_weekly_payload(resolved_config))
    weekly_groups = iter_groups(_parse_fetched_json(weekly_raw))

    combined = year_groups + weekly_groups
    return json.dumps(combined, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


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
    if nk in {
        "studentmarks",
        "marks",
        "grades",
        "studentgrades",
        "lessongrades",
    }:
        return "marks"
    if nk in {
        "studentpmarks",
        "pmarks",
        "periodmarks",
        "finalmarks",
        "quartermarks",
        "termmarks",
    }:
        return "term_marks"
    if nk in {"studentymarks", "ymarks", "yearmarks"}:
        return "year_marks"
    if nk in {"studentclasses", "classes", "periods", "studyperiods"}:
        return "periods"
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


def parse_grade_value(value: Any) -> int | None:
    """Оценка 2–5 из значения API; «5/4» и «5.0» нормализуются, «н/а» пропускается."""
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        number = float(value)
        if number.is_integer() and 2 <= int(number) <= 5:
            return int(number)
        return None
    text = _scalar_text(value).strip()
    if not text:
        return None
    match = re.match(r"^([2-5])(?:[.,]0+)?(?:$|[\s/])", text)
    return int(match.group(1)) if match else None


def _normalize_mark_work_type(raw_kind: str, raw_name: str, raw_code: Any) -> str:
    """Привести вид работы из student_marks к формату, который читает app.js."""
    kind = _one_line(_html_to_text(raw_kind))
    name = _one_line(_html_to_text(raw_name))
    lowered = f"{kind} {name}".strip().casefold()
    if lowered:
        if any(word in lowered for word in ("контрольн", "тест", "проверочн", "диктант", "изложен")):
            return "test"
        if any(word in lowered for word in ("самостоятельн", "практич", "лабораторн", "проект")):
            return "practice"
        if any(word in lowered for word in ("устн", "опрос", "ответ")):
            return "oral"
        if any(word in lowered for word in ("домашн", "дз")):
            return "homework"
        display = kind or name
        return display[:40] if display else ""
    code = _scalar_text(raw_code).strip().casefold()
    if code in {"1", "1.0", "test", "тест", "контрольная", "контрольная работа"}:
        return "test"
    return ""


def term_from_date(iso_date: str) -> str:
    """Четверть по дате — та же схема, что termForDate в web/app.js."""
    if len(iso_date) < 7:
        return ""
    try:
        month = int(iso_date[5:7])
    except ValueError:
        return ""
    if month in (9, 10):
        return "1"
    if month in (11, 12):
        return "2"
    if month in (1, 2, 3):
        return "3"
    if month in (4, 5):
        return "4"
    return ""


def _period_descriptor(ci: dict[str, Any]) -> dict[str, Any] | None:
    period_id = _first_text(ci, "period_id", "periodid", "id")
    if not period_id:
        return None
    has_shape = any(
        _first_text(ci, key)
        for key in (
            "period_num",
            "periodnum",
            "period_type_code",
            "periodtypecode",
            "period_type_value",
            "periodtypevalue",
            "period_start_date",
            "periodstartdate",
            "period_end_date",
            "periodenddate",
        )
    )
    if not has_shape:
        return None
    return {
        "period_id": period_id,
        "period_num": _first_text(ci, "period_num", "periodnum", "number", "num"),
        "type_code": _first_text(ci, "period_type_code", "periodtypecode"),
        "type_value": _first_text(ci, "period_type_value", "periodtypevalue"),
        "start": parse_date_value(
            _first(ci, "period_start_date", "periodstartdate", "start_date", "date_start")
        ),
        "end": parse_date_value(
            _first(ci, "period_end_date", "periodenddate", "end_date", "date_end")
        ),
    }


def _merge_period(period_map: dict[str, dict[str, Any]], desc: dict[str, Any]) -> None:
    pid = desc["period_id"]
    current = period_map.setdefault(pid, {})
    for key, value in desc.items():
        if value and not current.get(key):
            current[key] = value


def _collect_period_descriptors(node: Any, period_map: dict[str, dict[str, Any]]) -> None:
    if isinstance(node, list):
        for item in node:
            _collect_period_descriptors(item, period_map)
        return
    if not isinstance(node, dict):
        return
    ci = _ci(node)
    desc = _period_descriptor(ci)
    if desc:
        _merge_period(period_map, desc)
    for key in ("periods", "pmarks"):
        nested = ci.get(key)
        if isinstance(nested, list):
            _collect_period_descriptors(nested, period_map)


def _is_quarter_period(period: dict[str, Any]) -> bool:
    type_value = _scalar_text(period.get("type_value")).strip().lower()
    if type_value:
        return type_value in {"1", "1.0", "quarter", "quater", "четверть"}
    type_code = _scalar_text(period.get("type_code")).strip().lower()
    if type_code:
        return type_code in {"1", "quarter", "quater", "четверть", "q"}
    return True


def _period_term_number(period: dict[str, Any]) -> str:
    num = _scalar_text(period.get("period_num")).strip()
    if re.fullmatch(r"[1-4]", num):
        return num
    for key in ("start", "end"):
        term = term_from_date(_scalar_text(period.get(key)))
        if term:
            return term
    return ""


def _collect_marks(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    marks: list[dict[str, Any]] = []
    seen: set[str] = set()
    for record in records:
        ci = _ci(record)
        value = parse_grade_value(
            _first(ci, "mark_value1", "markvalue1", "mark_value", "markvalue", "grade", "mark", "value")
        )
        if value is None:
            value = parse_grade_value(_first(ci, "mark_value2", "markvalue2"))
        if value is None:
            continue
        mark_id = _first_text(ci, "id", "mark_id", "markid", "uuid")
        if mark_id:
            if mark_id in seen:
                continue
            seen.add(mark_id)
        mark_date = parse_date_value(
            _first(
                ci,
                "lesson_date",
                "lessondate",
                "mark_date",
                "markdate",
                "date",
            )
        )
        lesson_id = _first_text(ci, "lesson_id", "lessonid")
        subject = _one_line(
            _first_text(ci, "subject_name", "subjectname", "subject", "title")
        )[:80]
        period_id = _first_text(ci, "period_id", "periodid")
        work_type = _normalize_mark_work_type(
            _first_text(
                ci,
                "work_kind",
                "workkind",
                "work_type_name",
                "worktypename",
                "work_type",
                "worktype",
                "type_description",
                "typedescription",
            ),
            _first_text(ci, "work_name", "workname"),
            _first(ci, "work_type_value", "worktypevalue", "work_type_id"),
        )
        comment = _one_line(
            _html_to_text(
                _first(ci, "comment", "teacher_comment", "teachercomment", "grade_comment", "note")
            )
        )[:240]
        marks.append(
            {
                "id": mark_id,
                "lesson_id": lesson_id,
                "date": mark_date,
                "subject": subject,
                "value": value,
                "workType": work_type,
                "comment": comment,
                "period_id": period_id,
                "period_num": _first_text(ci, "period_num", "periodnum"),
                "type_code": _first_text(ci, "period_type_code", "periodtypecode"),
                "type_value": _first_text(ci, "period_type_value", "periodtypevalue"),
            }
        )
    return marks


def _collect_term_marks(
    records: list[dict[str, Any]], period_map: dict[str, dict[str, Any]]
) -> dict[str, dict[str, dict[str, Any]]]:
    """Собрать итоговые оценки за четверть из student_pmarks."""
    result: dict[str, dict[str, dict[str, Any]]] = {}

    def walk(node: Any, inherited: dict[str, str]) -> None:
        if isinstance(node, list):
            for item in node:
                walk(item, inherited)
            return
        if not isinstance(node, dict):
            return
        ci = _ci(node)
        ctx = dict(inherited)
        mapping = {
            "period_id": ("period_id", "periodid"),
            "period_num": ("period_num", "periodnum"),
            "type_code": ("period_type_code", "periodtypecode"),
            "type_value": ("period_type_value", "periodtypevalue"),
            "start": ("period_start_date", "periodstartdate"),
            "end": ("period_end_date", "periodenddate"),
        }
        for target, keys in mapping.items():
            raw = _first(ci, *keys)
            text = _scalar_text(raw).strip()
            if text:
                if target in ("start", "end"):
                    ctx[target] = parse_date_value(raw)
                else:
                    ctx[target] = text

        subject = _one_line(
            _first_text(ci, "subject_name", "subjectname", "subject", "title")
        )[:80]
        if subject:
            ctx["subject"] = subject
        else:
            subject = inherited.get("subject", "")
        fact_raw = _first(ci, "fact", "grade", "mark_value1", "mark_value", "value")
        if subject and fact_raw is not None:
            grade = parse_grade_value(fact_raw)
            if grade is not None:
                pid = ctx.get("period_id", "")
                descriptor = dict(period_map.get(pid, {}))
                for key in ("period_num", "type_code", "type_value", "start", "end"):
                    if ctx.get(key):
                        descriptor[key] = ctx[key]
                if _is_quarter_period(descriptor):
                    term = _period_term_number(descriptor)
                    if term:
                        comment = _one_line(
                            _html_to_text(
                                _first(
                                    ci,
                                    "comment",
                                    "teacher_comment",
                                    "teachercomment",
                                    "note",
                                )
                            )
                        )[:200]
                        record: dict[str, Any] = {"grade": grade}
                        if comment:
                            record["comment"] = comment
                        result.setdefault(subject, {})[term] = record

        for key in ("periods", "pmarks", "subjects", "items"):
            nested = ci.get(key)
            if isinstance(nested, list):
                walk(nested, ctx)

    walk(records, {})
    return result


def _apply_marks_to_lessons(
    lessons: list[dict[str, Any]],
    marks: list[dict[str, Any]],
    lesson_aliases: dict[str, str],
    period_map: dict[str, dict[str, Any]],
) -> dict[str, int]:
    by_id = {lesson["id"]: lesson for lesson in lessons}
    attached = 0
    skipped_duplicate = 0
    unmatched = 0
    for mark in marks:
        target: dict[str, Any] | None = None
        raw_lesson_id = mark.get("lesson_id") or ""
        if raw_lesson_id:
            normalized_id = lesson_aliases.get(raw_lesson_id, raw_lesson_id)
            target = by_id.get(normalized_id)
        if target is None and mark.get("date") and mark.get("subject"):
            same_day = [
                lesson
                for lesson in lessons
                if lesson["date"] == mark["date"]
                and lesson["subject"].casefold() == mark["subject"].casefold()
            ]
            if len(same_day) == 1:
                target = same_day[0]
        if target is None:
            unmatched += 1
            continue
        grades = target.setdefault("grades", [])
        mark_id = mark.get("id") or ""
        if mark_id and any(grade.get("id") == mark_id for grade in grades):
            skipped_duplicate += 1
            continue
        period: dict[str, Any] = {}
        pid = mark.get("period_id") or ""
        if pid and pid in period_map:
            period.update(period_map[pid])
        for key in ("period_num", "type_code", "type_value"):
            if mark.get(key):
                period[key] = mark[key]
        term = _period_term_number(period) if _is_quarter_period(period) else ""
        if not term:
            term = term_from_date(mark.get("date") or target.get("date") or "")
        grade_id = mark_id or _stable_id(
            "g",
            target["id"],
            mark.get("date"),
            mark.get("subject"),
            mark["value"],
            mark.get("workType"),
            len(grades),
        )
        if any(grade.get("id") == grade_id for grade in grades):
            skipped_duplicate += 1
            continue
        entry: dict[str, Any] = {"id": grade_id, "value": mark["value"]}
        if mark.get("workType"):
            entry["workType"] = mark["workType"]
        if mark.get("comment"):
            entry["comment"] = mark["comment"]
        if term:
            entry["term"] = term
        grades.append(entry)
        # Плоские поля — совместимость со старым клиентом и первая оценка урока.
        if "grade" not in target:
            target["grade"] = mark["value"]
            if mark.get("workType"):
                target["workType"] = mark["workType"]
            if mark.get("comment"):
                target["comment"] = mark["comment"]
            if term:
                target["term"] = term
        attached += 1
    return {
        "attached": attached,
        "skipped_duplicate": skipped_duplicate,
        "unmatched": unmatched,
    }


def normalize_payload(payload: Any, *, updated_at: str | None = None) -> tuple[dict[str, Any], dict[str, Any]]:
    """Преобразовать ответ datamart в {updatedAt, lessons, homework, events, termGrades}.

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
    marks_raw: list[dict[str, Any]] = []
    term_marks_raw: list[dict[str, Any]] = []
    ymarks_raw: list[dict[str, Any]] = []
    periods_raw: list[dict[str, Any]] = []
    lesson_aliases: dict[str, str] = {}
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
                    rci = _ci(record)
                    for alias_key in ("lesson_id", "id", "obj_id", "uuid"):
                        alias = _first_text(rci, alias_key).strip()
                        if alias:
                            lesson_aliases[alias] = item["id"]
            elif kind == "homework":
                item = normalize_homework(record)
                if item is not None:
                    homework.append(item)
            elif kind == "events":
                item = normalize_event(record)
                if item is not None:
                    events.append(item)
            elif kind == "marks":
                marks_raw.append(record)
            elif kind == "term_marks":
                term_marks_raw.append(record)
            elif kind == "year_marks":
                ymarks_raw.append(record)
            elif kind == "periods":
                periods_raw.append(record)

    diagnostics["unknown_types"] = unknown_types
    recognized = any(
        _normalize_group_type(g["obj_type"], []) or g["obj_type"].startswith("(без obj_type")
        for g in diagnostics["groups"]
    )
    if not recognized:
        raise ParseError(
            "В ответе нет известных типов данных (student_lessons, student_homeworks_materials, "
            "student_events, student_marks, student_pmarks). Проверьте INTERVAL_IDS и STUDENT_ID. "
            "Ключи ответа напечатаны выше.",
            diagnostics,
        )

    lessons = _dedupe(lessons)
    homework = _dedupe(homework)
    events = _dedupe(events)

    period_map: dict[str, dict[str, Any]] = {}
    _collect_period_descriptors(periods_raw, period_map)
    _collect_period_descriptors(term_marks_raw, period_map)
    _collect_period_descriptors(marks_raw, period_map)

    marks = _collect_marks(marks_raw)
    mark_stats = _apply_marks_to_lessons(lessons, marks, lesson_aliases, period_map)
    term_grades = _collect_term_marks(term_marks_raw, period_map)
    diagnostics["grades"] = {
        "marks_raw": len(marks_raw),
        "marks_attached": mark_stats["attached"],
        "marks_skipped_duplicate": mark_stats["skipped_duplicate"],
        "marks_unmatched": mark_stats["unmatched"],
        "term_marks_raw": len(term_marks_raw),
        "term_grades": sum(len(by_term) for by_term in term_grades.values()),
        "year_marks_raw": len(ymarks_raw),
    }
    return _finish(lessons, homework, events, updated_at, term_grades), diagnostics


def _finish(
    lessons: list[dict[str, Any]],
    homework: list[dict[str, Any]],
    events: list[dict[str, Any]],
    updated_at: str | None,
    term_grades: dict[str, dict[str, dict[str, Any]]] | None = None,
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
        "termGrades": term_grades or {},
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
    grades = diagnostics.get("grades")
    if grades:
        print(
            "  оценки: "
            f"student_marks {grades['marks_raw']} (привязано {grades['marks_attached']}, "
            f"дублей {grades['marks_skipped_duplicate']}, без урока {grades['marks_unmatched']}), "
            f"итогов за четверть {grades['term_grades']} "
            f"(student_pmarks {grades['term_marks_raw']}, student_ymarks {grades['year_marks_raw']})"
        )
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
                f"недельных интервалов {len(config['intervals'])}, "
                f"учебных годов {len(config['years'])}, "
                f"всего объектов {len(build_payload(config))}…"
            )
            raw = fetch_datamart(config)
            resolved_intervals = config.get("resolved_intervals") or config["intervals"]
            if len(resolved_intervals) > len(config["intervals"]):
                print(
                    f"  история активной четверти: недельных интервалов {len(resolved_intervals)} "
                    f"(добавлено {len(resolved_intervals) - len(config['intervals'])})"
                )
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
    lesson_grades = sum(
        1
        for lesson in normalized["lessons"]
        if lesson.get("grades") or isinstance(lesson.get("grade"), int)
    )
    lesson_grade_values = sum(
        len(lesson.get("grades") or [])
        if isinstance(lesson.get("grades"), list)
        else (1 if isinstance(lesson.get("grade"), int) else 0)
        for lesson in normalized["lessons"]
    )
    term_grades = sum(
        len(by_term) for by_term in (normalized.get("termGrades") or {}).values()
    )
    print(
        f"  уроков: {len(normalized['lessons'])} "
        f"(с оценками: {lesson_grades}, всего оценок: {lesson_grade_values}), "
        f"заданий: {len(normalized['homework'])}, "
        f"событий: {len(normalized['events'])}, "
        f"итогов за четверть: {term_grades}; "
        f"updatedAt: {normalized['updatedAt']}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
