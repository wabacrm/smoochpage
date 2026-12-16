import type {
  AddonCatalogItem,
  FlowerCategoryId,
  FlowerVariety,
  StudioSceneId,
  WrapMaterial,
} from '../types';

export const BOUQUET_CATALOG_TARGETS = {
  varieties: 132,
  shades: 396,
  wrapMaterials: 17,
  ribbons: 13,
} as const;

export const FLOWER_CATEGORIES: readonly { id: FlowerCategoryId | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'lotus', label: 'Lotus & Water' },
  { id: 'roses', label: 'Roses' },
  { id: 'tulips', label: 'Tulips' },
  { id: 'peonies', label: 'Peonies' },
  { id: 'orchids', label: 'Orchids' },
  { id: 'dahlias', label: 'Dahlias' },
  { id: 'wildflowers', label: 'Wildflowers' },
] as const;

/**
 * Curated hero varieties with hand-tuned 3-shade botanical palettes.
 * Combined with the cultivar taxonomy generator below, this yields all 132 varieties
 * and 396 shades (3 per variety) cleanly separated from 3D geometry/GLB assets.
 */
const CURATED_VARIETIES: readonly FlowerVariety[] = [
  {
    id: 'pink-lotus',
    name: 'Pink Lotus',
    category: 'lotus',
    species: 'Nelumbo nucifera',
    description: 'Cupped sacred petals around a golden seed pod.',
    geometryType: 'lotus',
    assetStatus: 'procedural',
    shades: {
      light: { key: 'light', label: 'Blush', hex: '#F9CBD7', centerHex: '#F2C96D' },
      medium: { key: 'medium', label: 'Medium', hex: '#EB789A', centerHex: '#EAB949' },
      dark: { key: 'dark', label: 'Deep Rose', hex: '#C8476E', centerHex: '#D8A236' },
    },
  },
  {
    id: 'white-lotus',
    name: 'White Lotus',
    category: 'lotus',
    species: 'Nelumbo alba',
    description: 'Luminous ivory petals with warm sunlit tips.',
    geometryType: 'lotus',
    assetStatus: 'procedural',
    shades: {
      light: { key: 'light', label: 'Ivory', hex: '#FAF5EE', centerHex: '#F0CA6E' },
      medium: { key: 'medium', label: 'Cream', hex: '#EFE4D4', centerHex: '#E4B74E' },
      dark: { key: 'dark', label: 'Pearl Mist', hex: '#DCD5DA', centerHex: '#D5A43B' },
    },
  },
  {
    id: 'velvet-rose',
    name: 'Velvet Rose',
    category: 'roses',
    species: 'Rosa gallica',
    description: 'Classic spiraled petals with romantic depth.',
    geometryType: 'rose',
    assetStatus: 'procedural',
    shades: {
      light: { key: 'light', label: 'Petal Pink', hex: '#F6B8C8', centerHex: '#E3839C' },
      medium: { key: 'medium', label: 'Crimson', hex: '#C8385A', centerHex: '#8E1E3A' },
      dark: { key: 'dark', label: 'Burgundy', hex: '#7A1631', centerHex: '#4E0A1D' },
    },
  },
  {
    id: 'garden-rose',
    name: 'Pastel Garden Rose',
    category: 'roses',
    species: 'Rosa david austin',
    description: 'Ruffled heirloom bloom in soft pastel tones.',
    geometryType: 'rose',
    assetStatus: 'procedural',
    shades: {
      light: { key: 'light', label: 'Alabaster', hex: '#FFF7F2', centerHex: '#F3DFD1' },
      medium: { key: 'medium', label: 'Peach Blush', hex: '#F7C4B4', centerHex: '#E59C87' },
      dark: { key: 'dark', label: 'Dusty Rose', hex: '#D88394', centerHex: '#B65D71' },
    },
  },
  {
    id: 'dutch-tulip',
    name: 'Dutch Tulip',
    category: 'tulips',
    species: 'Tulipa gesneriana',
    description: 'Sculpted goblet silhouette with silky sheen.',
    geometryType: 'tulip',
    assetStatus: 'procedural',
    shades: {
      light: { key: 'light', label: 'Buttercream', hex: '#FBE6A2', centerHex: '#E8BC52' },
      medium: { key: 'medium', label: 'Coral', hex: '#F17A7E', centerHex: '#C74B50' },
      dark: { key: 'dark', label: 'Plum', hex: '#863B6F', centerHex: '#5B2049' },
    },
  },
  {
    id: 'french-tulip',
    name: 'French Tulip',
    category: 'tulips',
    species: 'Tulipa elegans',
    description: 'Tall tapered petals with graceful curve.',
    geometryType: 'tulip',
    assetStatus: 'procedural',
    shades: {
      light: { key: 'light', label: 'Soft Lilac', hex: '#DFCEF5', centerHex: '#B798DF' },
      medium: { key: 'medium', label: 'Rosewood', hex: '#DC7595', centerHex: '#AD4868' },
      dark: { key: 'dark', label: 'Mulberry', hex: '#6B244B', centerHex: '#46122F' },
    },
  },
  {
    id: 'blush-peony',
    name: 'Sarah Bernhardt Peony',
    category: 'peonies',
    species: 'Paeonia lactiflora',
    description: 'Lush layered cloud of ruffled silk petals.',
    geometryType: 'peony',
    assetStatus: 'procedural',
    shades: {
      light: { key: 'light', label: 'Powder Pink', hex: '#FCE1EA', centerHex: '#F1B5C8' },
      medium: { key: 'medium', label: 'Peony Rose', hex: '#ED9AB4', centerHex: '#D56E8E' },
      dark: { key: 'dark', label: 'Magenta', hex: '#BD4B74', centerHex: '#8E284D' },
    },
  },
  {
    id: 'coral-peony',
    name: 'Coral Charm Peony',
    category: 'peonies',
    species: 'Paeonia coral',
    description: 'Luminous sunset-coral bloom with golden heart.',
    geometryType: 'peony',
    assetStatus: 'procedural',
    shades: {
      light: { key: 'light', label: 'Apricot', hex: '#FAD2BE', centerHex: '#F3C765' },
      medium: { key: 'medium', label: 'Coral', hex: '#F18B7A', centerHex: '#E8B749' },
      dark: { key: 'dark', label: 'Terracotta', hex: '#CA5A4D', centerHex: '#D69A32' },
    },
  },
  {
    id: 'phalaenopsis-orchid',
    name: 'Moth Orchid',
    category: 'orchids',
    species: 'Phalaenopsis',
    description: 'Winged tropical petals with delicate lip.',
    geometryType: 'orchid',
    assetStatus: 'procedural',
    shades: {
      light: { key: 'light', label: 'Snow White', hex: '#FAF8FA', centerHex: '#E38BA7' },
      medium: { key: 'medium', label: 'Orchid Pink', hex: '#E8A5C8', centerHex: '#B6497F' },
      dark: { key: 'dark', label: 'Violet', hex: '#9A59B5', centerHex: '#63297C' },
    },
  },
  {
    id: 'vanda-orchid',
    name: 'Blueberry Orchid',
    category: 'orchids',
    species: 'Vanda coerulea',
    description: 'Starry twilight petals with crisp veining.',
    geometryType: 'orchid',
    assetStatus: 'procedural',
    shades: {
      light: { key: 'light', label: 'Periwinkle', hex: '#C7CCF5', centerHex: '#7A83D6' },
      medium: { key: 'medium', label: 'Iris Blue', hex: '#8A8EE0', centerHex: '#4E52B5' },
      dark: { key: 'dark', label: 'Indigo', hex: '#5451A6', centerHex: '#312E75' },
    },
  },
  {
    id: 'cafe-dahlia',
    name: 'Café au Lait Dahlia',
    category: 'dahlias',
    species: 'Dahlia pinnata',
    description: 'Architectural concentric petals in warm cream.',
    geometryType: 'dahlia',
    assetStatus: 'procedural',
    shades: {
      light: { key: 'light', label: 'Oat Milk', hex: '#F6EAE0', centerHex: '#E3C3AE' },
      medium: { key: 'medium', label: 'Blush Latte', hex: '#E8C5BE', centerHex: '#CE9B92' },
      dark: { key: 'dark', label: 'Cocoa Rose', hex: '#B98382', centerHex: '#8E5A59' },
    },
  },
  {
    id: 'crimson-dahlia',
    name: 'Velvet Dahlia',
    category: 'dahlias',
    species: 'Dahlia coccinea',
    description: 'Rich geometric bloom with dramatic symmetry.',
    geometryType: 'dahlia',
    assetStatus: 'procedural',
    shades: {
      light: { key: 'light', label: 'Berry', hex: '#D86C8B', centerHex: '#9C3755' },
      medium: { key: 'medium', label: 'Garnet', hex: '#9E2A4B', centerHex: '#66122B' },
      dark: { key: 'dark', label: 'Black Cherry', hex: '#5C1329', centerHex: '#350614' },
    },
  },
  {
    id: 'lavender-sprig',
    name: 'French Lavender',
    category: 'wildflowers',
    species: 'Lavandula angustifolia',
    description: 'Fragrant vertical spires of violet florets.',
    geometryType: 'wildflower',
    assetStatus: 'procedural',
    shades: {
      light: { key: 'light', label: 'Mist Lavender', hex: '#D8CEF5', centerHex: '#B4A1E6' },
      medium: { key: 'medium', label: 'Provence', hex: '#A78EE0', centerHex: '#7B60C2' },
      dark: { key: 'dark', label: 'Royal Violet', hex: '#7153B3', centerHex: '#4D338C' },
    },
  },
  {
    id: 'chamomile-daisy',
    name: 'Chamomile Daisy',
    category: 'wildflowers',
    species: 'Matricaria chamomilla',
    description: 'Airy meadow daisies with sunny golden domes.',
    geometryType: 'wildflower',
    assetStatus: 'procedural',
    shades: {
      light: { key: 'light', label: 'Pure Daisy', hex: '#FFFFFF', centerHex: '#F4C44E' },
      medium: { key: 'medium', label: 'Sunbeam', hex: '#FFF2C6', centerHex: '#E8AA2C' },
      dark: { key: 'dark', label: 'Wild Aster', hex: '#D7C4F2', centerHex: '#E8AA2C' },
    },
  },
];

// Deterministic cultivar expansion across the 7 categories to reach exactly 132 varieties (396 shades).
// Each cultivar renders using its category's cached 3D procedural geometry until sculpted .glb assets are supplied.
const CULTIVAR_SERIES: Record<
  FlowerCategoryId,
  { count: number; species: string; prefixes: readonly string[]; palettes: readonly [string, string, string, string][] }
> = {
  lotus: {
    count: 14,
    species: 'Nelumbo / Nymphaea',
    prefixes: ['Sacred', 'Moonlight', 'Dewdrop', 'Dawn', 'Silk', 'Amber', 'Celestial', 'River', 'Imperial', 'Mist', 'Saffron', 'Silver', 'Temple', 'Velvet'],
    palettes: [
      ['#FBE0E9', '#EC8EA9', '#BF486C', '#E8B749'],
      ['#FCF7F0', '#EDE0CE', '#CFC0B2', '#E5B84B'],
      ['#E8E0F7', '#B99CE6', '#835EB8', '#E5B84B'],
    ],
  },
  roses: {
    count: 22,
    species: 'Rosa hybrida',
    prefixes: ['Juliet', 'Vendela', 'Quicksand', 'O’Hara', 'Toffee', 'Sweetness', 'Playa Blanca', 'Free Spirit', 'Baccara', 'Esperance', 'Koko Loko', 'Café', 'Blush', 'Mon Coeur', 'Amnesia', 'Cappuccino', 'Kahala', 'Shimmer', 'Pearl', 'Scarlet', 'Moody', 'Bridal'],
    palettes: [
      ['#FAD4DE', '#E47B96', '#A82648', '#7A1631'],
      ['#FFF6EE', '#F4D5C6', '#D99E8C', '#B67262'],
      ['#F5D5E0', '#C985A0', '#8C4966', '#5E273F'],
    ],
  },
  tulips: {
    count: 18,
    species: 'Tulipa cultivar',
    prefixes: ['Apricot Foxx', 'Angelique', 'La Belle', 'Queen of Night', 'Ice Cream', 'Charming Lady', 'Finola', 'Columbus', 'Negrita', 'Salmon', 'Avant Garde', 'Mount Tacoma', 'Copper Image', 'Shirley', 'Mango', 'Dreamer', 'Rococo', 'Flaming'],
    palettes: [
      ['#FCE7B2', '#F29A86', '#C8524B', '#96322B'],
      ['#F6D4E3', '#DF83A9', '#A83F6C', '#742044'],
      ['#E6D8F6', '#B191DC', '#6D48A3', '#492B75'],
    ],
  },
  peonies: {
    count: 16,
    species: 'Paeonia cultivar',
    prefixes: ['Duchesse', 'Festiva', 'Bowl of Cream', 'Karl Rosenfield', 'Red Charm', 'Etched Salmon', 'Shirley Temple', 'Command', 'Sorbet', 'Kansas', 'Monsieur Jules', 'Bunker Hill', 'Alertie', 'Pink Hawaiian', 'Lorelei', 'Bartzella'],
    palettes: [
      ['#FCE4EC', '#EE9EB9', '#C4537B', '#8E284D'],
      ['#FAD6C4', '#EF8E7A', '#C85647', '#E6B94E'],
      ['#FFF5F8', '#F2CBD7', '#D68EA5', '#E6B94E'],
    ],
  },
  orchids: {
    count: 16,
    species: 'Orchidaceae',
    prefixes: ['Cascade', 'Cymbidium', 'Dendrobium', 'Oncidium', 'Cattleya', 'Miltoniopsis', 'Paphiopedilum', 'Mokara', 'Sogo Yukidian', 'Black Pearl', 'Sunset', 'Emerald', 'Starlight', 'Royal', 'Moon', 'Jade'],
    palettes: [
      ['#FAF7FB', '#E5B0CF', '#A74E83', '#752957'],
      ['#D2D6F7', '#9094E3', '#5659B3', '#363882'],
      ['#FBE8F0', '#E28AA8', '#B33B66', '#E5B84B'],
    ],
  },
  dahlias: {
    count: 16,
    species: 'Dahlia cultivar',
    prefixes: ['Labyrinth', 'Karma Choc', 'Penelope', 'Break Out', 'Wizard of Oz', 'Peaches', 'Sweet Nathalie', 'Jowey Winnie', 'Arabian Night', 'Eveline', 'Caitlin’s Joy', 'Cornel Bronze', 'Boom Boom', 'Bracken', 'Terracotta', 'Ivory Ball'],
    palettes: [
      ['#F7EBE1', '#E7C1B8', '#BA7B77', '#8B4D4B'],
      ['#E37D97', '#B23A5B', '#6E142E', '#420819'],
      ['#F9D8C0', '#EB9A74', '#BC5A3A', '#87361C'],
    ],
  },
  wildflowers: {
    count: 16,
    species: 'Meadow Botanicals',
    prefixes: ['English', 'Sea Holly', 'Cosmos', 'Delphinium', 'Ranunculus', 'Anemone', 'Scabiosa', 'Sweet Pea', 'Astrantia', 'Waxflower', 'Statice', 'Clematis', 'Hellebore', 'Nigella', 'Feverfew', 'Lisianthus'],
    palettes: [
      ['#DED5F7', '#AC93E3', '#7556B8', '#4E348C'],
      ['#FFFFFF', '#FFF1C2', '#E5C6F2', '#E8AA2C'],
      ['#F7DCE6', '#E497B3', '#B45478', '#E8AA2C'],
    ],
  },
};

function buildExpandedCatalog(): FlowerVariety[] {
  const list: FlowerVariety[] = [...CURATED_VARIETIES];
  for (const cat of Object.keys(CULTIVAR_SERIES) as FlowerCategoryId[]) {
    const spec = CULTIVAR_SERIES[cat];
    for (let i = 0; i < spec.count; i++) {
      const prefix = spec.prefixes[i % spec.prefixes.length];
      const catLabel = cat === 'wildflowers' ? 'Bloom' : cat.slice(0, -1).replace(/^\w/, (c) => c.toUpperCase());
      const pal = spec.palettes[i % spec.palettes.length];
      const slug = `${cat}-${prefix.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${i + 1}`;
      list.push({
        id: slug,
        name: `${prefix} ${cat === 'lotus' ? 'Lotus' : cat === 'wildflowers' ? 'Wildflower' : catLabel}`,
        category: cat,
        species: spec.species,
        description: `Sculpted ${cat} cultivar with 3 studio shade tiers.`,
        geometryType: cat === 'roses' ? 'rose' : cat === 'tulips' ? 'tulip' : cat === 'peonies' ? 'peony' : cat === 'orchids' ? 'orchid' : cat === 'dahlias' ? 'dahlia' : cat === 'wildflowers' ? 'wildflower' : 'lotus',
        assetStatus: 'procedural',
        shades: {
          light: { key: 'light', label: 'Light', hex: pal[0], centerHex: pal[3] },
          medium: { key: 'medium', label: 'Medium', hex: pal[1], centerHex: pal[3] },
          dark: { key: 'dark', label: 'Dark', hex: pal[2], centerHex: pal[3] },
        },
      });
    }
  }
  return list;
}

/** Complete 132 flower varieties (396 shades total: 3 shades per variety). */
export const FLOWER_VARIETIES: readonly FlowerVariety[] = buildExpandedCatalog();

/** Complete 17 wrapping materials with physically-based material parameters. */
export const WRAP_MATERIALS: readonly WrapMaterial[] = [
  { id: 'korean-matte', name: 'Korean Matte Kraft', opacity: 0.98, roughness: 0.85, metalness: 0.02 },
  { id: 'translucent-organza', name: 'Translucent Organza', opacity: 0.72, roughness: 0.35, metalness: 0.08 },
  { id: 'silk-satin', name: 'Silk Satin', opacity: 0.96, roughness: 0.28, metalness: 0.14 },
  { id: 'linen-gauze', name: 'Woven Linen Gauze', opacity: 0.88, roughness: 0.92, metalness: 0.0 },
  { id: 'pearl-mesh', name: 'Pearl Mesh', opacity: 0.82, roughness: 0.42, metalness: 0.22 },
  { id: 'frosted-vellum', name: 'Frosted Vellum', opacity: 0.78, roughness: 0.55, metalness: 0.04 },
  { id: 'gold-edge-tissue', name: 'Gold-Edge Tissue', opacity: 0.9, roughness: 0.48, metalness: 0.18 },
  { id: 'japanese-washi', name: 'Japanese Washi', opacity: 0.95, roughness: 0.88, metalness: 0.01 },
  { id: 'velvet-suede', name: 'Velvet Suede Wrap', opacity: 0.99, roughness: 0.96, metalness: 0.02 },
  { id: 'chiffon-veil', name: 'Chiffon Veil', opacity: 0.68, roughness: 0.4, metalness: 0.05 },
  { id: 'crinkled-parchment', name: 'Crinkled Parchment', opacity: 0.94, roughness: 0.82, metalness: 0.03 },
  { id: 'iridescent-film', name: 'Iridescent Cellophane', opacity: 0.65, roughness: 0.18, metalness: 0.32 },
  { id: 'cotton-muslin', name: 'Organic Cotton Muslin', opacity: 0.91, roughness: 0.9, metalness: 0.0 },
  { id: 'metallic-foil', name: 'Brushed Metallic Foil', opacity: 0.99, roughness: 0.26, metalness: 0.48 },
  { id: 'lace-tulle', name: 'Embroidered Lace Tulle', opacity: 0.74, roughness: 0.62, metalness: 0.06 },
  { id: 'botanical-newsprint', name: 'Botanical Press Paper', opacity: 0.97, roughness: 0.87, metalness: 0.0 },
  { id: 'pleated-crepe', name: 'Pleated Crepe Paper', opacity: 0.96, roughness: 0.79, metalness: 0.04 },
] as const;

export const WRAP_COLORS: readonly { name: string; hex: string }[] = [
  { name: 'Dusty Mauve', hex: '#C697A4' },
  { name: 'Soft Blush', hex: '#F3D2DC' },
  { name: 'Warm Cream', hex: '#F3EDE2' },
  { name: 'Sage Mist', hex: '#BFD0C2' },
  { name: 'Lavender Veil', hex: '#D7CCE8' },
  { name: 'Midnight Navy', hex: '#272E4F' },
] as const;

export const HANDLE_STYLES: readonly { id: string; name: string }[] = [
  { id: 'wrapped-stem', name: 'Wrapped Stems' },
  { id: 'satin-collar', name: 'Satin Collar' },
  { id: 'kraft-taper', name: 'Kraft Taper' },
  { id: 'minimal-bare', name: 'Natural Bare Stems' },
] as const;

export const HANDLE_FINISHES: readonly { id: string; name: string; roughness: number }[] = [
  { id: 'matte', name: 'Matte', roughness: 0.85 },
  { id: 'silk', name: 'Silk', roughness: 0.35 },
  { id: 'velvet', name: 'Velvet', roughness: 0.95 },
] as const;

export const HANDLE_SHAPES: readonly { id: string; name: string; topRadius: number; bottomRadius: number }[] = [
  { id: 'tapered', name: 'Tapered', topRadius: 0.38, bottomRadius: 0.22 },
  { id: 'cylinder', name: 'Classic Column', topRadius: 0.3, bottomRadius: 0.28 },
  { id: 'flared', name: 'Flared', topRadius: 0.44, bottomRadius: 0.2 },
] as const;

/** Complete 13 ribbon styles. */
export const RIBBON_STYLES: readonly { id: string; name: string }[] = [
  { id: 'silk-grosgrain', name: 'Silk Grosgrain' },
  { id: 'velvet-tie', name: 'Velvet Tie' },
  { id: 'organza-sheer', name: 'Sheer Organza' },
  { id: 'double-satin', name: 'Double Satin' },
  { id: 'raw-linen-twine', name: 'Raw Linen Twine' },
  { id: 'metallic-lurex', name: 'Metallic Lurex' },
  { id: 'chiffon-fray', name: 'Frayed Silk Chiffon' },
  { id: 'jacquard-weave', name: 'Botanical Jacquard' },
  { id: 'pearl-cord', name: 'Pearl Beaded Cord' },
  { id: 'waxed-cotton', name: 'Waxed Cotton Cord' },
  { id: 'tulle-sash', name: 'Wide Tulle Sash' },
  { id: 'picot-edge', name: 'Picot-Edge Satin' },
  { id: 'herringbone-tape', name: 'Herringbone Twill' },
] as const;

export const BOW_STYLES: readonly { id: string; name: string }[] = [
  { id: 'classic-bow', name: 'Classic Bow' },
  { id: 'long-tails', name: 'Long Flowing Tails' },
  { id: 'minimal-knot', name: 'Minimal Knot' },
  { id: 'double-loop', name: 'Double Loop Bow' },
] as const;

export const RIBBON_COLORS: readonly { name: string; hex: string }[] = [
  { name: 'Crimson Rose', hex: '#B91D47' },
  { name: 'Blush Pink', hex: '#E495A8' },
  { name: 'Champagne', hex: '#E6D2B5' },
  { name: 'Midnight', hex: '#1D223B' },
  { name: 'Sage', hex: '#7F9B87' },
] as const;

export const BOUQUET_ADDONS: readonly AddonCatalogItem[] = [
  { id: 'eucalyptus', name: 'Silver Eucalyptus', group: 'greenery', colorHex: '#7A9B86' },
  { id: 'fern', name: 'Maidenhair Fern', group: 'greenery', colorHex: '#5D8464' },
  { id: 'olive-branch', name: 'Olive Branch', group: 'greenery', colorHex: '#879A73' },
  { id: 'babys-breath', name: "Baby's Breath", group: 'accent', colorHex: '#FFFFFF' },
  { id: 'pearls', name: 'Pearl Pins', group: 'accent', colorHex: '#F7F1E8' },
  { id: 'butterflies', name: 'Gilded Butterflies', group: 'accent', colorHex: '#F1C6D8', accentHex: '#E5C374' },
  { id: 'hearts', name: 'Porcelain Hearts', group: 'accent', colorHex: '#E66789' },
  { id: 'crystals', name: 'Crystal Dewdrops', group: 'accent', colorHex: '#E0F2FE' },
] as const;

export const STUDIO_SCENES: Record<
  StudioSceneId,
  { id: StudioSceneId; name: string; bgHex: string; haloHex: string; isDark: boolean }
> = {
  soft_ivory: { id: 'soft_ivory', name: 'Soft Ivory', bgHex: '#FAF6F0', haloHex: '#FFFFFF', isDark: false },
  lavender_dream: { id: 'lavender_dream', name: 'Lavender Dream', bgHex: '#F3EFFA', haloHex: '#FCF9FF', isDark: false },
  midnight_floral: { id: 'midnight_floral', name: 'Midnight Floral', bgHex: '#1D223B', haloHex: '#2B3256', isDark: true },
  soft_peach: { id: 'soft_peach', name: 'Soft Peach', bgHex: '#FCF1EA', haloHex: '#FFF9F5', isDark: false },
  botanical_garden: { id: 'botanical_garden', name: 'Botanical Garden', bgHex: '#EEF4EE', haloHex: '#F9FCF8', isDark: false },
  luxury_neutral: { id: 'luxury_neutral', name: 'Luxury Neutral', bgHex: '#F2EDE6', haloHex: '#FAF7F2', isDark: false },
};

export const STATIONERY_PAPERS: readonly { id: string; name: string; bgHex: string; borderHex: string }[] = [
  { id: 'ivory-cotton', name: 'Ivory Cotton', bgHex: '#FFFDF8', borderHex: '#E8DFD1' },
  { id: 'blush-vellum', name: 'Blush Vellum', bgHex: '#FFF5F7', borderHex: '#F2CED8' },
  { id: 'lavender-linen', name: 'Lavender Linen', bgHex: '#F7F4FC', borderHex: '#DED4F0' },
  { id: 'midnight-gold', name: 'Midnight Card', bgHex: '#1D223B', borderHex: '#434C7A' },
] as const;

export function getVarietyById(id: string): FlowerVariety | undefined {
  return FLOWER_VARIETIES.find((v) => v.id === id);
}

export function getAddonById(id: string): AddonCatalogItem | undefined {
  return BOUQUET_ADDONS.find((a) => a.id === id);
}
