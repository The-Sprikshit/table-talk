"""
db.py — Database layer for Table Talk (Flask backend)

Connects to MySQL (e.g. your local Docker container) and provides all
CRUD + lookup operations for the `site_entries` table.
"""

import os
from collections import Counter
from contextlib import contextmanager

import pymysql
import pymysql.cursors
from dotenv import load_dotenv

load_dotenv()

DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "port": int(os.getenv("DB_PORT", "3306")),
    "user": os.getenv("DB_USER", "root"),
    "password": os.getenv("DB_PASSWORD", ""),
    "database": os.getenv("DB_NAME", "table_talk"),
    "cursorclass": pymysql.cursors.DictCursor,
    "autocommit": False,
}


def _connect_no_db():
    cfg = {k: v for k, v in DB_CONFIG.items() if k != "database"}
    return pymysql.connect(**cfg)


@contextmanager
def get_connection():
    conn = pymysql.connect(**DB_CONFIG)
    try:
        yield conn
    finally:
        conn.close()


def _column_exists(cur, table, column):
    cur.execute(
        """
        SELECT COUNT(*) AS c FROM information_schema.columns
        WHERE table_schema = DATABASE() AND table_name = %s AND column_name = %s
        """,
        (table, column),
    )
    return cur.fetchone()["c"] > 0


def initialize_db():
    db_name = DB_CONFIG["database"]

    conn = _connect_no_db()
    try:
        with conn.cursor() as cur:
            cur.execute(
                f"CREATE DATABASE IF NOT EXISTS `{db_name}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
        conn.commit()
    finally:
        conn.close()

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS site_entries (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    name VARCHAR(255) NOT NULL UNIQUE,
                    purpose TEXT,
                    keywords VARCHAR(500),
                    category VARCHAR(100),
                    url VARCHAR(500),
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                        ON UPDATE CURRENT_TIMESTAMP
                )
                """
            )
            if not _column_exists(cur, "site_entries", "url"):
                cur.execute(
                    "ALTER TABLE site_entries ADD COLUMN url VARCHAR(500) AFTER category"
                )
        conn.commit()


def test_connection():
    try:
        with get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
        return True, None
    except Exception as e:  # noqa: BLE001
        return False, str(e)


def _row_to_dict(row):
    if row is None:
        return None
    out = dict(row)
    for key in ("created_at", "updated_at"):
        if out.get(key) is not None:
            out[key] = out[key].isoformat()
    out["keyword_list"] = [k.strip() for k in (out.get("keywords") or "").split(",") if k.strip()]
    return out


def add_entry(name, purpose="", keywords="", category="", url=""):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO site_entries (name, purpose, keywords, category, url)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (name.strip(), purpose.strip(), keywords.strip(), category.strip(), url.strip()),
            )
            new_id = cur.lastrowid
        conn.commit()
    return get_entry_by_id(new_id)


def get_all_entries(order_by="name"):
    allowed = {"name", "category", "created_at", "updated_at"}
    if order_by not in allowed:
        order_by = "name"
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(f"SELECT * FROM site_entries ORDER BY {order_by} ASC")
            return [_row_to_dict(r) for r in cur.fetchall()]


def filter_entries(keyword=None, category=None, q=None):
    """Flexible lookup: by exact-ish keyword, category, or a free-text query
    across all fields. Any combination of filters may be supplied."""
    clauses, params = [], []

    if keyword:
        clauses.append("keywords LIKE %s")
        params.append(f"%{keyword}%")
    if category:
        clauses.append("category = %s")
        params.append(category)
    if q:
        clauses.append("(name LIKE %s OR purpose LIKE %s OR keywords LIKE %s OR category LIKE %s)")
        params.extend([f"%{q}%"] * 4)

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(f"SELECT * FROM site_entries {where} ORDER BY name ASC", tuple(params))
            return [_row_to_dict(r) for r in cur.fetchall()]


def get_entry_by_id(entry_id):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM site_entries WHERE id = %s", (entry_id,))
            return _row_to_dict(cur.fetchone())


def update_entry(entry_id, name=None, purpose=None, keywords=None, category=None, url=None):
    fields, values = [], []
    for col, val in (
        ("name", name),
        ("purpose", purpose),
        ("keywords", keywords),
        ("category", category),
        ("url", url),
    ):
        if val is not None:
            fields.append(f"{col} = %s")
            values.append(val.strip())
    if not fields:
        return get_entry_by_id(entry_id)
    values.append(entry_id)
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"UPDATE site_entries SET {', '.join(fields)} WHERE id = %s",
                tuple(values),
            )
        conn.commit()
    return get_entry_by_id(entry_id)


def delete_entry(entry_id):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM site_entries WHERE id = %s", (entry_id,))
            affected = cur.rowcount
        conn.commit()
    return affected > 0


def get_all_categories():
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT DISTINCT category FROM site_entries "
                "WHERE category IS NOT NULL AND category != '' ORDER BY category"
            )
            return [row["category"] for row in cur.fetchall()]


def get_keyword_counts(limit=24):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT keywords FROM site_entries WHERE keywords IS NOT NULL AND keywords != ''"
            )
            rows = cur.fetchall()

    counter = Counter()
    for row in rows:
        for kw in row["keywords"].split(","):
            kw = kw.strip().lower()
            if kw:
                counter[kw] += 1
    return [{"keyword": kw, "count": c} for kw, c in counter.most_common(limit)]


def entry_count():
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) AS c FROM site_entries")
            return cur.fetchone()["c"]


def name_exists(name, exclude_id=None):
    with get_connection() as conn:
        with conn.cursor() as cur:
            if exclude_id:
                cur.execute(
                    "SELECT id FROM site_entries WHERE name = %s AND id != %s",
                    (name.strip(), exclude_id),
                )
            else:
                cur.execute("SELECT id FROM site_entries WHERE name = %s", (name.strip(),))
            return cur.fetchone() is not None
