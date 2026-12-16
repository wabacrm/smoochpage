# Deployment, backup, verification and enablement

Owner's chosen approach: direct production deployment (push/merge to `main` triggers the Hostinger FTP workflow).
No staging environment. Nothing below has been executed in production yet.

## 1. Before merging (owner approval required)
1. Review branch `feat/template-package-platform`.
2. Add a repository **secret** `TEMPLATE_SIGNING_SECRET` (48+ random characters). Do **not** set
   `TEMPLATE_IMPORT_ENABLED` yet: unset means the importer stays off (fail closed).
3. Optional: repository variable `TEMPLATE_RUNTIME_ORIGIN` for a dedicated static subdomain (then also add it to
   `frame-src` in `public/.htaccess`). Default is the main origin with an opaque sandbox.

## 2. Backup (before the first admin import, which creates the new tables)
The four tables may already exist, empty, from the checkpoint code (see README). Still take a backup before importing.
- hPanel → Databases → phpMyAdmin → Export (full, SQL) **or** `mysqldump --single-transaction --routines <db> > smoochpage-<date>.sql`.
- Keep the dump off the web root. Only new tables are created (`template_packages`, `template_package_events`,
  `template_drafts`, `template_media`); one inactive row is added to `templates` per imported package. No existing
  column or row is altered or deleted.

## 3. Deploy
Merge to `main` → workflow builds and uploads. `uploads/tplmedia/**` and `api/storage/**` are excluded from FTP sync so
customer media and package storage are never overwritten.

## 4. Production verification (flag still off)
1. Site, checkout, existing templates and recipient links behave as before.
2. Admin → Template Packages shows "Import disabled".
3. `GET /api/template-packages.php?action=status` without a token → 401; as non-admin → 403.
4. `GET /api/storage/` → 403.
5. Hosting checks: create the private store folder next to `public_html` (`smoochpage-template-store`, 0750) if the
   status shows `storage_ok:false`.

## 5. Enable (after the above passes)
1. Set repository variable `TEMPLATE_IMPORT_ENABLED=true`; re-run the deploy workflow.
2. Admin → Template Packages → upload `lights-on-birthday-1.0.1.zip` → it lands as a validated draft.
3. Check the runtime document headers in DevTools: CSP starts with `sandbox allow-scripts allow-forms`, no
   `X-Frame-Options`. If the site-wide CSP/XFO still appear, LiteSpeed ignored the `<Files>` unset: disable the
   importer and report.
4. Review Validation, Product page, Creator journey (make a test card), Recipient, Assets & audio.
5. Approve, set price and MRP, activate. Check the product page, live demo, a test purchase in **Razorpay test mode**
   only, publish, share link and recipient.
6. Schedule `php public/cron/cleanup-template-media.php` daily in hPanel → Cron Jobs.

## 6. Rollback / kill switch
- Package problem: Admin → Template Packages → Disable (always available), or Rollback to the previous version.
- Platform problem: unset `TEMPLATE_IMPORT_ENABLED` and redeploy (imports stop; disable still works), or revert the
  merge commit. New tables can stay; they are unused when the feature is off.
