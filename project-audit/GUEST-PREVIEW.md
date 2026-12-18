# Guest creation and conversion reporting

Product and demo pages open the editor directly. Editing an existing card still requires authentication. Visitors can preview before signing in. Selecting publish opens an inline email, signup or Google popup flow. The next explicit click continues checkout or free publishing. No automatic order or publish occurs at login.

## Draft lifetime

The editor stays mounted during auth loading, cancellation, failure and success. Opening another template, logging out or switching between signed-in accounts resets the storefront editor. The shared draft hook keeps guest edits in session storage, changes to a user-scoped session key after login and excludes PINs and passwords. It leaves existing account drafts and legacy unscoped storage untouched. Previously unscoped saves cannot be automatically attributed to an owner. Other editors can rely on live memory only. Reloading, changing tabs or devices, or closing the editor may lose an unfinished gift.

Classic previews use a property on the same-origin iframe element. The preview URL alone cannot reproduce the gift. Imported packages retain the same sandbox throughout login. Guest photo originals stay in host memory. The sandbox gets small JPEG previews. Only referenced originals go through the authenticated upload API after confirmation. Successful upload results are reused on checkout retry. A guest session never overwrites or deletes a prior server draft. The guest media cache permits 16 additions per session, including replacements, independently of the package's own photo limit.

## Admin dashboard

Template conversions covers today and the previous six UTC days. Event totals are first-party counts, not unique people or an attributed conversion rate. Retail events are advisory. A visitor can generate repeats or fabricate events. Use paid template orders from the database for purchase totals. This figure excludes free publications and separate bouquet orders. It can include purchases from before event collection began.

The browser sends an allowlisted event name only. GPC and Do Not Track suppress collection. The API needs write access to the existing protected api/logs directory. It retains 30 days of aggregate counts, pruned on writes. No database migration or external tracking setup is required. Existing verified purchase analytics and third-party privacy restrictions remain in place.

A preview event indicates opening a classic preview or interacting with a native preview. The current package bridge does not expose internal preview transitions. Packages can signal personalization through changed autosaves. Link copies are recorded on classic and package copy controls only. Checkout errors, closures and verification errors are separate from payment failures.

## Local regression checks

Run npm run build before node --test tests/*.mjs for the generated SEO manifest. Run npm run lint, the individual PHP suites under tests, and bash tests/e2e/guest-api.sh. The latter uses an isolated temporary SQLite database and fixture sign-ins.

For browser acceptance, start Vite on 127.0.0.1 port 5273 with VITE_E2E_AUTH=1 only for local tests. Run node tests/e2e/guest-preview.cjs with PW_CORE, CHROME and PACKAGE_DIST pointing at local Playwright, Chrome and the compiled Lights-On Birthday package. The harness intercepts API requests and login methods. Never enable the test flag in production.
