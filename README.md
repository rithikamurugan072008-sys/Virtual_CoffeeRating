# ☕ Coffee Rating Application

A full-stack web application where users vote for their favorite coffee and watch live rankings update in real time. Every vote is permanently stored in **SQLite** using atomic SQL updates and served through a **Flask REST API**.

![Coffee Rating Application Screenshot](screenshots/coffee-rating.png)

---

## ✨ Features

- **Coffee Listing** — Browse 6 curated coffee drinks with high-resolution local photography, tasting notes, and live vote meters.
- **Instant Live Voting** — Click **Vote** to submit votes via the JavaScript Fetch API (`POST /items/<id>/vote`) with zero page reloads.
- **SQLite Persistence** — Votes are stored permanently in `database.db` and survive Flask server restarts.
- **REST API** — Clean JSON endpoints (`GET /items`, `POST /items/<id>/vote`) backed by real SQL queries.
- **Atomic Concurrency Handling** — Uses `UPDATE items SET votes = votes + 1 WHERE id = ?` with SQLite WAL mode and busy timeouts so rapid repeated clicks are never lost.
- **Automatic Sorting & Dynamic Rankings** — Coffee cards and leaderboard entries always re-sort from highest to lowest using authoritative server/database data (`🥇 1st`, `🥈 2nd`, `🥉 3rd`, `4th`, `5th`, `6th`).
- **Leader & Joint Leader Highlighting** — Automatically highlights the top coffee with a gold border, trophy icon, animated badge, and subtle elevation. Ties are handled gracefully as **🏆 Joint Leader**.
- **404 Error Handling** — Voting for an unknown item (e.g., `POST /items/999/vote`) returns HTTP `404 Not Found` with a structured JSON error message.
- **Responsive Design** — Crafted with a warm coffee-shop color palette that adapts cleanly across mobile phones, tablets, laptops, and desktops with zero horizontal scrolling.
- **Loading & Feedback States** — Shows brief button loading states (`Voting...`), pop animations on vote updates, and friendly toast notifications if a request fails.

---

## 🛠️ Technologies Used

| Layer | Technologies |
| --- | --- |
| **Backend** | Python 3, Flask, SQLite, REST API, SQL |
| **Frontend** | HTML5, CSS3, JavaScript (ES6+), Fetch API |
| **Assets** | Local optimized coffee images (`static/images/`) |

---

## 📁 Project Structure

```text
coffee-rating-app/
│
├── app.py                  # Flask server & REST API endpoints
├── init_db.py              # Idempotent SQLite schema & seed script
├── database.db             # SQLite database storing coffee items & votes
├── requirements.txt        # Python dependencies
├── .gitignore              # Git ignore rules
├── README.md               # Project documentation
│
├── screenshots/
│   └── coffee-rating.png   # Application screenshot
│
├── templates/
│   └── index.html          # Main responsive HTML template
│
└── static/
    ├── css/
    │   └── style.css       # Warm coffee theme & responsive styles
    ├── js/
    │   └── app.js          # Fetch API voting, sorting & leaderboard logic
    └── images/
        ├── hero-coffee.jpg
        ├── cappuccino.jpg
        ├── latte.jpg
        ├── espresso.jpg
        ├── mocha.jpg
        ├── americano.jpg
        └── cold-coffee.jpg
```

---

## 🗄️ Database Schema

```sql
CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    votes INTEGER NOT NULL DEFAULT 0
);
```

Seeded coffee items:

1. Cappuccino
2. Latte
3. Espresso
4. Mocha
5. Americano
6. Cold Coffee

> Running `init_db.py` or restarting `app.py` **never** resets existing vote counts.

---

## 🚀 Installation & Setup

1. **Clone the repository**

   ```bash
   git clone <repository-url>
   cd coffee-rating-app
   ```

2. **Create a virtual environment**

   ```bash
   python -m venv venv
   ```

3. **Activate the virtual environment**

   - **Windows (PowerShell / CMD):**

     ```bash
     venv\Scripts\activate
     ```

   - **macOS / Linux:**

     ```bash
     source venv/bin/activate
     ```

4. **Install dependencies**

   ```bash
   pip install -r requirements.txt
   ```

5. **Initialize the SQLite database**

   ```bash
   python init_db.py
   ```

6. **Run the Flask application**

   ```bash
   python app.py
   ```

7. **Open in your browser**

   Visit [http://127.0.0.1:5000](http://127.0.0.1:5000).

---

## 📡 API Documentation

### `GET /items`

Returns all coffee items from SQLite sorted by vote count in descending order (ties ordered by `id` ascending).

**Response `200 OK`:**

```json
[
  {
    "id": 2,
    "name": "Latte",
    "votes": 4
  },
  {
    "id": 1,
    "name": "Cappuccino",
    "votes": 3
  },
  {
    "id": 4,
    "name": "Mocha",
    "votes": 2
  }
]
```

---

### `POST /items/<id>/vote`

Atomically increments the selected coffee's vote count by `1` in SQLite using:

```sql
UPDATE items
SET votes = votes + 1
WHERE id = ?
```

**Response `200 OK`:**

```json
{
  "id": 1,
  "name": "Cappuccino",
  "votes": 4
}
```

---

### `404 Not Found` Behavior

If a client votes for an item ID that does not exist (for example, `POST /items/999/vote`), the API returns HTTP status `404` with:

```json
{
  "error": "Coffee item not found"
}
```

---

## ✅ Testing Checklist

- [x] **Voting:** Clicking **Vote** increases the coffee's vote count by 1 via `POST /items/<id>/vote`.
- [x] **Persistence:** Stopping and restarting Flask preserves all previously saved SQLite votes.
- [x] **Unknown Item (404):** `POST /items/999/vote` returns HTTP `404` with `{"error": "Coffee item not found"}`.
- [x] **Sorting:** Coffees with higher votes automatically appear first on both the grid and leaderboard.
- [x] **Leader Highlight:** Highest-voted coffee receives the gold border, trophy icon, and **Leader** badge (ties display **Joint Leader**).
- [x] **Fast Repeated Clicks:** Concurrent multi-threaded and rapid UI clicks are all counted accurately without lost updates.
- [x] **Server Source of Truth:** Frontend updates match authoritative values returned by SQLite.
- [x] **Responsive UI:** Verified across desktop and mobile viewports with zero horizontal scrolling.

---

## 📄 License

This project is open source and built as a **Full Stack Web Development** portfolio project.
