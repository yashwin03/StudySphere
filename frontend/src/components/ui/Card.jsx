import React from 'react';
import LiquidGlass from '../glass/LiquidGlass';

/**
 * Liquid-glass card: the background refracts through its rim (Chromium) or
 * shows as frosted glass (other browsers).
 *
 * Props:
 *  - children: content inside the card
 *  - className: additional classes
 *  - elevation: 'sm' | 'md' | 'lg' (default: md); higher is a little more opaque
 *  - radius: corner radius in px (default: 18)
 *  - onClick: makes the card interactive (hover lift)
 */
const TINTS = {
  sm: 'rgba(255, 255, 255, 0.34)',
  md: 'rgba(255, 255, 255, 0.42)',
  lg: 'rgba(255, 255, 255, 0.5)',
};

export default function Card({ children, className = '', elevation = 'md', radius = 18, onClick }) {
  const interactiveClasses = onClick
    ? 'hover:-translate-y-[3px] active:translate-y-0 cursor-pointer'
    : '';

  return (
    <LiquidGlass
      radius={radius}
      tint={TINTS[elevation] || TINTS.md}
      onClick={onClick}
      className={`p-5 transition-transform duration-[var(--transition-fast)] ${interactiveClasses} ${className}`}
    >
      {children}
    </LiquidGlass>
  );
}
