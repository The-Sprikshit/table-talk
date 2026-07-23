# Table Talk

A personal "dictionary" of sites — save a site's name, purpose, keywords, and
category, then look it up by keyword the way you'd look up a word in a
dictionary. Built with a **Flask** REST API backend, a **MySQL** database,
and a hand-built **HTML/CSS/JS** frontend (no framework, no build step).

> Look up a keyword like `programming` and instantly see every site you've
> tagged with it — no more digging through browser bookmarks or memory.

## Features

- 🔍 **Keyword-first search** — type a keyword or click a popular-keyword chip to instantly filter your saved sites
- 📇 **Dictionary-style entries** — each site renders like a catalog entry: headword, definition, category, cross-referenced keywords
- ➕ **Full CRUD** — add, edit, and delete entries through modals, no page reloads
- 🏷️ **Category filtering** and free-text search across all fields
- ✅ **Duplicate-name protection** and inline validation
- 📱 Fully responsive, keyboard accessible (`/` to search, `Esc` to close modals)

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Python, Flask, PyMySQL |
| Database | MySQL 8 (via Docker) |
| Frontend | Vanilla HTML, CSS, JavaScript (no framework) |

## Getting started

### Prerequisites
- [Python 3.10+](https://www.python.org/downloads/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (for MySQL — no local MySQL install needed)

### 1. Clone the repo
```bash
git clone https://github.com/<your-username>/table-talk.git
cd table-talk
```

### 2. Start a MySQL container
```bash
docker run --name tabletalk-mysql -e MYSQL_ROOT_PASSWORD=yourpassword -p 3307:3306 -d mysql:8.0
```
(Use a different host port instead of `3307` if that's free on your machine — just update `.env` to match.)

### 3. Install dependencies
```bash
pip install -r requirements.txt
```

### 4. Configure environment variables
```bash
cp .env.example .env
```
Edit `.env` with your database details:
```
DB_HOST=localhost
DB_PORT=3307
DB_USER=root
DB_PASSWORD=yourpassword
DB_NAME=table_talk
```

### 5. Run it
```bash
python app.py
```
Open **http://localhost:5000** — the database and table are created automatically on first run.

For day-to-day usage after initial setup, see [`HOW_TO_RUN.md`](./HOW_TO_RUN.md).

## Project structure

```
table-talk/
├── app.py                 Flask app: serves the frontend + JSON API
├── db.py                  MySQL connection/query logic (auto-migrates schema)
├── requirements.txt
├── .env.example
├── HOW_TO_RUN.md           Quick day-to-day reference + troubleshooting
├── templates/
│   └── index.html
└── static/
    ├── css/style.css
    └── js/app.js
```

## API reference

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/entries` | List entries — supports `?keyword=`, `?category=`, `?q=` |
| POST | `/api/entries` | Create an entry |
| GET | `/api/entries/<id>` | Get one entry |
| PUT | `/api/entries/<id>` | Update an entry |
| DELETE | `/api/entries/<id>` | Delete an entry |
| GET | `/api/keywords?limit=24` | Most-used keywords (for the chip cloud) |
| GET | `/api/categories` | Distinct categories (for the filter dropdown) |
| GET | `/api/stats` | Total entry count |
| GET | `/api/health` | Database connectivity check |

## License

This project is available for personal use. Add a license of your choice
(e.g. [MIT](https://choosealicense.com/licenses/mit/)) if you plan to share
or open-source it publicly.
