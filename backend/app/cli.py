"""Administration from the command line:  python -m app.cli grant-admin alice"""
import argparse
import sys

from sqlalchemy import select

from . import audit, maintenance
from .database import Role, SessionLocal, User


def set_admin(username: str, admin: bool) -> str:
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.username == username.strip().lower()))
        if user is None:
            sys.exit(f"User {username} does not exist")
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
    for name, text in (("grant-admin", "make a user an administrator"), ("revoke-admin", "take the role away")):
        commands.add_parser(name, help=text).add_argument("username")
    commands.add_parser("clean-up", help="delete old audit logs and expired rate limits now")
    options = parser.parse_args(arguments)

    if options.command == "clean-up":
        maintenance.clean_up()
        print("Done")
    else:
        print(set_admin(options.username, options.command == "grant-admin"))


if __name__ == "__main__":
    main()
