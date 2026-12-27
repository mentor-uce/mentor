# Registration and single-screen authentication

The landing page enters `/login`; the SPA starts Authorization Code with PKCE S256
immediately. Credentials are entered once in Keycloak's `mentor` login theme.
The theme reuses the existing Mentor logo, typography, colors and split layout.
The frontend does not collect passwords for login or enable the password grant.

`POST /api/v1/auth/register` validates and normalizes institutional email, full
name, career and password. Only STUDENT is assigned. PostgreSQL stores
`mentor_users` with the exact Keycloak subject, email, full name, career and
creation time. Passwords remain transient and are handled by Keycloak only.
`GET /api/v1/users/me` reads that profile by the authenticated subject, retaining
the JWT projection for existing seeded accounts. Roles and email verification
remain authoritative JWT claims.

Invalid input returns 400, duplicate email 409, rate limiting 429, and unavailable
provisioning/persistence 503. Failed persistence compensates only the newly
created identity. A failed compensation requires operator reconciliation by
subject; existing accounts are never deleted or taken over by email.
Registration buckets expire after one minute and count the immediate peer address;
the default is 60 attempts per minute. Shared proxies may share that bucket.

`POST /api/v1/auth/resend-verification` receives `{ "email": "..." }` and returns
204 whether or not the account exists. Only an existing, unverified account gets
the email, at most once per minute. An invalid email returns 400, a repeated
request 429, and disabled or unavailable email delivery 503.

## Local configuration

Start the PostgreSQL, Redis, MongoDB and Keycloak Compose services using the
existing private `backend/.env`. The theme directory is mounted read-only.
Export these operator variables in a private shell (never in source control):

- `KEYCLOAK_ADMIN_URL=http://localhost:8081`
- `KEYCLOAK_REALM=mentor`
- `KEYCLOAK_ADMIN` and `KEYCLOAK_ADMIN_PASSWORD` from the local environment
- `KEYCLOAK_APPLY_MENTOR_THEME=true`
- `REGISTRATION_ENV_OUTPUT=backend/.env.registration`

Run `python backend/scripts/bootstrap_registration.py`. It creates the confidential
`mentor-registration` service account, grants only realm-management `manage-users`,
`view-users` and `view-realm`, and writes its secret to the private output file.
An unmanaged client with that name requires review; the script will not replace it.
Repeated execution retains the same client secret. The administrator credentials
are operator-only and are never backend application credentials.

Start/recreate the backend with both private environment files:

```sh
docker compose --env-file backend/.env --env-file backend/.env.registration --profile app up --build -d backend
```

For a backend running directly on the host, export the generated variables and
use `KEYCLOAK_ADMIN_URL=http://localhost:8081`. Compose overrides this URL with
its internal `http://keycloak:8080` address. No provisioning secret belongs in
frontend runtime configuration or a `VITE_*` variable.

## Verification email

`KEYCLOAK_SEND_VERIFICATION_EMAIL` defaults to false until a working Keycloak SMTP
configuration is available. Signup reports `verificationEmailSent` truthfully;
the SPA directs users to login when no email was sent. Accounts remain unverified
until Keycloak verifies ownership. Disabled or failed email delivery never sets
`emailVerified=true` and does not prevent an already-created account from logging in.

### Realm SMTP (MEN-157)

`mentor-realm.json` reads its `smtpServer` from environment placeholders
(`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`) with STARTTLS
on port 587, enables "Forgot password" and sets `verifyEmail` from
`KEYCLOAK_VERIFY_EMAIL` (default `false`). Locally all of them stay empty, so
nothing changes. In QA the deploy job copies the `qa` environment secrets into the
`keycloak` container of the ECS task definition and sets `KEYCLOAK_VERIFY_EMAIL=true`.
While `verifyEmail` is on, an unverified account must confirm its email before it
can log in. Keycloak imports the realm only when it does not exist yet, so an
already-imported realm must get the same settings once in the admin console
(Realm settings > Email and Login). Amazon SES in sandbox only delivers to verified
recipients.

## Validation

Backend HTTP tests exercise real PostgreSQL/Redis, validation, duplicates and
anonymous signup. Service tests verify compensation and safe email failure.
Frontend tests verify one PKCE redirect under StrictMode and recoverable OIDC errors.
Real local Keycloak/browser acceptance additionally verifies signup through the
existing form, STUDENT login, the stored subject/profile, session reload, and
desktop/mobile theme layout. Operator evidence contains no passwords or tokens.
