import { createDefaultBouquetConfig, createFlowerInstanceId } from '../pricing.ts';
import type { BouquetConfig, FlowerInstance, ShadeKey } from '../types.ts';

export interface BouquetAiGenerationResult {
  config: BouquetConfig;
  provider: 'deterministic-fallback' | 'external';
  summary: string;
}

/**
 * Provider-independent AI service interface for natural-language bouquet generation.
 * AI output produces a candidate BouquetConfig that is always validated by the editor and PHP backend;
 * AI output never determines pricing or bypasses server validation.
 */
export interface BouquetAiService {
  readonly providerName: string;
  generateFromPrompt(prompt: string): Promise<BouquetAiGenerationResult>;
}

/**
 * Deterministic florist recommendation fallback used when no external AI provider is configured.
 * Translates natural-language mood, color, flower, and wrapping keywords into a validated BouquetConfig.
 */
export class DeterministicFloristFallback implements BouquetAiService {
  readonly providerName = 'SmoochPage Florist Recommender (Deterministic Fallback)';

  async generateFromPrompt(prompt: string): Promise<BouquetAiGenerationResult> {
    const q = prompt.toLowerCase();
    const base = createDefaultBouquetConfig();
    const picks: Array<{ varietyId: string; shade: ShadeKey }> = [];

    if (q.includes('lotus')) picks.push({ varietyId: 'pink-lotus', shade: 'medium' }, { varietyId: 'white-lotus', shade: 'light' });
    if (q.includes('white') || q.includes('ivory')) picks.push({ varietyId: 'garden-rose', shade: 'light' }, { varietyId: 'white-lotus', shade: 'light' });
    if (q.includes('rose')) picks.push({ varietyId: 'velvet-rose', shade: q.includes('pastel') ? 'light' : 'medium' });
    if (q.includes('lavender') || q.includes('purple')) picks.push({ varietyId: 'lavender-sprig', shade: 'medium' }, { varietyId: 'vanda-orchid', shade: 'light' });
    if (q.includes('peony') || q.includes('pastel') || q.includes('romantic')) picks.push({ varietyId: 'blush-peony', shade: 'light' }, { varietyId: 'blush-peony', shade: 'medium' });
    if (q.includes('tulip')) picks.push({ varietyId: 'dutch-tulip', shade: 'medium' });
    if (q.includes('orchid')) picks.push({ varietyId: 'phalaenopsis-orchid', shade: 'medium' });
    if (q.includes('dahlia')) picks.push({ varietyId: 'cafe-dahlia', shade: 'medium' });

    if (picks.length === 0) {
      picks.push(
        { varietyId: 'blush-peony', shade: 'light' },
        { varietyId: 'garden-rose', shade: 'light' },
        { varietyId: 'lavender-sprig', shade: 'light' }
      );
    }

    const flowers: FlowerInstance[] = [];
    for (let i = 0; i < 12; i++) {
      const p = picks[i % picks.length];
      flowers.push({
        instanceId: createFlowerInstanceId(),
        varietyId: p.varietyId,
        shade: p.shade,
        slotIndex: i,
        secretMessage: '',
      });
    }

    const wraps = q.includes('korean')
      ? [
          { layerIndex: 0 as const, materialId: 'korean-matte', colorHex: '#F3D2DC' },
          { layerIndex: 1 as const, materialId: 'translucent-organza', colorHex: '#F3EDE2' },
        ]
      : base.wraps;

    return {
      config: {
        ...base,
        flowers,
        wraps,
        addons: [
          { addonId: 'eucalyptus', quantity: 3 },
          { addonId: 'babys-breath', quantity: 2 },
        ],
        studio: q.includes('midnight') || q.includes('night') ? 'midnight_floral' : q.includes('lavender') ? 'lavender_dream' : 'soft_ivory',
      },
      provider: 'deterministic-fallback',
      summary: `Arranged ${flowers.length} blooms with ${q.includes('korean') ? 'Korean matte' : 'layered'} wrapping based on your description.`,
    };
  }
}

export const defaultBouquetAiService: BouquetAiService = new DeterministicFloristFallback();
