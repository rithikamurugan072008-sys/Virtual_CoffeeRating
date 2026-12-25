"""Database initialization script for the Coffee Rating application.

Creates the SQLite database schema and seeds the initial coffee items
without resetting or overwriting existing votes.
"""

from pathlib import Path
import sqlite3

BASE_DIR = Path(__file__).resolve().parent
DATABASE_PATH = BASE_DIR / "database.db"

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
    conn = sqlite3.connect(db_path, timeout=10.0)
    try:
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
