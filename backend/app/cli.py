"""Administration from the command line:  python -m app.cli grant-admin alice"""
import argparse
import sys

from sqlalchemy import select

from . import audit, maintenance, two_factor
from .database import Role, SessionLocal, User


def _find(db, username: str) -> User:
    user = db.scalar(select(User).where(User.username == username.strip().lower()))
    if user is None:
        sys.exit(f"User {username} does not exist")
    return user


def disable_two_factor(username: str) -> str:
    """For someone who lost both the phone and the recovery code. They still need their password."""
    with SessionLocal() as db:
        user = _find(db, username)
        if not user.two_factor:
            return "Nothing to change"
        user.totp_secret = user.totp_last_step = None
        two_factor.forget_devices(db, user)
        audit.record(db, user.id, "TWO_FACTOR_DISABLED", "user", user.id)
        db.commit()
        return f"{user.username} now logs in with the master password only"


def set_admin(username: str, admin: bool) -> str:
    with SessionLocal() as db:
        user = _find(db, username)
        role = db.scalars(select(Role).where(Role.name == "admin")).one()
        if (role in user.roles) == admin:
            return "Nothing to change"
        if admin:
            user.roles.append(role)
        else:
            user.roles.remove(role)
        audit.record(db, user.id, "ADMIN_GRANTED" if admin else "ADMIN_REVOKED", "user", user.id)
        db.commit()
        return f"{user.username} is {'now' if admin else 'no longer'} an administrator"


def main(arguments: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    commands = parser.add_subparsers(dest="command", required=True)
    for name, text in (
        ("grant-admin", "make a user an administrator"),
        ("revoke-admin", "take the role away"),
        ("disable-two-factor", "let a user log in without the second step"),
    ):
        commands.add_parser(name, help=text).add_argument("username")
    commands.add_parser("clean-up", help="delete old audit logs, old trash and other expired data now")
    options = parser.parse_args(arguments)

    if options.command == "clean-up":
        maintenance.clean_up()
        print("Done")
    elif options.command == "disable-two-factor":
        print(disable_two_factor(options.username))
    else:
        print(set_admin(options.username, options.command == "grant-admin"))


if __name__ == "__main__":
    main()
