# FleetTrack Security Review

Reviewed the FleetTrack API, authentication flow, bootstrap process, and dependency set during implementation.

## Findings and status

| Severity | Finding | Status |
|---|---|---|
| High | Fleet APIs initially had no application-level authentication or authorization. | Fixed: a provisioned administrator session is now required for fleet, dashboard, and report routes. |
| Medium | Unknown-user login skipped bcrypt, creating an account-enumeration timing difference. | Fixed: unknown-user attempts compare against a cost-12 dummy bcrypt hash. |
| Medium | `.env.example` initially contained usable placeholder admin credentials and a signing secret. | Fixed: example credential values are blank and known placeholders are rejected. A focused review still found that weak but non-placeholder values, including repeated-character secrets and common passwords, are accepted; stronger secret/password policy remains unresolved. |
| Medium | Cookie-authenticated mutations have no explicit CSRF token or origin-check middleware. | Unresolved; the implementation relies on `SameSite=Strict` and configured CORS. |
| Medium | Deleting or disabling the administrator does not revoke already-issued sessions before their eight-hour expiry. | Unresolved; protected requests verify the signed session but do not load the admin record. |
| Medium | Login rate limiting is in-memory and not configured for trusted proxies or a shared store. | Unresolved for multi-instance/proxied deployments. |
| Medium | Trip overlap checks can race with concurrent trip creation or updates. | Unresolved; checks and writes are separate operations and are not concurrency-safe. |
| Medium | Vehicle/driver history deletion guards can race with concurrent creation of linked records. | Unresolved; checks and deletes are separate operations and are not concurrency-safe. |
| Critical/moderate | Dependency audit initially found two critical MongoDB driver and two moderate `minimatch` advisories. | Fixed in the current dependency tree: Mongoose was upgraded to 9.13.6, nodemon pinned to 3.1.11, and `npm audit` reported zero vulnerabilities. |

## Verification

- `npm test`: 27 tests passed, 0 failed on the latest run.
- `npm audit`: zero vulnerabilities after the dependency updates.

The API uses an eight-hour signed JWT in an `HttpOnly`, `SameSite=Strict` cookie, marked `Secure` in production. The seed command provisions only the first administrator and stores a bcrypt password hash. Remaining unresolved findings should be addressed before using this assessment project for sensitive production data.
