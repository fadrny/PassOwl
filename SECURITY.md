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
- **The recovery code** is 200 random bits made in the browser. Like the master password it gives two
  independent keys: one proves the code to the server, which stores only its Argon2id hash, the other
  opens a second wrapped copy of the vault key. Recovering sets a new master password and a new code,
  turns two-factor login off and ends all sessions and trusted devices.
- **Two-factor login** (TOTP) is checked by the server. After the right password alone it returns only a
  single-use ticket valid for 5 minutes, never the wrapped vault key. Each code works once and ten
  attempts are allowed per account in 15 minutes. The TOTP secret is stored encrypted with a key derived
  from `SECRET_KEY`.
- **Passkeys** are the only other way in. The server checks a signature that a copied or changed website
  cannot obtain, with a single-use challenge. The authenticator also gives the browser a secret (the
  WebAuthn PRF extension) that opens one more wrapped copy of the vault key. The server never receives
  that secret. A fingerprint, face or PIN is always required, so a passkey counts as both factors.
  Without the PRF extension a passkey can only replace the code in two-factor login.
- **A trusted device** skips the code for 12 hours in the same tab, or for 30 days when you ask for it. It
  still needs the master password. A stolen device token is therefore useless on its own.
- **Keys and the login token live in memory only.** The vault locks after 15 minutes without
  activity, on reload and when the token is refused.

## What the server can see

Usernames, whether you have a profile picture, who shares with whom, the number and approximate size of records, which
passwords are in the same category, what is in the trash, times of changes, names of trusted devices
(such as "Edge, Windows") and passkeys, the secret for two-factor login, IP addresses in the hosting provider's logs,
and an audit log of actions without their content (kept for 90 days). Profile pictures are
shrunk in the browser, which also removes the place a photo was taken, and encrypted like the rest.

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
- **Someone who finds your recovery code.** With your username it opens the whole vault, without the
  master password and without your phone. Keep it like an identity card, away from the computer.
- **Whoever can unlock your phone or your Google, Apple or Microsoft account.** Synced passkeys are as
  safe as the account that syncs them. Remove a passkey in the settings when you lose the device.
- **Losing both the master password and the recovery code.** Nobody can open the vault then.
- **Two-factor login does not protect a stolen database.** It stops others from logging in with your
  password. Data already copied is protected by the strength of the master password alone.
- **Clipboard history.** The clipboard is cleared after 30 seconds, but the history kept by
  Windows and other tools is out of the browser's reach.
