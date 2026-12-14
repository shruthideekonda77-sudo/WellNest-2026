import type { BackgroundTexture, CanvasObject } from '@/types/wellnest';

export interface StudioAssetItem {
  id: string;
  label: string;
  svgDataUri: string;
}

function svgToUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export const STUDIO_BACKGROUNDS = [
  { name: 'Warm Cream', color: '#FDFBF7' },
  { name: 'Soft Lavender', color: '#F3EEFA' },
  { name: 'Sage Mist', color: '#ECF3ED' },
  { name: 'Blush Whisper', color: '#FDF1F4' },
  { name: 'Vintage Parchment', color: '#F3ECE0' },
  { name: 'Midnight Plum', color: '#241F2E' },
];

export const STUDIO_TEXTURES: Array<{ id: BackgroundTexture; label: string }> = [
  { id: 'none', label: 'Smooth' },
  { id: 'paper-grain', label: 'Paper Grain' },
  { id: 'dotted', label: 'Dotted Grid' },
  { id: 'lined', label: 'Ruled Lines' },
  { id: 'grid', label: 'Graph Grid' },
];

export const STICKER_ASSETS: StudioAssetItem[] = [
  {
    id: 'botanical-leaf',
    label: 'Botanical Leaf',
    svgDataUri: svgToUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <path d="M22 98 C28 50, 56 20, 100 18 C96 64, 68 92, 22 98 Z" fill="#A7C3AE" stroke="#496D53" stroke-width="4" stroke-linejoin="round"/>
        <path d="M22 98 L88 30 M46 74 L46 48 M64 56 L84 56" stroke="#496D53" stroke-width="3.5" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'star-sparkle',
    label: 'Lavender Sparkle',
    svgDataUri: svgToUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <path d="M60 10 L72 46 L108 60 L72 74 L60 110 L48 74 L12 60 L48 46 Z" fill="#DED4F1" stroke="#7454B0" stroke-width="4" stroke-linejoin="round"/>
      </svg>
    `),
  },
  {
    id: 'heart-stamp',
    label: 'Blush Stamp',
    svgDataUri: svgToUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <rect x="12" y="12" width="96" height="96" rx="16" fill="#FAF6EE" stroke="#C56787" stroke-width="4" stroke-dasharray="8 6"/>
        <path d="M60 88 C32 70 26 48 38 36 C48 26 58 34 60 40 C62 34 72 26 82 36 C94 48 88 70 60 88 Z" fill="#ECB3C6" stroke="#C56787" stroke-width="3"/>
      </svg>
    `),
  },
  {
    id: 'sun-doodle',
    label: 'Morning Sun',
    svgDataUri: svgToUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="26" fill="#FDE68A" stroke="#D97706" stroke-width="4"/>
        <path d="M60 12 V24 M60 96 V108 M12 60 H24 M96 60 H108 M26 26 L34 34 M86 86 L94 94 M94 26 L86 34 M34 86 L26 94" stroke="#D97706" stroke-width="4" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'coffee-cup',
    label: 'Warm Latte',
    svgDataUri: svgToUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <path d="M28 46 H84 V78 C84 94 70 102 56 102 C42 102 28 94 28 78 Z" fill="#FAF6EE" stroke="#6B5B53" stroke-width="4"/>
        <path d="M84 52 C98 52 102 68 84 74" fill="none" stroke="#6B5B53" stroke-width="4" stroke-linecap="round"/>
        <path d="M44 26 Q40 18 46 12 M60 26 Q56 18 62 12" fill="none" stroke="#8C6EC7" stroke-width="3.5" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'moon-crescent',
    label: 'Crescent Moon',
    svgDataUri: svgToUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <path d="M76 20 C48 22 30 46 34 74 C38 96 62 108 86 98 C64 96 52 78 54 56 C56 38 66 26 76 20 Z" fill="#C5B4E6" stroke="#5D4191" stroke-width="4" stroke-linejoin="round"/>
      </svg>
    `),
  },
  {
    id: 'ribbon-bow',
    label: 'Ribbon Bow',
    svgDataUri: svgToUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <path d="M56 58 C34 32 14 40 18 60 C22 76 42 74 56 62 M64 58 C86 32 106 40 102 60 C98 76 78 74 64 62" fill="#F6D4DF" stroke="#C56787" stroke-width="4" stroke-linejoin="round"/>
        <circle cx="60" cy="60" r="8" fill="#ECB3C6" stroke="#C56787" stroke-width="3.5"/>
        <path d="M54 66 L40 96 M66 66 L80 96" stroke="#C56787" stroke-width="4" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'cherry-blossom',
    label: 'Blossom Flower',
    svgDataUri: svgToUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <circle cx="60" cy="30" r="16" fill="#FBEAEF" stroke="#C56787" stroke-width="3"/>
        <circle cx="88" cy="52" r="16" fill="#FBEAEF" stroke="#C56787" stroke-width="3"/>
        <circle cx="77" cy="84" r="16" fill="#FBEAEF" stroke="#C56787" stroke-width="3"/>
        <circle cx="43" cy="84" r="16" fill="#FBEAEF" stroke="#C56787" stroke-width="3"/>
        <circle cx="32" cy="52" r="16" fill="#FBEAEF" stroke="#C56787" stroke-width="3"/>
        <circle cx="60" cy="60" r="12" fill="#FDE68A" stroke="#D97706" stroke-width="3"/>
      </svg>
    `),
  },
];

export const CHARACTER_ASSETS: StudioAssetItem[] = [
  {
    id: 'sleepy-cat',
    label: 'Cozy Cat',
    svgDataUri: svgToUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <path d="M26 42 L34 18 L52 34 H68 L86 18 L94 42 C100 56 98 92 60 94 C22 92 20 56 26 42 Z" fill="#EFEAF8" stroke="#5D4191" stroke-width="4" stroke-linejoin="round"/>
        <path d="M40 58 Q46 52 52 58 M68 58 Q74 52 80 58" fill="none" stroke="#5D4191" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="60" cy="68" r="3.5" fill="#C56787"/>
        <path d="M54 74 Q60 80 66 74" fill="none" stroke="#5D4191" stroke-width="3" stroke-linecap="round"/>
      </svg>
    `),
  },
  {
    id: 'cozy-bear',
    label: 'Journal Bear',
    svgDataUri: svgToUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <circle cx="32" cy="34" r="14" fill="#E8DDD0" stroke="#6B5B53" stroke-width="4"/>
        <circle cx="88" cy="34" r="14" fill="#E8DDD0" stroke="#6B5B53" stroke-width="4"/>
        <circle cx="60" cy="64" r="36" fill="#FAF6EE" stroke="#6B5B53" stroke-width="4"/>
        <circle cx="46" cy="58" r="3.5" fill="#2D2A32"/>
        <circle cx="74" cy="58" r="3.5" fill="#2D2A32"/>
        <ellipse cx="60" cy="72" rx="13" ry="10" fill="#E8DDD0"/>
        <circle cx="60" cy="68" r="3.5" fill="#6B5B53"/>
      </svg>
    `),
  },
  {
    id: 'studio-owl',
    label: 'Study Owl',
    svgDataUri: svgToUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <ellipse cx="60" cy="66" rx="34" ry="38" fill="#CBDCCF" stroke="#496D53" stroke-width="4"/>
        <circle cx="46" cy="54" r="12" fill="#FFFFFF" stroke="#496D53" stroke-width="3.5"/>
        <circle cx="74" cy="54" r="12" fill="#FFFFFF" stroke="#496D53" stroke-width="3.5"/>
        <circle cx="46" cy="54" r="4" fill="#2D2A32"/>
        <circle cx="74" cy="54" r="4" fill="#2D2A32"/>
        <polygon points="60,62 54,72 66,72" fill="#D97706"/>
      </svg>
    `),
  },
  {
    id: 'smiling-cloud',
    label: 'Daydream Cloud',
    svgDataUri: svgToUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
        <path d="M28 84 H92 C104 84 110 74 106 64 C104 54 92 50 86 52 C82 34 62 28 48 38 C40 42 36 50 36 56 C24 56 16 66 20 76 C22 80 25 84 28 84 Z" fill="#FFFFFF" stroke="#8C6EC7" stroke-width="4"/>
        <circle cx="48" cy="66" r="3" fill="#5D4191"/>
        <circle cx="72" cy="66" r="3" fill="#5D4191"/>
        <path d="M54 72 Q60 77 66 72" fill="none" stroke="#C56787" stroke-width="3" stroke-linecap="round"/>
      </svg>
    `),
  },
];

export interface StarterSpreadPreset {
  id: string;
  name: string;
  description: string;
  background_color: string;
  background_texture: BackgroundTexture;
  objects: Array<Omit<CanvasObject, 'id' | 'user_id' | 'page_id' | 'created_at' | 'updated_at'>>;
}

export const STARTER_SPREAD_PRESETS: StarterSpreadPreset[] = [
  {
    id: 'botanical-memories',
    name: 'Botanical Memory Spread',
    description: 'Warm cream spread with polaroid frames, washi accents, and serif titles.',
    background_color: '#FDFBF7',
    background_texture: 'dotted',
    objects: [
      {
        object_type: 'washi',
        name: 'Top Washi Tape',
        x: 240,
        y: 36,
        width: 180,
        height: 28,
        rotation: -3,
        opacity: 0.85,
        z_index: 0,
        locked: false,
        visible: true,
        props: { fill: '#CBDCCF', washiPattern: 'stripe' },
      },
      {
        object_type: 'heading',
        name: 'Spread Title',
        x: 90,
        y: 86,
        width: 520,
        height: 60,
        rotation: 0,
        opacity: 1,
        z_index: 1,
        locked: false,
        visible: true,
        props: {
          text: 'Quiet Weekend Notes',
          fontSize: 38,
          fontFamily: 'Fraunces',
          fill: '#2D2A32',
        },
      },
      {
        object_type: 'frame',
        name: 'Polaroid Frame',
        x: 95,
        y: 180,
        width: 280,
        height: 330,
        rotation: -2,
        opacity: 1,
        z_index: 2,
        locked: false,
        visible: true,
        props: { frameStyle: 'polaroid', fill: '#FFFFFF', stroke: '#E8DDD0', caption: 'Afternoon light' },
      },
      {
        object_type: 'text',
        name: 'Story Note',
        x: 410,
        y: 210,
        width: 280,
        height: 240,
        rotation: 0,
        opacity: 1,
        z_index: 3,
        locked: false,
        visible: true,
        props: {
          text: 'Double-click or edit in the right panel to write your story, memory, or reflection here.',
          fontSize: 18,
          fontFamily: 'Plus Jakarta Sans',
          fill: '#4A4453',
        },
      },
      {
        object_type: 'sticker',
        name: 'Botanical Leaf',
        x: 590,
        y: 80,
        width: 96,
        height: 96,
        rotation: 12,
        opacity: 0.95,
        z_index: 4,
        locked: false,
        visible: true,
        props: { stickerId: 'botanical-leaf' },
      },
    ],
  },
  {
    id: 'lavender-editorial',
    name: 'Lavender Editorial Collage',
    description: 'Layered lavender shapes, arched memory frame, and crisp typography.',
    background_color: '#F3EEFA',
    background_texture: 'paper-grain',
    objects: [
      {
        object_type: 'shape',
        name: 'Accent Card',
        x: 64,
        y: 72,
        width: 670,
        height: 220,
        rotation: 0,
        opacity: 0.9,
        z_index: 0,
        locked: false,
        visible: true,
        props: { shapeKind: 'rect', fill: '#FFFFFF', stroke: '#DED4F1', cornerRadius: 24 },
      },
      {
        object_type: 'heading',
        name: 'Editorial Heading',
        x: 96,
        y: 112,
        width: 500,
        height: 64,
        rotation: 0,
        opacity: 1,
        z_index: 1,
        locked: false,
        visible: true,
        props: {
          text: 'Chapter & Milestones',
          fontSize: 36,
          fontFamily: 'Fraunces',
          fill: '#5D4191',
        },
      },
      {
        object_type: 'frame',
        name: 'Arch Frame',
        x: 420,
        y: 340,
        width: 280,
        height: 360,
        rotation: 2,
        opacity: 1,
        z_index: 2,
        locked: false,
        visible: true,
        props: { frameStyle: 'arch', fill: '#FAF6EE', stroke: '#C5B4E6', caption: 'Keepsake' },
      },
      {
        object_type: 'sticker',
        name: 'Lavender Sparkle',
        x: 610,
        y: 100,
        width: 78,
        height: 78,
        rotation: -8,
        opacity: 1,
        z_index: 3,
        locked: false,
        visible: true,
        props: { stickerId: 'star-sparkle' },
      },
    ],
  },
  {
    id: 'blush-scrapbook',
    name: 'Blush Scrapbook Journal',
    description: 'Warm blush and cream scrapbook layout with stamp stickers and ribbon accents.',
    background_color: '#FDF1F4',
    background_texture: 'lined',
    objects: [
      {
        object_type: 'heading',
        name: 'Scrapbook Header',
        x: 80,
        y: 70,
        width: 560,
        height: 54,
        rotation: 0,
        opacity: 1,
        z_index: 0,
        locked: false,
        visible: true,
        props: {
          text: 'Little Moments Worth Keeping',
          fontSize: 34,
          fontFamily: 'Fraunces',
          fill: '#8E3D58',
        },
      },
      {
        object_type: 'sticker',
        name: 'Ribbon Bow',
        x: 610,
        y: 54,
        width: 90,
        height: 90,
        rotation: 10,
        opacity: 1,
        z_index: 1,
        locked: false,
        visible: true,
        props: { stickerId: 'ribbon-bow' },
      },
      {
        object_type: 'frame',
        name: 'Classic Photo',
        x: 90,
        y: 170,
        width: 300,
        height: 260,
        rotation: -3,
        opacity: 1,
        z_index: 2,
        locked: false,
        visible: true,
        props: { frameStyle: 'classic', fill: '#FFFFFF', stroke: '#ECB3C6', caption: 'Memory' },
      },
    ],
  },
];

export function findAssetUri(kind: 'sticker' | 'character', id?: string): string | null {
  const list = kind === 'sticker' ? STICKER_ASSETS : CHARACTER_ASSETS;
  return list.find((item) => item.id === id)?.svgDataUri ?? list[0]?.svgDataUri ?? null;
}
