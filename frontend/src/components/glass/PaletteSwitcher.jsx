import React, { useState } from 'react';
import LiquidGlass from './LiquidGlass';
import { PALETTES, applyPalette, getStoredPalette } from './palette';

/** Row of swatches that recolours the glass background on every page. */
/** `bare` drops the glass pill, for use inside another glass surface. */
export default function PaletteSwitcher({ className = '', size = 'md', bare = false }) {
  const [palette, setPalette] = useState(getStoredPalette);
  const dot = size === 'sm' ? 'size-5' : 'size-7';

  const choose = (id) => {
    setPalette(id);
    applyPalette(id);
  };

  const Wrapper = bare ? 'div' : LiquidGlass;
  const wrapperProps = bare
    ? { className: `inline-flex items-center gap-2 rounded-full bg-white/45 p-2 ${className}` }
    : { radius: 999, className: `inline-flex items-center gap-2 p-2 ${className}` };

  return (
    <Wrapper role="radiogroup" aria-label="Background colours" {...wrapperProps}>
      {PALETTES.map((p) => (
        <button
          key={p.id}
          type="button"
          role="radio"
          aria-checked={palette === p.id}
          aria-label={p.label}
          title={p.label}
          onClick={() => choose(p.id)}
          className={`${dot} rounded-full transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink)] ${
            palette === p.id ? 'ring-2 ring-white ring-offset-1 ring-offset-transparent scale-110' : ''
          }`}
          style={{ background: p.swatch }}
        />
      ))}
    </Wrapper>
  );
}
