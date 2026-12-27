"""Takes the connection from the application's own settings (DATABASE_URL)."""
from alembic import context

from app.database import Base, engine

options = {"target_metadata": Base.metadata, "compare_server_default": True}

if context.is_offline_mode():
    context.configure(dialect_name="postgresql", literal_binds=True, **options)
    with context.begin_transaction():
        context.run_migrations()
else:
    with engine.connect() as connection:
        context.configure(connection=connection, **options)
        with context.begin_transaction():
            context.run_migrations()
