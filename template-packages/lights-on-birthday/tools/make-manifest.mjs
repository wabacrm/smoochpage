// Generates manifest.json (package contract v3) from the real journey graphs and audio config.
// Usage: node tools/make-manifest.mjs <packageDir> <demoDurationSeconds>
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { BUILDER_SCREENS, RECIPIENT_SCENES, LIMITS } from '../src/journey.ts';

const pkg = process.argv[2];
const demoDuration = Number(process.argv[3]);
const dur = (rel) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(pkg, rel)]).toString().trim());
const round = (n) => Math.round(n * 100) / 100;

const product = JSON.parse(fs.readFileSync(path.join(pkg, 'listing/product-content.json'), 'utf8'));

const fieldScreen = Object.fromEntries(BUILDER_SCREENS.flatMap((s) => s.fieldNames.map((f) => [f, s.id])));
const fields = [
  { name: 'recipientName', label: 'Birthday person’s name', type: 'text', required: true, minLength: 1, maxLength: LIMITS.name, renders: 'Gift, banner, letter greeting and finale.' },
  { name: 'senderName', label: 'Your name', type: 'text', required: true, minLength: 1, maxLength: LIMITS.name, renders: 'Letter signature and finale.' },
  { name: 'birthdayDate', label: 'Birthday date', type: 'date', required: false, timezoneMode: 'date-only', localeAware: true, renders: 'Banner date chip (day and month only; the year is never shown).' },
  { name: 'showAge', label: 'Mention the age they’re turning', type: 'toggle', required: false, renders: 'Controls the age chip.' },
  { name: 'age', label: 'Age they’re turning', type: 'number', required: false, min: LIMITS.ageMin, max: LIMITS.ageMax, visibleWhen: { field: 'showAge', op: 'equals', value: true }, renders: 'Banner chip, e.g. “Your 25th”.' },
  { name: 'surpriseStart', label: 'Opening', type: 'radio', required: true, options: [{ value: 'lights', label: 'Lights-off reveal' }, { value: 'straight', label: 'Straight to the party' }], renders: 'Includes or skips the dark-room scene.' },
  { name: 'palette', label: 'Colours', type: 'radio', required: true, options: [{ value: 'blush', label: 'Blush' }, { value: 'lavender', label: 'Lavender' }, { value: 'sunshine', label: 'Sunshine' }], renders: 'Accent, cake and background colours across all scenes.' },
  { name: 'addPhotos', label: 'Add photos?', type: 'radio', required: true, options: [{ value: 'yes', label: 'Yes, add photos' }, { value: 'no', label: 'No photos' }], renders: 'Includes or skips the photos step and the memories scene.' },
  {
    name: 'photos', label: 'Memory photos', type: 'repeatable-group', required: false, minItems: LIMITS.photosMin, maxItems: LIMITS.photosMax,
    visibleWhen: { field: 'addPhotos', op: 'equals', value: 'yes' },
    repeatableFields: [
      { name: 'photos.src', label: 'Photo', type: 'image-upload', required: true, acceptedMimeTypes: [...LIMITS.photoMimes], maxFileSizeBytes: LIMITS.photoBytes },
      { name: 'photos.caption', label: 'Caption', type: 'text', required: false, maxLength: LIMITS.caption },
    ],
    renders: 'Polaroid stack in the memories scene, in the order chosen.',
  },
  { name: 'letter', label: 'Your letter', type: 'textarea', required: true, minLength: LIMITS.letterMin, maxLength: LIMITS.letterMax, renders: 'Letter scene; line breaks become paragraphs.' },
  { name: 'signoff', label: 'Sign-off', type: 'text', required: false, maxLength: LIMITS.signoff, renders: 'Above the signature in the letter.' },
  { name: 'wishLine', label: 'Line after the wish', type: 'text', required: false, maxLength: LIMITS.wishLine, optionalSection: 'More touches', renders: 'Wish-sent screen.' },
  { name: 'finaleLine', label: 'Final screen line', type: 'text', required: false, maxLength: LIMITS.finaleLine, optionalSection: 'More touches', renders: 'Finale screen.' },
].map(({ renders, optionalSection, ...f }) => ({
  ...f,
  screen: fieldScreen[f.name],
  description: `${optionalSection ? `Optional, inside the collapsed “${optionalSection}” section. ` : ''}Appears in: ${renders}`,
}));

const music = [
  { id: 'party-music-box', path: 'media/audio/music/party-music-box.mp3', scenes: ['gift', 'darkroom', 'banner', 'cake', 'wish', 'memories', 'finale'], volume: 0.42, description: 'Original music-box waltz in 3/4, bright and gentle; ducks to 25% in the dark room.' },
  { id: 'letter-lullaby', path: 'media/audio/music/letter-lullaby.mp3', scenes: ['letter'], volume: 0.36, description: 'Original slow lullaby (warm pad and celesta) for reading the letter.' },
];
const sfx = [
  ['gift-pop', 'button-press', ['gift'], 0.5, 400, 'Soft pop and sparkle when the gift is unwrapped.'],
  ['switch-click', 'button-press', ['darkroom'], 0.55, 300, 'Light-switch click.'],
  ['light-swell', 'interaction-success', ['darkroom'], 0.4, 800, 'Warm shimmer as the lights come on.'],
  ['cake-slice', 'interaction-success', ['cake'], 0.5, 500, 'Gentle whoosh when the cake is cut.'],
  ['confetti-pop', 'completion', ['cake', 'finale'], 0.42, 600, 'Confetti pop with bells.'],
  ['candle-puff', 'button-press', ['wish'], 0.45, 120, 'Breath puff as a candle goes out.'],
  ['wish-chime', 'interaction-success', ['wish'], 0.45, 900, 'Rising chime when the wish is sent.'],
  ['polaroid-flip', 'button-press', ['memories'], 0.4, 200, 'Paper flick when a polaroid moves to the back.'],
];
const SCENE_LEVEL = { gift: 1, darkroom: 0.25, banner: 1, cake: 1, wish: 0.6, memories: 0.9, letter: 1, finale: 1 };

const manifest = {
  packageVersion: '3.0',
  template: {
    id: 'lights-on-birthday',
    slug: 'lights-on-birthday',
    name: 'Lights-On Birthday Surprise',
    description: product.shortDescription,
    category: 'Birthday',
    tags: ['birthday', 'interactive', 'cake', 'memories', 'letter', 'music'],
    version: '1.0.1',
    author: 'SmoochPage',
    licenseNotes: 'All artwork, copy, music and sound effects were created for this template. Demo photos are synthetic illustrations. Inspired by the general “birthday surprise” journey genre; no reference artwork, copy, audio or branding is reused.',
  },
  runtime: { sdkProtocol: '3.0', minRuntimeVersion: '3.0.0', modes: ['builder', 'preview', 'recipient'] },
  entrypoint: 'dist/index.html',
  capabilities: ['media.image-upload', 'audio.playback', 'audio.music', 'audio.sound-effects', 'motion.reduced-motion', 'draft.save', 'date-time.locale', 'live-demo', 'motion.adaptive-quality', 'journey.conditional-branching', 'journey.repeatable-groups', 'journey.draft-resume'],
  storefront: {
    productPage: 'shared-standard',
    shortDescription: product.shortDescription,
    description: product.description,
    thumbnail: { path: 'listing/thumbnail.webp', alt: 'Three phone screens from the template: the lights coming on, a birthday banner with balloons, and a cake cut in half.', width: 1500, height: 900, focalPoint: { x: 0.5, y: 0.48 } },
    gallery: product.gallery,
    demoVideo: {
      path: 'listing/demo.mp4', poster: 'listing/demo-poster.webp', durationSeconds: demoDuration, width: 720, height: 1280,
      captureType: 'real-browser-recording', caption: 'A real recording: personalising the surprise, then the full recipient journey.',
      hasAudio: true, audioCaptureMode: 'muxed-licensed-track',
    },
    liveDemo: { enabled: true, demoPayload: 'preview/demo-payload.json', description: 'Opens the template in preview mode with synthetic sample content. It never saves a card, claims ownership or starts checkout.' },
    sections: product.sections,
  },
  journey: {
    builder: { startScreenId: 'names', completionScreenId: 'review', progressStyle: 'bar', allowBack: true, autosave: true, screens: BUILDER_SCREENS },
    recipient: { startSceneId: 'gift', scenes: RECIPIENT_SCENES.map((s) => ({ ...s, entryAnimation: 'scene-fade-rise' })) },
  },
  fields,
  media: [
    {
      id: 'customer-memory-photos', owner: 'customer', type: 'image', required: false, fieldName: 'photos', minItems: LIMITS.photosMin, maxItems: LIMITS.photosMax,
      acceptedMimeTypes: [...LIMITS.photoMimes], maxFileSizeBytes: LIMITS.photoBytes, retentionPolicy: 'host-default',
      placement: 'Polaroid stack in the memories scene (square crop, object-fit cover), each with its optional caption.',
      fallback: 'When no photos are added, the photos step and the memories scene are skipped.',
    },
    { id: 'system-music', owner: 'system', type: 'audio', required: false, placement: 'Background music across scenes (see audio.sceneAudio).', fallback: 'Silent experience if audio is blocked or fails.' },
    { id: 'system-sfx', owner: 'system', type: 'audio', required: false, placement: 'Short interaction cues (see audio.soundEffects).', fallback: 'Silent interactions.' },
    { id: 'system-artwork', owner: 'system', type: 'svg', required: true, placement: 'Gift, bulb, moon, bunting, balloons, cake, candles and sparkles are inline SVG in the bundle.', fallback: 'None needed; no external images.' },
  ],
  preview: {
    demoPayload: 'preview/demo-payload.json',
    capturePlan: 'preview/capture-plan.json',
    journeyTests: 'preview/journey-tests.json',
    qaEvidence: ['preview/qa/qa-results.json', 'preview/qa/mobile-builder-review.png', 'preview/qa/desktop-builder-review.png'],
  },
  payload: { schemaVersion: '1.0.0', maxBytes: 65536, migrationNotes: 'Photos are stored as host-issued media URLs/IDs, never base64. Unknown or unsafe media URLs are dropped by sanitizePayload().' },
  assetLicenses: [
    { id: 'license-artwork', assetGroup: 'SVG illustrations, layout and copy', source: 'Drawn and written for this template.', basis: 'original-created-for-template' },
    { id: 'license-audio-music', assetGroup: 'Music: party-music-box, letter-lullaby', source: 'Composed and synthesised procedurally for this template (tools/gen_audio.py); no samples.', basis: 'original-created-for-template' },
    { id: 'license-audio-sfx', assetGroup: 'Eight sound effects', source: 'Synthesised procedurally for this template (tools/gen_audio.py); no samples.', basis: 'original-created-for-template' },
    { id: 'license-demo-photos', assetGroup: 'Four synthetic demo images', source: 'Drawn programmatically (tools/gen_demo_photos.py); no real people or photographs.', basis: 'original-created-for-template' },
  ],
  audio: {
    enabled: true,
    unlockPolicy: 'explicit-user-gesture',
    defaultMuted: false,
    startMusicAfterGesture: true,
    masterVolume: 0.7,
    musicTracks: music.map((m) => ({
      id: m.id, path: m.path, format: 'mp3', licenseRef: 'license-audio-music', durationSeconds: round(dur(m.path)), loop: true,
      loopStartSeconds: 0, loopEndSeconds: round(dur(m.path)), volume: m.volume, fadeInMs: 900, fadeOutMs: 700, preload: 'auto', sceneIds: m.scenes,
      duckUnderNarration: false, description: m.description,
    })),
    soundEffects: sfx.map(([id, trigger, scenes, volume, cooldown, description]) => ({
      id, path: `media/audio/sfx/${id}.mp3`, format: 'mp3', licenseRef: 'license-audio-sfx', durationSeconds: round(dur(`media/audio/sfx/${id}.mp3`)),
      trigger, volume, cooldownMs: cooldown, maxConcurrent: 3, sceneIds: scenes, description,
    })),
    sceneAudio: RECIPIENT_SCENES.map((s) => ({
      sceneId: s.id,
      musicTrackId: s.id === 'letter' ? 'letter-lullaby' : 'party-music-box',
      musicBehavior: s.id === 'gift' ? 'start' : s.id === 'letter' || s.id === 'finale' ? 'crossfade' : 'continue',
      transitionMs: s.id === 'letter' || s.id === 'finale' ? 1200 : 700,
      ...(SCENE_LEVEL[s.id] < 1 ? { duckingLevel: SCENE_LEVEL[s.id] } : {}),
    })),
    narration: [],
    pauseWhenHidden: true,
    videoAudioPolicy: 'pause-music',
    rememberMutePreference: true,
    controls: { visible: true, musicToggle: true, sfxToggle: true, volumeControl: true, accessibleLabel: 'Sound settings', placement: 'top-right' },
  },
  experienceUX: {
    builder: {
      navigationMode: 'steps', progressiveDisclosure: true, collapsibleOptionalSections: true, collapseOptionalSectionsByDefault: true, autosave: true,
      autosaveDebounceMs: 900, resumeDraft: true, showSaveStatus: true, validationMode: 'on-next', stickyMobileActions: 'always', confirmBeforeReset: true,
      reviewBeforePreview: true, announceProgressToScreenReader: true,
    },
    recipient: { showStartInstructions: true, allowReplay: true, gestureFallbacks: true, pauseWhenHidden: true, showSoundControl: true, showProgress: 'dots', allowSkipLongAnimations: true, minimumTouchTargetPx: 48 },
  },
  quality: {
    accessibility: { target: 'WCAG-2.2-AA', keyboardNavigable: true, screenReaderSupport: true, focusManagement: true, reducedMotion: true, captionsForSpeech: true, minimumTouchTargetPx: 48, highContrastMode: false },
    motion: { supportsReducedMotion: true, adaptiveQuality: true, webglFallback: true, pauseOffscreenAnimations: true, noMotionOnlyInformation: true, maxParticleCount: 600 },
    performance: { lazyLoadNonCriticalAssets: true, responsiveImages: false, pauseMediaWhenHidden: true, initialJsBudgetKbGzip: 350, initialMediaBudgetMb: 8, maxTextureDimension: 2048, lowMemoryFallback: true },
    privacy: { syntheticDemoDataOnly: true, noSecretsInPackage: true, noCustomerDataInLogs: true, hostManagedUploads: true, noUnapprovedThirdPartyRequests: true, externalRequestPolicy: 'host-sdk-only' },
  },
};

fs.writeFileSync(path.join(pkg, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('manifest.json written');
