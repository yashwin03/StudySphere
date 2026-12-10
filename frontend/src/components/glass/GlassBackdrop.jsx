import React from 'react';

const DEFAULT_WORDS = [
  { text: 'notes', cls: 'left-[-2vw] top-[8vh] text-[15vw] rotate-[-4deg]' },
  { text: 'recall', cls: 'right-[-3vw] top-[38vh] text-[13vw] rotate-[3deg]' },
  { text: 'focus', cls: 'left-[28vw] top-[30vh] text-[9vw]' },
  { text: 'exams', cls: 'left-[2vw] top-[62vh] text-[12vw] rotate-[2deg]' },
  { text: 'ideas', cls: 'right-[4vw] top-[78vh] text-[8vw] rotate-[-3deg]' },
];

/**
 * Fixed background for the liquid-glass theme: drifting colour fields, a few
 * crisp shapes for the glass to bend, and giant faint words. Colours follow
 * the palette variables (--c1..--c4) set on <html>.
 *
 * `quiet` dims the words and shapes for content-heavy pages.
 */
export default function GlassBackdrop({ words = DEFAULT_WORDS, quiet = false }) {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none" aria-hidden="true">
      <div className="glass-blob glass-drift-a -left-[10vw] -top-[10vh] size-[55vw] opacity-70 blur-[90px]" style={{ background: 'var(--c1)' }} />
      <div className="glass-blob glass-drift-b -right-[12vw] top-[20vh] size-[50vw] opacity-60 blur-[100px]" style={{ background: 'var(--c2)' }} />
      <div className="glass-blob glass-drift-c bottom-[-20vh] left-[25vw] size-[45vw] opacity-60 blur-[90px]" style={{ background: 'var(--c3)' }} />
      <div className="glass-blob glass-drift-a left-[62vw] top-[62vh] size-[24vw] opacity-60 blur-[70px] [animation-direction:reverse]" style={{ background: 'var(--c4)' }} />
      <div
        className={`absolute right-[9vw] top-[13vh] size-[11vw] rotate-12 rounded-[30%] glass-drift-b ${quiet ? 'opacity-45' : 'opacity-80'}`}
        style={{ background: 'linear-gradient(135deg, var(--c3), var(--c2))' }}
      />
      <div
        className={`absolute left-[12vw] top-[52vh] size-[16vw] rounded-full border-[1.4vw] glass-drift-c ${quiet ? 'opacity-30' : 'opacity-50'}`}
        style={{ borderColor: 'var(--c1)' }}
      />
      {words.map((w) => (
        <span
          key={w.text}
          className={`absolute font-display font-black leading-none tracking-tight text-[var(--ink)] select-none ${quiet ? 'opacity-[0.045]' : 'opacity-[0.07]'} ${w.cls}`}
        >
          {w.text}
        </span>
      ))}
    </div>
  );
}
