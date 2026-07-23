"""
app.py — Table Talk backend (Flask)

Serves the frontend (templates/index.html + static/) and a small JSON REST
API backed by MySQL. Run with:

    python app.py

Then open http://localhost:5000 in your browser.
"""

from flask import Flask, jsonify, render_template, request
from pymysql.err import IntegrityError

import db

app = Flask(__name__)

db.initialize_db()


def error(message, status=400):
    return jsonify({"error": message}), status


# ---------------------------------------------------------------------------
# Frontend
# ---------------------------------------------------------------------------
@app.route("/")
def index():
    return render_template("index.html")


# ---------------------------------------------------------------------------
# API: health / stats
# ---------------------------------------------------------------------------
@app.route("/api/health")
def health():
    ok, err = db.test_connection()
    if not ok:
        return error(f"Database unreachable: {err}", 503)
    return jsonify({"ok": True})


@app.route("/api/stats")
def stats():
    return jsonify({"total": db.entry_count()})


# ---------------------------------------------------------------------------
# API: entries (list / create)
# ---------------------------------------------------------------------------
@app.route("/api/entries", methods=["GET"])
def list_entries():
    keyword = request.args.get("keyword", "").strip()
    category = request.args.get("category", "").strip()
    q = request.args.get("q", "").strip()

    if keyword or category or q:
        entries = db.filter_entries(
            keyword=keyword or None, category=category or None, q=q or None
        )
    else:
        entries = db.get_all_entries()

    return jsonify({"entries": entries, "count": len(entries)})


@app.route("/api/entries", methods=["POST"])
def create_entry():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    keywords = (data.get("keywords") or "").strip()

    if not name:
        return error("Site name is required.")
    if not keywords:
        return error("At least one keyword is required so this entry can be found later.")
    if db.name_exists(name):
        return error(f"An entry named '{name}' already exists.", 409)

    try:
        entry = db.add_entry(
            name=name,
            purpose=data.get("purpose") or "",
            keywords=keywords,
            category=data.get("category") or "",
            url=data.get("url") or "",
        )
    except IntegrityError:
        return error(f"An entry named '{name}' already exists.", 409)

    return jsonify({"entry": entry}), 201


# ---------------------------------------------------------------------------
# API: single entry (get / update / delete)
# ---------------------------------------------------------------------------
@app.route("/api/entries/<int:entry_id>", methods=["GET"])
def get_entry(entry_id):
    entry = db.get_entry_by_id(entry_id)
    if not entry:
        return error("Entry not found.", 404)
    return jsonify({"entry": entry})


@app.route("/api/entries/<int:entry_id>", methods=["PUT"])
def update_entry(entry_id):
    if not db.get_entry_by_id(entry_id):
        return error("Entry not found.", 404)

    data = request.get_json(silent=True) or {}
    name = data.get("name")
    keywords = data.get("keywords")

    if name is not None and not name.strip():
        return error("Site name cannot be empty.")
    if keywords is not None and not keywords.strip():
        return error("At least one keyword is required.")
    if name and db.name_exists(name, exclude_id=entry_id):
        return error(f"An entry named '{name}' already exists.", 409)

    try:
        entry = db.update_entry(
            entry_id,
            name=name,
            purpose=data.get("purpose"),
            keywords=keywords,
            category=data.get("category"),
            url=data.get("url"),
        )
    except IntegrityError:
        return error(f"An entry named '{name}' already exists.", 409)

    return jsonify({"entry": entry})


@app.route("/api/entries/<int:entry_id>", methods=["DELETE"])
def delete_entry(entry_id):
    if not db.get_entry_by_id(entry_id):
        return error("Entry not found.", 404)
    db.delete_entry(entry_id)
    return jsonify({"deleted": True})


# ---------------------------------------------------------------------------
# API: keywords / categories
# ---------------------------------------------------------------------------
@app.route("/api/keywords")
def keywords():
    limit = request.args.get("limit", default=24, type=int)
    return jsonify({"keywords": db.get_keyword_counts(limit=limit)})


@app.route("/api/categories")
def categories():
    return jsonify({"categories": db.get_all_categories()})


if __name__ == "__main__":
    app.run(debug=True, port=5000)
