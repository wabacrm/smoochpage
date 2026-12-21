# SmoochPage — Post-Merge Wave 1 Verification Report

**Date:** 2026-12-14  
**Merge Commit (`origin/main`):** `3ee36548ce471a471b535f18c67480f2732ddf33`  
**PR Merged:** https://github.com/wabacrm/smoochpage/pull/5 (`MERGED` at `2026-12-14T17:47:24Z`)  
**Mode:** VERIFICATION-ONLY (no source edits, no commits, no pushes, no deploys, no production DB writes, no payments).

---

## Status Matrix

| Area | Check | Status | Environment |
|---|---|---|---|
| **Phase 1** | Local branch & clean tracked tree | `PASS` | Local git (`fix/wave-1-security-data-checkout-hardening` @ `9c188c9`) |
| **Phase 1** | `origin/main` contains merge commit `3ee36548ce471a471b535f18c67480f2732ddf33` | `PASS` | GitHub / local `origin/main` |
| **Phase 1** | PR #5 `MERGED`, workflow `449419471` `disabled_manually`, 0 queued/running deploys | `PASS` | GitHub Actions REST API |
| **Phase 2 (`FE-006`)** | MariaDB 12.3.4 coupon sync test against isolated disposable DB | **`BLOCKED`** | No MariaDB instance or working local MySQL binary available |
| **Phase 2 (`FE-006`)** | Local SQLite coupon unit suite (`tests/wave1_backend_payload_coupon_test.php`) | `PASS` *(NOT MariaDB)* | Prior local run: 56/56 on PDO SQLite; tree identical to `3ee3654` |
| **Phase 3 (`FE-014`)** | Real Razorpay Test Mode checkout receipt verification on staging | **`BLOCKED`** | No staging URL, isolated test DB, or dedicated staging test account configured |
| **Phase 3 (`FE-014`)** | Mocked checkout lifecycle harness (`tests/fe014_checkout_lifecycle_test.mjs`) | `PASS` *(NOT real Razorpay)* | Prior local run: 3/3 with mocked `window.Razorpay` & `fetch` |
| **Phase 4 (`FE-017`)** | Code audit: locked-card `GET` & `unlock` strip `pc`, `ue`, `m`, `p`, `mem` | `PASS` | Source inspection of `origin/main:public/api/card.php` + `stripPrivateCardFields()` |
| **Phase 4 (`FE-017`)** | Production read-only `SELECT` counts for active legacy `payload['pc']` cards | **`BLOCKED`** | No production DB connection/credentials available locally (`public/api/config.php` absent, `DB_HOST` unset) |

---

## Phase 1 — Merged Baseline & Deployment Safety (`PASS`)

Exact commands executed:
- `git fetch origin main` → `origin/main` updated `e2abca7..3ee3654`.
- `git branch --show-current` → `fix/wave-1-security-data-checkout-hardening` (HEAD `9c188c9ddade09b46d3b6b1d00c71bee15d2bdb0`).
- `git status -s | grep -v '^??'` → zero modified or staged tracked files.
- `git merge-base --is-ancestor 3ee36548ce471a471b535f18c67480f2732ddf33 origin/main` → `MAIN_CONTAINS_MERGE_COMMIT=YES`.
- `git diff 9c188c9 origin/main` → empty (tree on `origin/main` matches reviewed PR #5 head byte-for-byte).
- `gh pr view 5 --repo wabacrm/smoochpage --json state,mergedAt,mergeCommit,baseRefName,headRefOid` → `state: "MERGED"`, `mergedAt: "2026-12-14T17:47:24Z"`, `mergeCommit.oid: "3ee36548ce471a471b535f18c67480f2732ddf33"`.
- `gh api repos/wabacrm/smoochpage/actions/workflows/449419471 --jq '{id, name, state}'` → `state: "disabled_manually"` (unchanged).
- `gh api "repos/wabacrm/smoochpage/actions/runs?status=in_progress" --jq '.total_count'` → `0`.
- `gh api "repos/wabacrm/smoochpage/actions/runs?status=queued" --jq '.total_count'` → `0`.
- Latest run (`per_page=1`) → `id: 49318471858`, `head_sha: "e2abca71acca2c3555d769065b50d57391f83a66"`, `completed` / `success`, `2026-12-14T15:11:49Z`. **No deployment occurred.**

*(Note: Hostinger hPanel independent Git auto-deploy still cannot be checked from this workspace — operator should verify inside hPanel.)*

---

## Phase 2 — `FE-006`: MariaDB 12.3.4 Coupon Synchronization (`BLOCKED`)

### Availability Check
- `mariadb`: **not found**
- `mariadbd`: **not found**
- `docker`: **not found**
- `podman`: **not found**
- `/opt/homebrew/bin/mysqld` (`mysql 9.5.0_3`): **broken** (`Library not loaded: /opt/homebrew/opt/abseil/lib/libabsl_base.2508.0.0.dylib`)
- `TEST_DB_HOST`: **UNSET**
- `DB_HOST`: **UNSET**
- `public/api/config.php`: **ABSENT**

SQLite results (`56/56` in `tests/wave1_backend_payload_coupon_test.php`) are explicitly **NOT** substituted as MariaDB verification.

### MariaDB-Specific Behaviors Pending Verification
1. InnoDB `PDOStatement::rowCount()` semantics when updating an already-inactive coupon (`0` changed rows vs `1` matched row). Code defensively checks `!is_array($existingRow)` before tombstoning, avoiding duplicate PK inserts.
2. `coupons` column types/constraints (`code VARCHAR(32) PK`, `discount_type ENUM('percent','flat')`, `discount_value INT UNSIGNED`, `min_order_inr INT UNSIGNED`, `is_active TINYINT(1)`, `created_at INT UNSIGNED`) on MariaDB 12.3.4 strict mode.
3. Transaction rollback atomicity across `coupons` and `site_settings` (`ENGINE=InnoDB`) if the `site_settings` write fails after `syncCouponsFromSettings()` modifies `coupons`.
4. Full 9-case matrix on an isolated disposable schema: create, update, delete + tombstone, default-only `LOVE20` deletion, case normalization (`love20` → `LOVE20`), inactive protection, stale `save_settings` reactivation block, rollback on failure, and `validate_coupon` / `resolveOrderPricing()` consistency.

### Prerequisite to Unblock
Provision an isolated disposable MariaDB 12.3.4 database/schema loaded with `project-audit/SMOOCHPAGE_FINAL_DATABASE.sql` (never the production database), then execute a temporary PHP PDO integration script invoking `normalizeCouponCode()`, `sanitizeConfigCoupons()`, `deactivateCouponAuthoritatively()`, `syncCouponsFromSettings()`, and `resolveOrderPricing()` covering all 9 cases plus forced transaction rollback.

---

## Phase 3 — `FE-014`: Real Razorpay Test Mode Staging Verification (`BLOCKED`)

### Availability Check
- `STAGING_URL`: **UNSET**
- `TEST_DB_HOST`: **UNSET**
- `RAZORPAY_KEY_ID`: **UNSET** (locally)
- `FIREBASE_PROJECT_ID`: **UNSET** (locally)
- Live `https://smoochpage.store` currently still runs pre-Wave-1 `e2abca7` (deployment workflow `449419471` is `disabled_manually`), and production checkout/payments are prohibited anyway.
- Historical record (`project-audit/MODULE-1-FINAL-PRODUCTION-SIGNOFF.md`) documents prior operator verification that Hostinger production Razorpay uses `rzp_test_` (Test Mode only).

### Prerequisite to Unblock
1. Deploy `main` (`3ee36548ce471a471b535f18c67480f2732ddf33`) to an **isolated staging environment** backed by a separate MariaDB test database, Firebase Test/staging auth, and **Razorpay Test Mode (`rzp_test_`)** credentials (do NOT use production DB or real customer accounts).
2. Using a dedicated staging test user, verify end-to-end:
   - Successful Test Mode paid template purchase (`MohitCreatePage`).
   - Verified `Payment ID` receipt stays visible until clicking `Continue →`, then publishes cleanly.
   - Cancellation (`ondismiss`) and failed verification never show success or grant entitlements.
   - Duplicate submit / duplicate callback creates exactly 1 `orders` row, 1 `template_entitlements` row, and 1 published card (verify via read-only `SELECT` queries).

---

## Phase 4 — `FE-017`: Legacy `payload['pc']` Audit

### Code Inspection (`PASS`)
Inspected merged `origin/main:public/api/card.php` and `public/api/lib/card_payload.php`:
- **`GET ?id=`** (lines 50–70): sets `$hasPasscode = !empty($row['passcode_hash']) || !empty($payload['pc']);`. When locked, returns **only** `['i', 'k', 't', 'f', 'oc', 'th', 'lg', 'pq', 'locked']` — never `pc`, `ue`, `m`, `p`, or `mem`. When unlocked, runs `stripPrivateCardFields($payload)`.
- **`POST ?action=unlock`** (lines 113–146): checks `passcode_hash` with `password_verify()` first; uses `hash_equals((string)$payload['pc'], $passcode)` **only** when `passcode_hash` is empty and `payload['pc']` is non-empty. Protected by persistent per-card + per-IP rate limiting (`5` → 60s, `8` → 300s) and dummy-hash timing mitigation. Calls `stripPrivateCardFields($payload)` before returning the unlocked card.
- **`POST` create & `PUT` update** (lines 155–283): hash `pc` with `password_hash(..., PASSWORD_DEFAULT)` into `cards.passcode_hash` and never store plaintext `pc` or `ue` in `payload_json`.
- Local `stripPrivateCardFields()` check executed cleanly: `HAS_PC=0`, `HAS_UE=0`.
- Legacy fallback was **NOT** removed; zero card records were modified.

### Production Read-Only `SELECT` Audit (`BLOCKED`)
No production DB connection or credentials are available in this workspace (`public/api/config.php` absent, `DB_HOST` unset). **Zero production queries or writes occurred.**

Run this **strictly read-only `SELECT`** query in Hostinger phpMyAdmin (selects counts only — zero passcodes, zero emails, zero PII):
```sql
SELECT
  COUNT(*) AS total_active_cards,
  SUM(CASE WHEN passcode_hash IS NOT NULL AND passcode_hash <> '' THEN 1 ELSE 0 END) AS modern_hashed_cards,
  SUM(CASE WHEN (passcode_hash IS NULL OR passcode_hash = '') AND JSON_EXTRACT(payload_json, '$.pc') IS NOT NULL AND JSON_UNQUOTE(JSON_EXTRACT(payload_json, '$.pc')) <> '' THEN 1 ELSE 0 END) AS legacy_pc_fallback_cards,
  SUM(CASE WHEN (passcode_hash IS NULL OR passcode_hash = '') AND payload_json LIKE '%"pc"%' AND (JSON_EXTRACT(payload_json, '$.pc') IS NULL OR JSON_UNQUOTE(JSON_EXTRACT(payload_json, '$.pc')) = '') THEN 1 ELSE 0 END) AS needs_manual_check_cards
FROM cards
WHERE is_active = 1;
```
*(Note: do not print `payload_json`, `pc`, `user_email`, or `passcode_hash`.)*

---

## Remaining Production Risks & Summary

1. **Deployment remains safely blocked** (`449419471` = `disabled_manually`; production still serves `e2abca7`).
2. **`FE-006` MariaDB 12.3.4** (`BLOCKED`) — must be tested on an isolated disposable MariaDB 12.3.4 DB before deploying Wave 1.
3. **`FE-014` real Razorpay Test Mode staging** (`BLOCKED`) — must be tested on isolated staging before deploying Wave 1.
4. **`FE-017` production counts** (`BLOCKED`) — operator must run the SELECT-only phpMyAdmin query above before any future decision to retire legacy `payload['pc']`.
5. **Pre-existing deferred items (unchanged):** owner-only `account.php:26` legacy `ue` stripping, `320px` underlying-page horizontal overflow on `/mohit/templates/for-my-princess`, `normalizeCouponCode()` vs `payments.php:266` punctuation mismatch, no GitHub CI workflow, legacy Node ESM test scripts.
