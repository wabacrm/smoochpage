import type { BouquetConfig, BouquetPricingSummary } from './types';

export const PIECE_PRICE_INR = 1;
export const CUSTOM_URL_PRICE_INR = 49;
export const MAX_DEDICATION_CHARS = 400;
export const MAX_SECRET_MESSAGE_CHARS = 200;

/**
 * Display-only client pricing calculation.
 * Authoritative pricing is always recomputed server-side in integer paise by PHP.
 */
export function calculateBouquetPricing(config: BouquetConfig): BouquetPricingSummary {
  const flowerCount = config.flowers.length;
  const addonCount = config.addons.reduce((sum, a) => sum + Math.max(0, Math.floor(a.quantity || 0)), 0);
  const totalPieces = flowerCount + addonCount;
  const piecePriceInr = totalPieces * PIECE_PRICE_INR;
  const customUrlInr = config.customUrlEnabled && config.customSlug.trim() !== '' ? CUSTOM_URL_PRICE_INR : 0;
  const totalInr = piecePriceInr + customUrlInr;
  return {
    flowerCount,
    addonCount,
    totalPieces,
    piecePriceInr,
    customUrlInr,
    totalInr,
    totalPaise: totalInr * 100,
  };
}

export function createFlowerInstanceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `flw_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `flw_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createDefaultBouquetConfig(): BouquetConfig {
  return {
    id: null,
    flowers: [],
    wraps: [
      { layerIndex: 0, materialId: 'korean-matte', colorHex: '#C697A4' },
      { layerIndex: 1, materialId: 'translucent-organza', colorHex: '#F3EDE2' },
    ],
    handle: {
      styleId: 'wrapped-stem',
      finishId: 'silk',
      shapeId: 'tapered',
      proportion: 1,
      colorHex: '#F3D2DC',
    },
    ribbon: {
      styleId: 'silk-grosgrain',
      bowId: 'classic-bow',
      colorHex: '#B91D47',
    },
    addons: [],
    studio: 'soft_ivory',
    messages: {
      recipientName: '',
      senderName: '',
      dedication: '',
      stationeryId: 'ivory-cotton',
    },
    autoArrange: true,
    customSlug: '',
    customUrlEnabled: false,
    updatedAt: Date.now(),
  };
}

/** Curated showcase bouquet rendered on the /bouquet landing hero stage. */
export function createShowcaseBouquetConfig(): BouquetConfig {
  const base = createDefaultBouquetConfig();
  const sampleSpecs: Array<{ varietyId: string; shade: 'light' | 'medium' | 'dark' }> = [
    { varietyId: 'blush-peony', shade: 'medium' },
    { varietyId: 'velvet-rose', shade: 'light' },
    { varietyId: 'pink-lotus', shade: 'medium' },
    { varietyId: 'garden-rose', shade: 'light' },
    { varietyId: 'lavender-sprig', shade: 'medium' },
    { varietyId: 'blush-peony', shade: 'light' },
    { varietyId: 'dutch-tulip', shade: 'medium' },
    { varietyId: 'pink-lotus', shade: 'light' },
    { varietyId: 'vanda-orchid', shade: 'light' },
    { varietyId: 'velvet-rose', shade: 'medium' },
    { varietyId: 'chamomile-daisy', shade: 'light' },
    { varietyId: 'cafe-dahlia', shade: 'medium' },
    { varietyId: 'lavender-sprig', shade: 'light' },
    { varietyId: 'coral-peony', shade: 'light' },
    { varietyId: 'garden-rose', shade: 'medium' },
  ];
  return {
    ...base,
    flowers: sampleSpecs.map((spec, idx) => ({
      instanceId: `showcase_${idx}`,
      varietyId: spec.varietyId,
      shade: spec.shade,
      slotIndex: idx,
      secretMessage: '',
    })),
    addons: [
      { addonId: 'eucalyptus', quantity: 4 },
      { addonId: 'babys-breath', quantity: 3 },
    ],
  };
}
