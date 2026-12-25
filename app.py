"""Flask backend for the Coffee Rating full-stack application.

Provides the web UI and REST API backed by SQLite for persistent,
atomic vote counting.
"""

from pathlib import Path
import sqlite3

from flask import Flask, jsonify, render_template, request
from werkzeug.exceptions import HTTPException

from init_db import BASE_DIR, DATABASE_PATH, init_db

app = Flask(
    __name__,
    template_folder=str(BASE_DIR / "templates"),
    static_folder=str(BASE_DIR / "static"),
)
app.config["DATABASE"] = DATABASE_PATH

# Ensure the schema exists and initial coffees are seeded on first run,
# while preserving all existing votes across server restarts.
init_db(Path(app.config["DATABASE"]))


def get_db_connection() -> sqlite3.Connection:
    """Open a configured SQLite connection with dictionary-like row access."""
    db_path = Path(app.config["DATABASE"])
    if not db_path.exists():
        init_db(db_path)
    conn = sqlite3.connect(db_path, timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout = 5000;")
    return conn


@app.route("/")
def index():
    """Serve the main Coffee Rating page."""
    return render_template("index.html")


@app.route("/favicon.ico")
def favicon():
    """Avoid noisy 404 errors when browsers request a favicon."""
    return "", 204


@app.route("/items", methods=["GET"])
def get_items():
    """Return all coffee items sorted by vote count in descending order."""
    conn = get_db_connection()
    try:
        rows = conn.execute(
            """
            SELECT id, name, votes
            FROM items
            ORDER BY votes DESC, id ASC
            """
        ).fetchall()
        items = [
            {"id": row["id"], "name": row["name"], "votes": row["votes"]}
            for row in rows
        ]
        return jsonify(items), 200
    except sqlite3.Error:
        return jsonify({"error": "Failed to load coffee items from database"}), 500
    finally:
        conn.close()


@app.route("/items/<int:item_id>/vote", methods=["POST"])
def vote_item(item_id: int):
    """Atomically increment the vote count for a coffee item by 1."""
    conn = get_db_connection()
    try:
        # Use an atomic UPDATE so rapid or concurrent clicks are never lost.
        cursor = conn.execute(
            """
            UPDATE items
            SET votes = votes + 1
            WHERE id = ?
            """,
            (item_id,),
        )
        if cursor.rowcount == 0:
            conn.rollback()
            return jsonify({"error": "Coffee item not found"}), 404

        conn.commit()

        # Fetch the authoritative latest vote count from SQLite.
        row = conn.execute(
            """
            SELECT id, name, votes
            FROM items
            WHERE id = ?
            """,
            (item_id,),
        ).fetchone()

        return (
            jsonify({"id": row["id"], "name": row["name"], "votes": row["votes"]}),
            200,
        )
    except sqlite3.Error:
        conn.rollback()
        return jsonify({"error": "Unable to record your vote. Please try again."}), 500
    finally:
        conn.close()


@app.errorhandler(404)
def handle_not_found(error: HTTPException):
    """Return JSON 404 errors for API endpoints."""
    if request.path.startswith("/items"):
        return jsonify({"error": "Coffee item not found"}), 404
    return jsonify({"error": "Resource not found", "path": request.path}), 404


@app.errorhandler(405)
def handle_method_not_allowed(error: HTTPException):
    """Return JSON 405 errors for invalid HTTP methods."""
    return jsonify({"error": "Method not allowed"}), 405


@app.errorhandler(Exception)
def handle_unexpected_error(error: Exception):
    """Return JSON 500 errors for unexpected failures."""
    if isinstance(error, HTTPException):
        return jsonify({"error": error.description}), error.code
    return jsonify({"error": "Internal server error"}), 500


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
