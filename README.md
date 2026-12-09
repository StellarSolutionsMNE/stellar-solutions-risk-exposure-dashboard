# Risk Exposure Dashboard

Choose a date and a minimum risk score to see fictional account exposures in EUR. The React/TypeScript dashboard calls a Python API (FastAPI). PostgreSQL picks each account's latest record on or before that date, then checks its score.

## Run on Windows

Use Python 3.12, Node.js 22.12+ and PostgreSQL. Open two PowerShell windows in the folder containing `requirements.txt`.

### 1. Create the database once

In DBeaver, connect to `postgres` with auto-commit on and run `CREATE DATABASE risk_lab;`. Connect to `risk_lab` and run [sql/setup.sql](sql/setup.sql) as a whole script. The API reads [sql/exposures.sql](sql/exposures.sql) for the dashboard.

### 2. Start the API (first window)

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

$env:PGHOST = '127.0.0.1'  # For a remote database, use the database PC's IPv4 address
$env:PGPORT = '5432'
$env:PGDATABASE = 'risk_lab'
$pgLogin = Get-Credential -UserName 'postgres' -Message 'PostgreSQL login'
$env:PGUSER = $pgLogin.UserName
$env:PGPASSWORD = $pgLogin.GetNetworkCredential().Password

.\.venv\Scripts\python.exe -m uvicorn risk_api.app:app --host 127.0.0.1 --port 8000
```

### 3. Start the frontend (second window)

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Keep both windows open. Try **2026-12-06** and score **70**. Expect five accounts, with `A-103` first (score 94). [Dashboard](http://127.0.0.1:5173/) · [Sample API request](http://127.0.0.1:8000/risk/exposures?as_of=2026-12-06&min_score=70) · [API docs](http://127.0.0.1:8000/docs)

## Troubleshooting

| What you see                             | What to do                                                                                                                                              |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ENOENT` for `package.json`              | Run `cd frontend` from the project root. Run npm there.                                                                                                 |
| `'vite' is not recognized`               | In `frontend`, run `npm.cmd ci`, then `npm.cmd run dev`.                                                                                                |
| Vite warns about Node.js 22.9            | Upgrade to 22.12 or newer. Reopen PowerShell and check `node -v`.                                                                                       |
| Missing `.\.venv\Scripts\python.exe`     | Run the first two commands in step 2 from the project root.                                                                                             |
| **Could not load exposures** or HTTP 500 | Open the sample API request. If refused, start the API. For HTTP 500 or 503, read the API terminal. If you get data, check the Vite proxy to port 8000. |
| `password authentication failed`         | Test the same host, port and user in DBeaver. Restart the API with that PostgreSQL user's working password.                                             |

### When PostgreSQL is on another PC

1. **Test the port.** In the API window, stop Uvicorn with `Ctrl+C` and run `Test-NetConnection $env:PGHOST -Port $env:PGPORT -InformationLevel Quiet`. If `False`, check the database PC's IPv4 address with `ipconfig`. In DBeaver, check `SHOW port;` and `SHOW listen_addresses;`. If Windows Firewall blocks that port, allow inbound TCP on it from the API PC on your private network.
2. **Read the log.** If the port test returns `True` but Python reports `server closed the connection unexpectedly`, find the failed attempt in the PostgreSQL log. With file logging enabled, `SHOW data_directory;` and `SELECT pg_current_logfile();` locate it.
3. **Allow the API PC.** If the log says `no pg_hba.conf entry`, run `SHOW hba_file;` in DBeaver. Edit that file on the database PC. Use your API PC's address and PostgreSQL user in this private LAN example.

   ```text
   host    risk_lab    postgres    192.168.1.103/32    scram-sha-256
   ```

   For a TLS-only server, use `hostssl` and set `$env:PGSSLMODE = 'require'` in the API window. Save, restart Uvicorn and repeat the sample request. Once it returns data, click **Retry** in the dashboard. [PostgreSQL authentication rules](https://www.postgresql.org/docs/18/auth-pg-hba-conf.html)

## Tests

With the database settings from step 2, run `.\.venv\Scripts\python.exe -m unittest discover -s tests -v` from the project root. In `frontend`, run `npm.cmd test`.
