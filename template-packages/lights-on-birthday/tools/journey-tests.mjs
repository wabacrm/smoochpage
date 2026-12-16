// Generates preview/journey-tests.json from the real journey graphs and verifies it:
// every screen/scene reachable, every edge exercised, no dead ends, expected paths match.
// Usage: node tools/journey-tests.mjs <out.json>
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { BUILDER_SCREENS, RECIPIENT_SCENES, builderPath, recipientPath, sanitizePayload, validateScreen, formatBirthday } from '../src/journey.ts';

const base = {
  recipientName: 'Aarav',
  senderName: 'Riya',
  birthdayDate: '2026-09-28',
  showAge: true,
  age: 25,
  surpriseStart: 'lights',
  palette: 'blush',
  addPhotos: 'yes',
  photos: [
    { src: 'demo/photos/01-sunset.webp', caption: 'that beach sunset' },
    { src: 'demo/photos/02-picnic.webp', caption: 'the picnic we planned for weeks' },
  ],
  letter: 'Happy birthday, you wonderful human. Today is all yours.',
  signoff: 'with love,',
  wishLine: '',
  finaleLine: '',
};

const cases = [
  {
    id: 'full-lights-photos',
    description: 'Lights-off opening with photos: every scene shown.',
    payload: base,
    expectedBuilderPath: ['names', 'birthday', 'style', 'photosChoice', 'photos', 'letter', 'review'],
    expectedRecipientPath: ['gift', 'darkroom', 'banner', 'cake', 'wish', 'memories', 'letter', 'finale'],
    assertions: ['Dark room scene renders', 'Memories polaroids render with captions', 'Date and age chips render'],
  },
  {
    id: 'straight-no-photos',
    description: 'Straight-to-party opening, photos skipped, no date or age.',
    payload: { ...base, surpriseStart: 'straight', addPhotos: 'no', photos: [], birthdayDate: '', showAge: false, age: null, palette: 'lavender' },
    expectedBuilderPath: ['names', 'birthday', 'style', 'photosChoice', 'letter', 'review'],
    expectedRecipientPath: ['gift', 'banner', 'cake', 'wish', 'letter', 'finale'],
    assertions: ['Dark room skipped', 'No empty memories scene', 'No date or age chips'],
  },
  {
    id: 'lights-no-photos',
    description: 'Lights-off opening without photos.',
    payload: { ...base, addPhotos: 'no', photos: [], palette: 'sunshine' },
    expectedBuilderPath: ['names', 'birthday', 'style', 'photosChoice', 'letter', 'review'],
    expectedRecipientPath: ['gift', 'darkroom', 'banner', 'cake', 'wish', 'letter', 'finale'],
    assertions: ['Dark room shown', 'Memories skipped'],
  },
  {
    id: 'straight-photos',
    description: 'Straight opening with photos and custom wish/finale lines.',
    payload: { ...base, surpriseStart: 'straight', wishLine: 'May every candle bring you closer to it.', finaleLine: 'Go eat the biggest slice.' },
    expectedBuilderPath: ['names', 'birthday', 'style', 'photosChoice', 'photos', 'letter', 'review'],
    expectedRecipientPath: ['gift', 'banner', 'cake', 'wish', 'memories', 'letter', 'finale'],
    assertions: ['Custom wish line shown', 'Custom finale line shown'],
  },
];

const builderEdges = new Set();
const recipientEdges = new Set();
for (const c of cases) {
  const p = sanitizePayload(c.payload);
  const bp = builderPath(p);
  const rp = recipientPath(p);
  assert.deepEqual(bp, c.expectedBuilderPath, `${c.id} builder path`);
  assert.deepEqual(rp, c.expectedRecipientPath, `${c.id} recipient path`);
  bp.slice(1).forEach((to, i) => builderEdges.add(`${bp[i]}>${to}`));
  rp.slice(1).forEach((to, i) => recipientEdges.add(`${rp[i]}>${to}`));
  for (const s of bp) assert.deepEqual(Object.values(validateScreen(s, p)).filter(Boolean), [], `${c.id} ${s} validates`);
}

const allEdges = (graph) => graph.flatMap((s) => s.next.map((t) => `${s.id}>${t.to}`));
const missingB = allEdges(BUILDER_SCREENS).filter((e) => !builderEdges.has(e));
const missingR = allEdges(RECIPIENT_SCENES).filter((e) => !recipientEdges.has(e));
assert.deepEqual(missingB, [], 'every builder edge covered');
assert.deepEqual(missingR, [], 'every recipient edge covered');
for (const g of [BUILDER_SCREENS, RECIPIENT_SCENES]) {
  const ids = new Set(g.map((s) => s.id));
  for (const s of g) for (const t of s.next) assert.ok(ids.has(t.to), `edge target ${t.to} exists`);
  const terminal = g.filter((s) => s.next.length === 0);
  assert.equal(terminal.length, 1, 'exactly one terminal node');
}

// Validation and sanitisation edge cases
assert.ok(validateScreen('names', sanitizePayload({})).recipientName);
assert.ok(validateScreen('birthday', { ...sanitizePayload(base), showAge: true, age: 0 }).age);
assert.ok(validateScreen('photos', { ...sanitizePayload(base), photos: [] }).photos);
assert.ok(validateScreen('letter', { ...sanitizePayload(base), letter: 'short' }).letter);
assert.equal(sanitizePayload({ photos: [{ src: 'javascript:alert(1)' }, { src: '../../etc/x.png' }, { src: 'https://cdn.example/a.webp' }] }).photos.length, 1);
assert.equal(sanitizePayload({ recipientName: 'x'.repeat(500) }).recipientName.length, 40);
assert.equal(formatBirthday('2026-09-28', 'en-IN'), '28 September');
assert.equal(formatBirthday('2026-01-01', 'en-IN'), '1 January', 'no timezone shift on date-only values');

const out = process.argv[2];
if (out) fs.writeFileSync(out, JSON.stringify({ schemaVersion: '1.0.0', cases }, null, 2) + '\n');
console.log(`journey tests: ${cases.length} cases, builder edges ${builderEdges.size}/${allEdges(BUILDER_SCREENS).length}, recipient edges ${recipientEdges.size}/${allEdges(RECIPIENT_SCENES).length} — PASS`);
