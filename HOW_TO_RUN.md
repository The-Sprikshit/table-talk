# How to Run Table Talk (Quick Reference)

Keep this file for whenever you come back to the project after closing everything.

## Every time you want to use it

1. **Open Docker Desktop** — wait for the whale icon to stop animating.

2. **Start the MySQL container** (skip if `docker ps` already shows it running):
   ```
   docker start tabletalk-mysql
   ```
   Confirm with:
   ```
   docker ps
   ```

3. **Go to the project folder:**
   ```
   cd path\to\table-talk
   ```

4. **Run the app:**
   ```
   python app.py
   ```

5. **Open in your browser:**
   ```
   http://localhost:5000
   ```

## When you're done

- Stop Flask: press `Ctrl + C` in its terminal.
- MySQL container can stay running (low resource use), or stop it with:
  ```
  docker stop tabletalk-mysql
  ```

## One-time setup only (already done — don't repeat unless you reinstall/move machines)

- `pip install -r requirements.txt`
- `docker run --name tabletalk-mysql -e MYSQL_ROOT_PASSWORD=yourpassword -p 3307:3306 -d mysql:8.0`
- Creating `.env` from `.env.example` with your DB credentials

## Troubleshooting quick reference

| Symptom | Likely cause | Fix |
|---|---|---|
| `Can't connect to MySQL server` | Container not running | `docker start tabletalk-mysql` |
| `Access denied for user 'root'... (using password: NO)` | `.env` missing or misnamed (e.g. saved as `.env.txt`) | Recreate `.env`, verify with `type .env` |
| `ModuleNotFoundError: No module named 'flask'` (or similar) | `pip install` used a different Python than the one running the app | Use `python -m pip install -r requirements.txt` |
| Page loads but looks unstyled / broken | Browser cached old CSS/JS | Hard refresh: `Ctrl + Shift + R` |
| `docker: Error response... daemon is unable to start` | Docker Desktop app itself isn't open | Open Docker Desktop from Start menu, wait for it to fully load |
