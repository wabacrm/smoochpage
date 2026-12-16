export type FlowerCategoryId =
  | 'lotus'
  | 'roses'
  | 'tulips'
  | 'peonies'
  | 'orchids'
  | 'dahlias'
  | 'wildflowers';

export type ShadeKey = 'light' | 'medium' | 'dark';

export type StudioSceneId =
  | 'soft_ivory'
  | 'lavender_dream'
  | 'midnight_floral'
  | 'soft_peach'
  | 'botanical_garden'
  | 'luxury_neutral';

export type BouquetLifecycleState =
  | 'empty'
  | 'editing'
  | 'saving'
  | 'saved'
  | 'preview'
  | 'checkout'
  | 'payment_pending'
  | 'paid'
  | 'published'
  | 'failed_payment';

export interface FlowerShade {
  key: ShadeKey;
  label: string;
  hex: string;
  centerHex: string;
}

export interface FlowerVariety {
  id: string;
  name: string;
  category: FlowerCategoryId;
  species: string;
  description: string;
  geometryType: 'lotus' | 'rose' | 'tulip' | 'peony' | 'orchid' | 'dahlia' | 'wildflower';
  shades: Record<ShadeKey, FlowerShade>;
  /** Honest asset provenance: 'procedural' uses cached Three.js sculpted geometry; 'glb-pending' awaits sculpted GLB. */
  assetStatus?: 'procedural' | 'glb-pending';
  /** Optional Draco-compressed GLB path when custom sculpted asset is available; falls back to procedural 3D geometry. */
  modelUrl?: string;
}

export interface FlowerInstance {
  /** Persistent unique ID so secret messages stay attached across rearranges and saves. */
  instanceId: string;
  varietyId: string;
  shade: ShadeKey;
  slotIndex: number;
  secretMessage: string;
}

export interface WrapMaterial {
  id: string;
  name: string;
  opacity: number;
  roughness: number;
  metalness: number;
}

export interface WrapLayer {
  layerIndex: 0 | 1 | 2;
  materialId: string;
  colorHex: string;
}

export interface HandleConfig {
  styleId: string;
  finishId: string;
  shapeId: string;
  proportion: number;
  colorHex: string;
}

export interface RibbonConfig {
  styleId: string;
  bowId: string;
  colorHex: string;
}

export interface AddonCatalogItem {
  id: string;
  name: string;
  group: 'greenery' | 'accent';
  colorHex: string;
  accentHex?: string;
}

export interface AddonInstance {
  addonId: string;
  quantity: number;
}

export interface BouquetMessages {
  recipientName: string;
  senderName: string;
  dedication: string;
  stationeryId: string;
}

export interface BouquetConfig {
  id: string | null;
  flowers: FlowerInstance[];
  wraps: WrapLayer[];
  handle: HandleConfig;
  ribbon: RibbonConfig;
  addons: AddonInstance[];
  studio: StudioSceneId;
  messages: BouquetMessages;
  autoArrange: boolean;
  customSlug: string;
  customUrlEnabled: boolean;
  audioUrl?: string | null;
  pinEnabled?: boolean;
  updatedAt: number;
}

export interface BouquetPricingSummary {
  flowerCount: number;
  addonCount: number;
  totalPieces: number;
  piecePriceInr: number;
  customUrlInr: number;
  totalInr: number;
  totalPaise: number;
}
