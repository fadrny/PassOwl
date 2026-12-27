# PassOwl API

FastAPI and PostgreSQL. Setup is in the [main README](../README.md).

## Tests

They need a real PostgreSQL. The database from `docker-compose.yml` works without any settings,
otherwise point `TEST_DATABASE_URL` at a throwaway database with "test" in its name.

```bash
pip install --require-hashes -r requirements-dev.txt
pytest
ruff check .
```

## Administration

```bash
python -m app.cli grant-admin alice    # may read the audit log and the list of users
python -m app.cli disable-two-factor alice    # lost phone and recovery code, verify who is asking first
python -m app.cli revoke-admin alice
python -m app.cli clean-up             # the API does this by itself once a day
```

## Changing the database

Change the models in `app/database.py`, then:

```bash
alembic revision --autogenerate -m "what changed"   # review the generated file
alembic upgrade head
```

`../db/db.sql` is a generated overview and CI checks that it is current. Keep its two comment
lines and replace the rest with the output of `alembic upgrade head --sql`.

`../db/stats_role.sql` creates an optional read-only role that sees only `user_statistics_view`.

## Changing dependencies

Edit `requirements.in` or `requirements-dev.in`, then lock them with hashes:

```bash
uv pip compile --universal --generate-hashes --python-version 3.12 requirements.in -o requirements.txt
uv pip compile --universal --generate-hashes --python-version 3.12 requirements-dev.in -o requirements-dev.txt
```
