from alembic import command
from conftest import ALEMBIC
from sqlalchemy import inspect, text

from app import database


def test_down_and_up_again():
    database.engine.dispose()
    command.downgrade(ALEMBIC, "base")
    assert inspect(database.engine).get_table_names() == ["alembic_version"]
    command.upgrade(ALEMBIC, "head")


def test_models_match_the_migrations():
    command.check(ALEMBIC)


def test_statistics_and_audit_cleanup(alice, bob, db):
    alice.share(alice.create("credentials"), bob)
    alice.create("notes")
    rows = db.execute(text(
        "SELECT username, credentials_count, secure_notes_count, shared_out_count, shared_in_count "
        "FROM user_statistics_view")).all()
    assert [tuple(row) for row in rows] == [("alice", 1, 1, 1, 0), ("bob", 0, 0, 0, 1)]

    db.execute(text("UPDATE audit_logs SET created_at = now() - interval '91 days' WHERE action = 'LOGIN_SUCCESS'"))
    db.execute(text("CALL cleanup_audit_logs(90)"))
    actions = {log.action for log in db.query(database.AuditLog)}
    assert "LOGIN_SUCCESS" not in actions and "USER_REGISTERED" in actions
