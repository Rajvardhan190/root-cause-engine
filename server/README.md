# Root Cause Engine — Backend (Spring Boot)

This is the backend API for the Root Cause Engine app. **Milestone 1** is
real authentication: user accounts stored in PostgreSQL, passwords hashed
with BCrypt, and JWT-based login sessions. (The app's other data — services,
incidents, etc. — is still mock data in the frontend for now; migrating that
is a later milestone.)

The frontend (the React app in `../root-cause-engine`) is **not yet wired**
to this backend — it still uses its mock login. Wiring it up is the next step
once you've confirmed this server starts and works.

---

## What you need installed

1. **JDK 21 or newer** (Java Development Kit).
   Check: open a terminal and run `java -version`. If it's missing or older
   than 21, install Temurin 21 from https://adoptium.net/.
2. **PostgreSQL** (the database).
   Check: run `psql --version`. If missing, install from
   https://www.postgresql.org/download/windows/ and keep note of the
   password you set for the `postgres` user during install.
3. **Maven** — *optional*. Only needed for the command-line run option below;
   the IDE option doesn't need it (IntelliJ / Eclipse / VS Code bundle their
   own). Check: `mvn -version`.

---

## Step 1 — Create the database

The server expects a database named `rootcause`. Create it once:

```bash
# Opens the Postgres shell as the default "postgres" user; it will ask for
# the password you set when installing PostgreSQL.
psql -U postgres
```

Then inside the `psql` prompt:

```sql
CREATE DATABASE rootcause;
\q
```

That's all the SQL you need — the `users` table is created automatically by
the app the first time it starts.

---

## Step 2 — Point the server at your database

By default the server connects with:

| Setting   | Default value                              |
|-----------|--------------------------------------------|
| URL       | `jdbc:postgresql://localhost:5432/rootcause` |
| Username  | `postgres`                                 |
| Password  | `postgres`                                 |

If your Postgres `postgres` user has a **different password** (very likely),
set these environment variables before running (Windows PowerShell):

```powershell
$env:DB_PASSWORD = "your-postgres-password"
# only if your username/db differ from the defaults:
# $env:DB_USERNAME = "postgres"
# $env:DB_URL = "jdbc:postgresql://localhost:5432/rootcause"
```

(You can also just edit the defaults in
`src/main/resources/application.properties` while developing locally.)

---

## Step 3 — Run the server

### Option A — From your IDE (no Maven needed)

1. Open your IDE (IntelliJ IDEA, Eclipse/Spring Tools, or VS Code with the
   "Extension Pack for Java").
2. **Import this `server` folder as a Maven project** (the IDE detects
   `pom.xml` and downloads the dependencies automatically — this takes a
   minute the first time).
3. Run the `ServerApplication` class (the one with the green "Run" arrow /
   `public static void main`).

### Option B — From the command line (needs Maven)

From inside this `server` folder:

```bash
mvn spring-boot:run
```

Either way, when it's up you'll see Spring Boot's banner and a line like
`Tomcat started on port 8080`.

---

## Step 4 — Confirm it works

With the server running, open a second terminal.

**Health check** (should print `{"status":"ok"}`):

```bash
curl http://localhost:8080/api/health
```

**Create an account:**

```bash
curl -X POST http://localhost:8080/api/auth/signup ^
  -H "Content-Type: application/json" ^
  -d "{\"name\":\"Raj\",\"email\":\"raj@example.com\",\"company\":\"Acme\",\"password\":\"password123\"}"
```

(`^` is the line-continuation character in Windows CMD. In PowerShell use a
backtick `` ` `` instead, or just put it all on one line.)

You should get back JSON with a `token` and a `user`. The admin account is
whatever email matches `app.admin-email` (default `admin@rootcause.io`) —
signing up with that address returns `"role":"admin"`.

**Log in:**

```bash
curl -X POST http://localhost:8080/api/auth/login ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"raj@example.com\",\"password\":\"password123\"}"
```

**Use the token** (copy the `token` string from above):

```bash
curl http://localhost:8080/api/auth/me -H "Authorization: Bearer PASTE_TOKEN_HERE"
```

---

## The API (Milestone 1)

| Method | Path                | Auth        | Body                                   | Returns                     |
|--------|---------------------|-------------|----------------------------------------|-----------------------------|
| GET    | `/api/health`       | none        | —                                      | `{ status }`                |
| POST   | `/api/auth/signup`  | none        | `{ name, email, company, password }`   | `201 { token, user }`       |
| POST   | `/api/auth/login`   | none        | `{ email, password }`                  | `200 { token, user }`       |
| GET    | `/api/auth/me`      | Bearer token| —                                      | `200 { id,name,email,company,role }` |

Error responses are JSON: `{ "error": "...", "message": "..." }` — e.g. a
wrong password gives `401 { "error":"invalid_credentials", "message":"Incorrect email or password." }`.

---

## Notes / things to change before this is "real" production

- **`app.jwt.secret`** in `application.properties` is a dev placeholder. Set a
  long random `JWT_SECRET` env var in any real deployment.
- **`ddl-auto=update`** lets Hibernate manage the schema automatically, which
  is convenient for development. For production, switch to `validate` and use
  a migration tool (e.g. Flyway).
- The token is returned to the client to store. When we wire the frontend,
  it'll be kept in the browser the same way the mock login is today; a more
  hardened setup would use an httpOnly cookie.
