"""Shared visitor list for the local and tunnel servers on this Mac."""
import hashlib
import sqlite3
import time
from contextlib import closing, contextmanager
from pathlib import Path

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

router = APIRouter()
DATABASE = Path(__file__).resolve().parent / ".cache" / "presence.sqlite3"
ONLINE_SECONDS = 60
RETENTION_SECONDS = 24 * 60 * 60


# Derive the default from the stored browser digest so it survives refreshes and expiry.
COLORS = ("Amber", "Azure", "Coral", "Golden", "Indigo", "Ivory", "Jade", "Lilac",
          "Mint", "Olive", "Peach", "Pearl", "Ruby", "Silver", "Teal", "Violet")
ANIMALS = ("Badger", "Crane", "Dolphin", "Falcon", "Finch", "Fox", "Gecko", "Heron",
           "Koala", "Lynx", "Otter", "Owl", "Panda", "Puffin", "Robin", "Wren")


def nickname(visitor):
    color = COLORS[int(visitor[0], 16)]
    animal = ANIMALS[int(visitor[1], 16)]
    return f"{color} {animal} {int(visitor[2:6], 16):04X}"


class CheckIn(BaseModel):
    token: str = Field(pattern=r"^[0-9a-f]{64}$", min_length=64, max_length=64)
    name: str | None = Field(default=None, max_length=32)


@contextmanager
def connection():
    DATABASE.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(DATABASE, timeout=10)) as db, db:
        db.row_factory = sqlite3.Row
        db.execute("""CREATE TABLE IF NOT EXISTS visitors (
            visitor TEXT PRIMARY KEY, name TEXT, joined INTEGER NOT NULL, seen INTEGER NOT NULL
        )""")
        yield db


@router.post("/api/presence")
def check_in(visit: CheckIn):
    visitor = hashlib.sha256(visit.token.encode("ascii")).hexdigest()
    name = None if visit.name is None else visit.name.strip()
    with connection() as db:
        db.execute("BEGIN IMMEDIATE")
        now = int(time.time())
        online_since = now - ONLINE_SECONDS
        db.execute("DELETE FROM visitors WHERE seen <= ?", (now - RETENTION_SECONDS,))
        db.execute("""INSERT INTO visitors (visitor, name, joined, seen) VALUES (?, ?, ?, ?)
            ON CONFLICT(visitor) DO UPDATE SET
                name = COALESCE(excluded.name, visitors.name),
                joined = CASE WHEN visitors.seen <= ? THEN excluded.joined ELSE visitors.joined END,
                seen = excluded.seen""", (visitor, name, now, now, online_since))
        own = db.execute("SELECT name FROM visitors WHERE visitor = ?", (visitor,)).fetchone()
    return JSONResponse({"name": own["name"] or nickname(visitor)}, headers={"Cache-Control": "no-store"})


def recent_visitors():
    now = int(time.time())
    online_since = now - ONLINE_SECONDS
    with connection() as db:
        rows = db.execute("""SELECT * FROM visitors WHERE seen > ?
            ORDER BY seen > ? DESC, joined DESC, visitor""",
            (now - RETENTION_SECONDS, online_since)).fetchall()
    return [{
        "name": row["name"] or nickname(row["visitor"]),
        "guest": row["visitor"][:6].upper(),
        "joined": row["joined"],
        "online": row["seen"] > online_since,
    } for row in rows]
