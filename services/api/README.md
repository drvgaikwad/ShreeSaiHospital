# Backend API

## Local run with Docker

From the repository root:

```bash
docker compose -f infra/docker-compose.yml up --build
```

The API is available at `http://localhost:8000`; interactive API documentation is at `http://localhost:8000/docs`. PostgreSQL/PostGIS is exposed on port 5432 for local development.

The database container runs SQL files in `database/migrations` in filename order when its data volume is first created. To intentionally recreate a disposable local database from scratch, run:

```bash
docker compose -f infra/docker-compose.yml down -v
docker compose -f infra/docker-compose.yml up --build
```

**Warning:** `down -v` permanently deletes the local database volume. Never use it against a database containing data you need.

## Property search

Exact identifier search:

```http
GET /v1/properties?identifier_scheme=CTS&identifier_value=1234
```

Address-text search:

```http
GET /v1/properties?q=Manpada%20Thane
```

Optional filters include `jurisdiction_code`; result count is limited to 1–50. Search currently queries records already stored in the platform database. It does not connect to government portals and a search result is not proof of ownership.

## Configuration

Set `DATABASE_URL` to a SQLAlchemy-compatible PostgreSQL URL using the psycopg driver, for example `postgresql+psycopg://user:password@host:5432/database`. The API returns HTTP 503 if no database is configured or the database is unavailable.
