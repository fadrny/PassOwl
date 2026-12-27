# PassOwl frontend

SvelteKit. Setup is in the [main README](../README.md).

| Command                                           |                                                                                                                                                                                                                                     |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                     | Development server                                                                                                                                                                                                                  |
| `npm run check`, `npm run lint`, `npm run format` | Types, style, formatting                                                                                                                                                                                                            |
| `npm test`                                        | Unit tests, including fixed vectors for the encryption                                                                                                                                                                              |
| `npm run test:e2e`                                | Two users in a real browser. Needs a running API with `ALLOWED_ORIGINS=http://localhost:4173` and `REGISTRATIONS_PER_HOUR=100`, `LOGINS_PER_QUARTER_HOUR=1000`, and once `npx playwright install chromium` (or `PW_CHANNEL=msedge`) |
| `npm run generate-api`                            | Regenerates `src/lib/services/api.ts` from a running API                                                                                                                                                                            |

## Where things are

- `src/lib/crypto/` – all encryption, without any dependency on the rest of the app
- `src/lib/passkey.ts` – passkeys, and what of them may leave the browser
- `src/lib/session.svelte.ts` – login, keys, locking
- `src/lib/vault.svelte.ts` – decrypted content and every change to it
- `src/lib/contacts.svelte.ts` – remembered keys of other users

The Vercel adapter runs only on Vercel and in CI, because it needs symbolic links, which Windows
refuses without administrator rights.
