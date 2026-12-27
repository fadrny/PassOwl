# PassOwl

A password and note manager with end-to-end encryption. Everything is encrypted and decrypted in
the browser, so the server stores data it cannot read. Student project for KPTW2 and KDBS2.

## Features

- Passwords, notes and categories, with all of their content encrypted, including titles,
  usernames and addresses
- Sharing with other users: every share is encrypted for the recipient and signed by the sender,
  and contacts can be verified by comparing a code
- Notes, custom fields, several addresses, login codes (TOTP) and the last 10 passwords in every record
- Trash with undo, emptied after 30 days
- Unlocking with a fingerprint, face or PIN (passkeys), still end-to-end encrypted
- Printed recovery code for a forgotten master password or a lost phone
- Two-factor login with any authenticator app, trusted devices, recent activity
- Search, favourites, password and passphrase generator, clipboard cleared after 30 seconds
- Light and dark mode, computer and phone layout, full keyboard control
- Its own look: old engravings and sculpture printed in one ink, some of them alive and a different one on every visit, see [`frontend/artwork`](frontend/artwork/README.md)
- Automatic lock when idle, 15 minutes by default
- Encrypted backups, CSV export, import from Bitwarden, 1Password, LastPass, KeePassXC and browsers
- Change of the master password, sign-out on all devices, account deletion

How the encryption works, and what it does not protect against, is in [SECURITY.md](SECURITY.md).

## Technologies

- **Backend:** Python 3.12, FastAPI, SQLAlchemy, Alembic, PostgreSQL
- **Frontend:** SvelteKit, Tailwind CSS, TypeScript, Web Crypto API

## Run it locally

You need Python 3.12, Node.js 22 and Docker (or your own PostgreSQL).

```bash
git clone https://github.com/fadrny/PassOwl.git
cd PassOwl
docker compose up -d
```

**Backend**, on http://localhost:8000 (documentation at `/docs`):

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Linux and macOS: source .venv/bin/activate
pip install --require-hashes -r requirements.txt
cp .env.example .env            # then fill in SECRET_KEY, the file says how
alembic upgrade head
python run.py
```

**Frontend**, on http://localhost:5173:

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

More in [backend/README.md](backend/README.md) and [frontend/README.md](frontend/README.md).

## Deployment

| Where    | Variable                   | Notes                                                                                                                                                             |
| -------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend  | `DATABASE_URL`             | PostgreSQL connection string                                                                                                                                      |
| Backend  | `SECRET_KEY`               | At least 32 random bytes. The API refuses to start with an example value. Changing it ends all sessions, and users with two-factor login need their recovery code |
| Backend  | `ALLOWED_ORIGINS`          | Address of the frontend, for example `https://passowl.example`                                                                                                    |
| Backend  | `CLOUDINARY_CLOUD_NAME`    | Only for avatars                                                                                                                                                  |
| Backend  | `AUDIT_LOG_RETENTION_DAYS` | Optional, 90 by default                                                                                                                                           |
| Backend  | `REGISTRATIONS_PER_HOUR`   | Optional, new accounts per hour from one address, 10 by default                                                                                                   |
| Backend  | `LOGINS_PER_QUARTER_HOUR`  | Optional, login attempts per 15 minutes from one address, 60 by default                                                                                           |
| Backend  | `PASSKEY_RP_ID`            | Optional, the address passkeys belong to, by default the host of the first allowed origin. Changing it makes all passkeys useless                                 |
| Frontend | `PUBLIC_API_URL`           | Address of the API, needed at build time too                                                                                                                      |
| Frontend | `SECRET_CLOUDINARY_*`      | Only for avatars                                                                                                                                                  |

Run `alembic upgrade head` before starting a new version of the backend. Deploy the backend and
the frontend together when the API changes.

### Upgrading from a version before December 2026

Encryption v2 cannot read the old data. **These steps delete everything in the database**, so make
a backup first:

1. In the SQL console of the database: `DROP SCHEMA public CASCADE; CREATE SCHEMA public;`
2. In `backend`, with `DATABASE_URL` pointing at that database: `alembic upgrade head`
3. Deploy the backend and the frontend together
4. Register, then make yourself an administrator: `python -m app.cli grant-admin <username>`
