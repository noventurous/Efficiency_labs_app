# Identity integration — decision and staging contract

Selected: Clerk managed identity, not a custom password store. Clerk's published free plan covers the first 50,000 monthly retained users (verify plan and production domain requirements at activation). Supabase Auth was considered; its free projects may pause after inactivity, and adding a second application database is unnecessary. D1 remains the business-record store. This is a provider selection, not a privacy/legal approval or an active account.

Sources (checked 2026-12-06):
- https://clerk.com/pricing
- https://clerk.com/docs/guides/sessions/session-tokens
- https://clerk.com/docs/guides/sessions/customize-session-tokens
- https://clerk.com/docs/guides/sessions/manual-jwt-verification
- https://supabase.com/docs/guides/platform/free-project-pausing
- https://developers.cloudflare.com/d1/worker-api/d1-database/
- https://developers.cloudflare.com/workers/static-assets/binding/

## Configuration, when staging frontend is ready
- Clerk development instance with email verification and hosted recovery enabled. Use a dedicated staging app, not a production identity tenant.
- Configure an additional claim in the **session token**: {"aud":"efficiency-labs-api"}. Use the regular session token, not an arbitrary custom JWT without session ID. Verify signed issuer, exact audience, short expiration, nbf, iat, subject, session ID and authorized party (azp). Missing or mismatched azp fails closed. Reject impersonation and pending session status. No cookies accepted by this API; bearer token sent only to same origin, never persisted by our app.
- AUTH_ISSUER: exact HTTPS Clerk Frontend API origin, no trailing slash. APP_ORIGIN: exact staging application origin, no trailing slash. AUTH_AUDIENCE: efficiency-labs-api. ACCOUNTS_ENABLED defaults off. No test bypass in production entry point.
- Frontend publishable key is public, but no secret key or session token belongs in Git, chat, localStorage or logs. Public JWKS lookup uses configured issuer only, never token-provided URLs.
- Clerk recovery, signup, logout and real session issuance require a staging UI and tenant test; not yet implemented. Production requires review of domain ownership, email deliverability, privacy, plan eligibility, MFA and session revocation semantics. Short token validity reduces, but does not eliminate, the post-signout token window.
- D1: use a dedicated staging database and migration directory commercial/migrations. No production binding or deployment authorized by this commit. Worker route /api and /api/* must run before static assets. Only dist is public. No payment routes are active.
- Account provisioning is explicit POST, atomic, idempotent by issuer + subject; revoked/closed memberships cannot be silently recreated. Products disabled by default. Authorization queries bind identity, account, product and server time on every access. This is the basis for paid server-side functionality, not proof that client-side previews are protected.
- Test suite uses generated keys and a local SQLite D1-shaped adapter. Real D1/Clerk and browser integration remain B04/B07 release gates. No account credentials required yet.
