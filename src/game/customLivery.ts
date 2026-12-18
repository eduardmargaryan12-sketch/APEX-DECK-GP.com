import {
  CUSTOM_LIVERY_COLS,
  CUSTOM_LIVERY_ROWS,
  CUSTOM_LIVERY_SIZE,
  type CustomLiveryData,
} from './types.ts';

export const PIXEL_PALETTE: string[] = [
  '#10b981', // Emerald
  '#ef4444', // Viper Red
  '#3b82f6', // Cobalt
  '#f59e0b', // Solar Gold
  '#8b5cf6', // Hyper Violet
  '#06b6d4', // Glacier Cyan
  '#f97316', // Blaze Orange
  '#ec4899', // Hot Pink
  '#84cc16', // Volt Lime
  '#ffffff', // Pure White
  '#cbd5e1', // Silver Alloy
  '#475569', // Gunmetal
  '#1e293b', // Carbon Slate
  '#09090b', // Obsidian Black
];

export const CUSTOM_LIVERY_STORAGE_KEY = 'apex_deck_custom_livery_v1';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function createEmptyPixels(): string[] {
  return new Array<string>(CUSTOM_LIVERY_SIZE).fill('');
}

export function createTemplatePixels(
  template: 'stripes' | 'checker' | 'bolt' | 'flames' | 'blank',
  primaryColor = '#10b981',
  accentColor = '#f8fafc'
): CustomLiveryData {
  const pixels = createEmptyPixels();
  const setPx = (col: number, row: number, color: string) => {
    if (col < 0 || col >= CUSTOM_LIVERY_COLS || row < 0 || row >= CUSTOM_LIVERY_ROWS) return;
    pixels[row * CUSTOM_LIVERY_COLS + col] = color;
  };

  if (template === 'blank') {
    return { baseColor: primaryColor, pixels };
  }

  if (template === 'stripes') {
    for (let c = 0; c < CUSTOM_LIVERY_COLS; c++) {
      setPx(c, 3, accentColor);
      setPx(c, 6, accentColor);
      if (c >= 12) {
        setPx(c, 4, '#0f172a');
        setPx(c, 5, '#0f172a');
      }
    }
    return { baseColor: primaryColor, pixels };
  }

  if (template === 'checker') {
    for (let r = 0; r < CUSTOM_LIVERY_ROWS; r++) {
      for (let c = 0; c < 6; c++) {
        if ((r + c) % 2 === 0) {
          setPx(c, r, '#ffffff');
        } else {
          setPx(c, r, '#09090b');
        }
      }
    }
    for (let c = 11; c < CUSTOM_LIVERY_COLS; c++) {
      setPx(c, 4, accentColor);
      setPx(c, 5, accentColor);
    }
    return { baseColor: primaryColor, pixels };
  }

  if (template === 'bolt') {
    const boltColor = '#facc15';
    const trim = '#09090b';
    for (let c = 2; c < 14; c++) {
      const r = c < 7 ? 2 : c < 10 ? 4 : 6;
      setPx(c, r, boltColor);
      setPx(c, r + 1, boltColor);
      setPx(c, Math.max(0, r - 1), trim);
    }
    return { baseColor: '#1e293b', pixels };
  }

  // flames
  for (let r = 0; r < CUSTOM_LIVERY_ROWS; r++) {
    const distFromCenter = Math.abs(r - 4.5);
    const reach = distFromCenter < 1.5 ? 11 : distFromCenter < 3 ? 9 : 7;
    for (let c = 15; c >= 15 - reach; c--) {
      if (c >= 13) {
        setPx(c, r, '#fef08a');
      } else if (c >= 10) {
        setPx(c, r, '#f97316');
      } else {
        setPx(c, r, '#ef4444');
      }
    }
  }
  return { baseColor: '#1e293b', pixels };
}

export function sanitizeCustomLivery(raw: unknown): CustomLiveryData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawBase = typeof obj.baseColor === 'string' ? obj.baseColor.trim() : '';
  const baseColor = HEX_COLOR_RE.test(rawBase) ? rawBase.toLowerCase() : '#10b981';

  if (!Array.isArray(obj.pixels) || obj.pixels.length !== CUSTOM_LIVERY_SIZE) {
    return null;
  }

  const pixels: string[] = new Array(CUSTOM_LIVERY_SIZE);
  for (let i = 0; i < CUSTOM_LIVERY_SIZE; i++) {
    const cell = obj.pixels[i];
    if (typeof cell === 'string' && HEX_COLOR_RE.test(cell.trim())) {
      pixels[i] = cell.trim().toLowerCase();
    } else {
      pixels[i] = '';
    }
  }

  return { baseColor, pixels };
}

export function computeLiverySummaryColors(livery: CustomLiveryData): {
  bodyColor: string;
  trimColor: string;
} {
  const counts = new Map<string, number>();
  for (const px of livery.pixels) {
    if (!px) continue;
    counts.set(px, (counts.get(px) ?? 0) + 1);
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const bodyColor = livery.baseColor || sorted[0]?.[0] || '#10b981';
  const trimColor =
    sorted.find(([c]) => c !== bodyColor)?.[0] ?? sorted[0]?.[0] ?? '#f8fafc';
  return { bodyColor, trimColor };
}

export function loadCustomLivery(): CustomLiveryData {
  try {
    const raw = localStorage.getItem(CUSTOM_LIVERY_STORAGE_KEY);
    if (raw) {
      const parsed = sanitizeCustomLivery(JSON.parse(raw));
      if (parsed) return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return createTemplatePixels('stripes', '#10b981', '#fef08a');
}

export function saveCustomLivery(livery: CustomLiveryData): void {
  try {
    localStorage.setItem(CUSTOM_LIVERY_STORAGE_KEY, JSON.stringify(livery));
  } catch {
    // Ignore storage errors
  }
}
