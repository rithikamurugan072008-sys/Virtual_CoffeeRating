"""Database initialization script for the Coffee Rating application.

Creates the SQLite database schema and seeds the initial coffee items
without resetting or overwriting existing votes.
"""

import os
import shutil
import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
SEED_DATABASE_PATH = BASE_DIR / "database.db"

# Vercel serverless functions have a read-only project directory (/var/task).
# Use /tmp on Vercel (or an explicit DATABASE_PATH env var), while keeping
# database.db in the project root for persistent local development.
IS_SERVERLESS = bool(os.environ.get("VERCEL") or os.environ.get("VERCEL_ENV"))
DATABASE_PATH = Path(
    os.environ.get(
        "DATABASE_PATH",
        "/tmp/database.db" if IS_SERVERLESS else str(SEED_DATABASE_PATH),
    )
)

INITIAL_COFFEES = [
    "Cappuccino",
    "Latte",
    "Espresso",
    "Mocha",
    "Americano",
    "Cold Coffee",
]


def init_db(db_path: Path = DATABASE_PATH) -> None:
    """Create the items table and seed default coffees if the table is empty."""
    db_path = Path(db_path)
    db_path.parent.mkdir(parents=True, exist_ok=True)

    # On serverless hosts (e.g. Vercel /tmp), copy the bundled seed DB once
    # if the writable runtime copy does not exist yet.
    if (
        not db_path.exists()
        and db_path.resolve() != SEED_DATABASE_PATH.resolve()
        and SEED_DATABASE_PATH.exists()
    ):
        shutil.copy2(SEED_DATABASE_PATH, db_path)
        try:
            os.chmod(db_path, 0o644)
        except OSError:
            pass

    conn = sqlite3.connect(db_path, timeout=10.0)
    try:
        # Use WAL mode locally for better concurrent write performance;
        # use DELETE journal mode in serverless /tmp environments.
        if IS_SERVERLESS:
            conn.execute("PRAGMA journal_mode = DELETE;")
        else:
            conn.execute("PRAGMA journal_mode = WAL;")
        conn.execute("PRAGMA busy_timeout = 5000;")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                votes INTEGER NOT NULL DEFAULT 0
            )
            """
        )

        # Only insert default items when the table has no rows yet,
        # so re-running init_db.py never wipes existing vote counts.
        existing_count = conn.execute("SELECT COUNT(*) FROM items").fetchone()[0]
        if existing_count == 0:
            conn.executemany(
                "INSERT INTO items (name, votes) VALUES (?, 0)",
                [(name,) for name in INITIAL_COFFEES],
            )
            print(f"Seeded {len(INITIAL_COFFEES)} coffee items into {db_path.name}.")
        else:
            print(f"Database already contains {existing_count} coffee items. Votes preserved.")

        conn.commit()
    finally:
        conn.close()


if __name__ == "__main__":
    init_db()
