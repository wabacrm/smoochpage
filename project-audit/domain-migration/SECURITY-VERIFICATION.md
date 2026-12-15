# Security Verification

| Check | Evidence | Status |
|---|---|---|
| Open redirect via `next`/`back` | `safeInternalPath` rejects absolute external URLs, protocol-relative `//host` and `javascript:`; default `/`; legacy `/mohit//evil.example` maps to `/` (wave1 + routes suites) | Verified |
| Notification links | Allow-list; unsafe targets fall back to `/notifications` | Verified |
| Notification data isolation | Server queries filter by authenticated uid; cross-user test with private names | Verified |
| Notification cursor | `before` capped at 140 chars, strict regex, prepared statements | Verified |
| Account order deep link | Only the user's own orders list is searched; unknown id shows a neutral notice | Verified (code + build) |
| Reserved template keys | Normalised compare (`' Account '`, `privacypolicy`, `TEMPLATES` rejected); live keys allowed | Verified |
| Deploy-state file exposure (S-1) | Local Apache: `/.ftp-deploy-sync-state.json` → 403 | Verified locally; **production still serves it until deployed** |
| Directory listing | `Options -Indexes`: `/assets/`, empty directories → 403 locally | Verified locally |
| API protection | `/api/`, `/api/config.sample.php`, `/api/schema.sql` → 403 locally (existing `api/.htaccess`) | Verified locally |
| Analytics on private pages | No tracker requests on direct loads of `/old`, `/auth`, `/account`, `/notifications`, `/create`, recipient pages; SPA nav to `/account` sets `ga-disable-<id>=true` and calls `clarity('stop')` (browser evidence) | Verified |
| Secrets | Diff scanned for key/secret patterns: none. `.env.local`, `dist/`, logs not committed | Verified |
| Payment / Razorpay / Firebase / workflow config | No diff in those files | Verified |
