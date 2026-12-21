# SmoochPage Flipbook Homepage and Legacy Template Removal

Implement a homepage section that helps visitors create a personalized digital storybook using the existing `album3d` / `3d-photo-album` template.

## Product direction

The section should answer three questions immediately:

1. What can I make? A personal storybook from photos, chapter notes and a dedication.
2. Why should I care? It turns scattered memories into a gift someone can open and revisit.
3. What do I do next? Click “Create your storybook” and start a free preview.

Use the existing SmoochPage theme, font stack, spacing system, navigation and product routes. Do not build a second dashboard or checkout. Use the current `/templates/3d-photo-album` route and existing guest draft, preview, login, payment and publishing flow.

## Homepage section

Create a reusable `FlipbookHomeSection` placed after the discovery and category sections, before the general template grid. Include a book-like visual, the headline “Turn your memories into a storybook.”, a concise explanation, three benefits and a clear CTA. Make the art responsive at 320px, 375px, 768px, 1024px and desktop widths. Keep the full book visible with no clipping or horizontal overflow.

## LoveFlix retirement

Remove `loveflix` from public catalog results, homepage cards, search results, trending results and template recommendations. Keep historical orders, purchases, cards, recipient links and notification references readable. Existing `/templates/loveflix` and `/create/loveflix` links must resolve to a safe retirement message or a backward-compatible legacy page according to the existing product policy. Do not delete database rows or historical records.

Add regression coverage for public hiding, historical route safety, catalog ordering and the flipbook CTA. Run TypeScript, lint, production build, catalog tests, payment tests and responsive browser checks.
