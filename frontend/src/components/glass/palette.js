// Background palettes for the liquid-glass theme. The choice is stored in
// localStorage and applied as html[data-palette], so every page follows it.

export const PALETTES = [
  { id: 'dusk', label: 'Dusk', swatch: 'linear-gradient(135deg,#93a7ff,#ff9fd8)' },
  { id: 'sunset', label: 'Sunset', swatch: 'linear-gradient(135deg,#ff9a7a,#ffcf7a)' },
  { id: 'ocean', label: 'Ocean', swatch: 'linear-gradient(135deg,#6fb7ff,#7be0f0)' },
  { id: 'grape', label: 'Grape', swatch: 'linear-gradient(135deg,#b28cff,#ff8fd0)' },
  { id: 'mint', label: 'Mint', swatch: 'linear-gradient(135deg,#8fe3b5,#7fd6e6)' },
];

const STORAGE_KEY = 'studysphere_palette';
const DEFAULT_PALETTE = 'dusk';

export function getStoredPalette() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return PALETTES.some((p) => p.id === value) ? value : DEFAULT_PALETTE;
  } catch {
    return DEFAULT_PALETTE;
  }
}

export function applyPalette(id) {
  document.documentElement.dataset.palette = id;
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Storage can be unavailable (private mode); the palette still applies.
  }
}
