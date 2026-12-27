# Security

PassOwl is a student project that has not been reviewed by an independent expert. To report a
problem, use "Report a vulnerability" on the Security tab of the repository, not a public issue.

## How it works

```
master password + random salt
  └─ PBKDF2-SHA256, 600 000 rounds ─► master key, never leaves the browser
       ├─ HKDF "auth" ─► auth key ─► server stores Argon2id(auth key)
       └─ HKDF "wrap" ─► wrap key ─► opens the random vault key
                                       ├─ passwords, notes, categories, contacts
                                       └─ private keys for sharing
```

- **Login does not reveal the vault.** The auth key and the wrap key are independent. The browser
  refuses fewer than 600 000 rounds, whatever the server asks for.
- **Every record** is encrypted with AES-256-GCM and a new random IV. The record type and
  identifier are authenticated, so records cannot be swapped with one another.
- **Notes, custom fields, login codes and old passwords** are encrypted together with the password
  they belong to. Login codes are calculated in the browser, QR pictures never leave it.
- **Shares** use a new AES key, encrypted with the recipient's RSA-OAEP key (3072 bits) and signed
  with the sender's ECDSA P-256 key. The server can neither read nor forge them.
  Notes, custom fields and login codes are shared only when you ask for it, old passwords never.
- **Contact keys** are remembered, encrypted, the first time they are seen. When a key changes,
  sharing with that contact stops until you compare the new code.
- **Changing the master password** wraps the same vault key again and ends all other sessions.
  Someone who already copied the vault key and the encrypted data can still read that copy.
- **Keys and the login token live in memory only.** The vault locks after 15 minutes without
  activity, on reload and when the token is refused.

## What the server can see

Usernames, avatars, who shares with whom, the number and approximate size of records, which
passwords are in the same category, what is in the trash, times of changes, IP addresses in the hosting provider's logs,
and an audit log of actions without their content (kept for 90 days). Avatars are public images on Cloudinary.

## What this does not protect against

- **Whoever controls the website's code.** The browser runs the JavaScript it is sent. An attacker
  who takes over the hosting, the domain or a dependency can send code that steals the master
  password. This holds for every web-based password manager.
- **A server that hides or returns old data.** It cannot read or change records, but it can keep
  back a new version, return an older one or delete data. Keep backups.
- **A swapped key at first contact.** Until you compare the code with your contact, you trust the
  server to have given you the right key.
- **A recipient you no longer trust.** Ending a share stops future changes only. Change the
  password itself as well.
- **Someone who opens your vault gets the login codes too.** A login code kept next to its password is
  convenient, but it is no longer a separate factor. Keep the codes of your e-mail and bank elsewhere.
- **A weak master password after a database leak.** The slow key derivation helps, a long
  passphrase helps much more.
- **An infected computer** or a malicious browser extension.
- **A forgotten master password.** There is no recovery.
- **Clipboard history.** The clipboard is cleared after 30 seconds, but the history kept by
  Windows and other tools is out of the browser's reach.
