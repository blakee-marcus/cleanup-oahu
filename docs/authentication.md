# GraphQL authentication

## Architecture

`POST /api/graphql` is a same-origin Next.js App Router route handler. It uses the installed `graphql` package directly rather than adding a second web-server framework: `src/graphql/server.ts` owns schema execution and resolver wiring, `src/graphql/http.ts` owns HTTP/cookie policy, and `src/lib/auth/` owns persistence and authentication. UI code does not import these modules.

SQLite via `better-sqlite3` is the local and single-node persistence baseline. Migration 1 creates `users` and `sessions`; migration 2 adds password-reset tokens; migration 3 adds lifecycle-aware issue-pin, contribution, badge, and audit-record storage. `users.email` has both a unique constraint and a database check requiring `lower(trim(email))`. Session and password-reset tokens are random opaque values; only their SHA-256 hashes are stored. Passwords are accepted only over the mutation transport, hashed with bcrypt (cost 12 by default), and never appear in the GraphQL `User` type.

Authentication answers “which user owns this valid session?” It does not grant resource permissions. Future cleanup-report and volunteer-event services must implement authorization at their own service boundary (ownership, visibility, and allowed state transitions) after calling the authentication service. There are no roles or administrator privileges in this foundation.

## Local development

```bash
npm ci
npm run auth:migrate
npm run dev
```

The default database is `.data/auth.sqlite`, which is ignored by Git. The route also applies pending migrations when it first opens the database; running `auth:migrate` explicitly is recommended and is required before starting multiple production processes.

Example operations:

```graphql
mutation {
  signup(email: "person@example.com", password: "a long local password") {
    user {
      id
      email
    }
  }
}

mutation {
  login(email: "person@example.com", password: "a long local password") {
    user {
      id
      email
    }
  }
}

query {
  currentUser {
    id
    email
    createdAt
    updatedAt
  }
}

mutation {
  logout {
    success
  }
}

mutation {
  requestPasswordReset(email: "person@example.com") {
    accepted
  }
}

mutation {
  resetPassword(
    token: "token-from-approved-delivery-adapter"
    newPassword: "a new long password"
  ) {
    success
  }
}

mutation {
  deleteAccount(password: "the current long password") {
    success
  }
}
```

Sign-up does not create a session; login does. Login sets `cleanup_oahu_session` as `HttpOnly`, `SameSite=Strict`, `Path=/`, and `Secure` in production. Browser JavaScript never receives the token. Logout deletes the server-side session before expiring the cookie. `currentUser` returns `null` for missing, invalid, expired, or logged-out sessions.

Passwords must be 12–72 UTF-8 bytes. Email is trimmed, lowercased, validated, and capped at 254 characters. Duplicate sign-up returns a generic account-creation failure. Wrong-password and unknown-email login attempts return the same message.

## Password recovery

`requestPasswordReset` always returns `{ accepted: true }`, including for unknown or malformed email addresses and rate-limited requests. A known account receives a 32-byte random token through the provider-neutral `PasswordRecoveryDelivery` interface. The database stores only the SHA-256 token hash, replacing any earlier token for that account. Tokens expire after 15 minutes by default, can be consumed once, and are deleted atomically when used. A successful reset changes the bcrypt password hash and revokes every existing session for the account.

Issuance is bounded per normalized email plus client key (three requests per hour by default). This in-memory control is a single-process baseline, not a distributed production boundary. The default delivery adapter is deliberately inactive: no email vendor, account, API key, domain, or production sender was activated. An approved production adapter must implement `PasswordRecoveryDelivery`, deliver only the opaque token over an authorized channel, and avoid logging email bodies or tokens. Until that adapter is approved and configured, reset requests are acknowledged but no message leaves the application.

## Account deletion and retention

`deleteAccount` requires both a valid HTTP-only session and the current password. A successful deletion runs in one database transaction and revokes all sessions by deleting the user row. The browser cookie is then expired. The policy is deterministic:

| Data class                         | Deletion behavior                                                                          | Retention reason                                                              |
| ---------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| User profile, email, password hash | Hard-deleted                                                                               | No account remains                                                            |
| Sessions and password-reset tokens | Hard-deleted by cascading foreign keys                                                     | Credentials must stop working immediately                                     |
| Issue pins                         | Public issue title remains; creator link and private reporter contact are set to `NULL`    | Preserve civic issue history without account identity or private contact data |
| Contributions                      | Public contribution note remains; user link and private note are set to `NULL`             | Preserve public work history anonymously                                      |
| Badges                             | Hard-deleted                                                                               | Personal achievement data has no independent retention need                   |
| Audit records                      | Event type and timestamps remain; actor link becomes `NULL`; records expire after 365 days | Bounded legal/security investigation window without account identity          |
| Account-deletion audit record      | Anonymous event retained for 365 days                                                      | Demonstrate lifecycle enforcement without retaining user PII                  |

Audit rows intentionally have no free-form metadata field, email, IP address, token, or password material. Expired audit rows are removed by `deleteExpiredAuditRecords`; production operations must schedule that purge at least daily. Public issue and contribution text was already public content and is retained anonymously. Content-specific privacy or legal removal remains a moderation action; deletion never retains the private reporter-contact or private-note columns.

## Environment variables

| Variable                             | Default outside production | Production behavior                                            |
| ------------------------------------ | -------------------------- | -------------------------------------------------------------- |
| `AUTH_DATABASE_PATH`                 | `.data/auth.sqlite`        | Set to a durable, access-controlled path on a single Node host |
| `AUTH_SESSION_TTL_SECONDS`           | `2592000` (30 days)        | 300–31536000; cookie and server expiry use the same value      |
| `AUTH_BCRYPT_COST`                   | `12`                       | 10–15; benchmark before raising                                |
| `AUTH_LOGIN_WINDOW_SECONDS`          | `900`                      | 60–86400                                                       |
| `AUTH_LOGIN_MAX_ATTEMPTS`            | `5`                        | 1–100                                                          |
| `AUTH_PASSWORD_RESET_TTL_SECONDS`    | `900`                      | 300–86400                                                      |
| `AUTH_PASSWORD_RESET_WINDOW_SECONDS` | `3600`                     | 60–86400                                                       |
| `AUTH_PASSWORD_RESET_MAX_REQUESTS`   | `3`                        | 1–100                                                          |
| `AUTH_COOKIE_SECURE`                 | `false`                    | Always forced to `true`, even if configured false              |
| `GRAPHQL_INTROSPECTION_ENABLED`      | `true`                     | `false` unless explicitly set to `true`                        |
| `GRAPHQL_DEVELOPER_TOOLS_ENABLED`    | `true`                     | `false` unless explicitly set to `true`                        |

Boolean values must be exactly `true` or `false`; malformed configuration fails closed. Developer tooling means query-only GraphQL requests may use `GET`. Mutations always require `POST`. Introspection is independently controlled, so enabling GET does not silently enable schema discovery.

No application secret is required for sessions because the browser credential is a high-entropy opaque token and the database stores only its hash. Do not add `.env` files, database files, cookies, passwords, or production paths containing credentials to source control.

## Threat assumptions and controls

- TLS terminates at a trusted reverse proxy in production. Plain HTTP must not be used for credentials.
- The endpoint is same-origin, accepts JSON only, limits request bodies to 64 KiB, sends `Cache-Control: no-store`, and uses strict same-site cookies. Cross-origin access is not enabled.
- Login failures are generic. Unknown-account checks still perform bcrypt work to reduce timing differences.
- The built-in login limiter is bounded in memory and keyed by normalized email plus the proxy-provided client address. It is suitable for local/single-process use, not a distributed security boundary.
- GraphQL resolver errors are sanitized. Submitted passwords and password hashes are not logged or returned. Infrastructure logging must also avoid request bodies and `Cookie`/`Set-Cookie` headers.
- Session tokens expire after the configured TTL. Expired rows are removed during identity checks. Logout invalidates the active token immediately.
- Reset requests are enumeration-resistant at the response boundary, rate-limited, short-lived, hashed at rest, and single-use. Successful reset revokes all sessions.
- Account deletion requires password re-authentication, removes private account data, anonymizes retained public records, and revokes all sessions.
- Email verification, OAuth, production database provisioning, account roles, and administrator access are intentionally absent.

## Production requirements

Before production use:

1. Provision a durable database path with least-privilege filesystem permissions and backups; SQLite here supports one application host. Use a separately approved database design before horizontal scaling.
2. Run `npm run auth:migrate` as a single pre-start migration step.
3. Serve only behind HTTPS and keep secure cookies enabled.
4. Keep introspection and GET developer queries disabled unless there is an explicit operational need.
5. Replace or front the in-memory limiter with a trusted-proxy-aware, shared rate limiter. Configure the proxy to overwrite, not append untrusted, client-address headers.
6. Redact request bodies and authentication headers in application, proxy, APM, and error-reporting logs.
7. Monitor authentication failures without recording passwords, cookies, or full email addresses.
8. Install an explicitly approved `PasswordRecoveryDelivery` implementation before advertising password recovery. Keep delivery tokens and message bodies out of logs.
9. Schedule `deleteExpiredAuditRecords` at least daily and verify retention expiry in operational monitoring.
10. Exercise backup restore, reset-token expiry, session revocation, and deletion behavior before launch.

Production database provisioning and deployment remain outside this work.
