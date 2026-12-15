# Database Integrity Report

| Question | Answer | Status |
|---|---|---|
| Schema changes | None. `public/api/schema.sql` and all migration files untouched. No `CREATE`/`ALTER`/`DROP` added. | Verified (diff) |
| Data changes | None. No production database was accessed. All tests use in-memory SQLite. | Verified |
| New writes | None. The notification feed is read-only `SELECT`s on `orders`, `cards`, `gift_sessions`, `subscriptions`. The only template write path (`save_template`) gained a validation guard before its existing `INSERT`. | Verified |
| Read state storage | Browser localStorage only (`sp_notif_read_v2:{uid}`), no table. | Verified |
| Query safety | Prepared statements with bound user id and cursor values; limit clamped to 1–50. | Verified |
| Query cost | Each feed request runs four indexed-by-user queries (orders, cards, sessions joined to cards, subscriptions) limited per page. Not load-tested against production volumes. | Not verified |
| MariaDB compatibility of new SQL | Uses only `SELECT … WHERE … ORDER BY … LIMIT` and an inner join; no vendor-specific syntax. Not executed on MariaDB (FE-006 environment not available). | Not verified |
| Stored URLs | Cards and orders store no `/mohit` URLs (links are built at render time), so no data rewrite is needed. Share links `/{key}/#c=` keep working. | Verified (code) |
