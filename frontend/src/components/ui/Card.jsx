import React from 'react';

/**
 * Premium Card component with subtle elevation and hover lift.
 *
 * Props:
 *  - children: content inside the card
 *  - className: additional classes
 *  - elevation: 'sm' | 'md' | 'lg' (default: md)
 */
export default function Card({ children, className = '', elevation = 'md', onClick }) {
  const shadowMap = {
    sm: 'shadow-[var(--shadow-soft)]',
    md: 'shadow-[var(--shadow-elevated)]',
    lg: 'shadow-[var(--shadow-3d)]',
  };
  
  const base = `bg-[var(--color-card)] border border-[var(--border-color)] rounded-[var(--radius-lg)] p-5 transition-all duration-[var(--transition-fast)] ${shadowMap[elevation]}`;
  
  // If onClick is provided, add interactive classes
  const interactiveClasses = onClick 
    ? 'hover:-translate-y-[3px] hover:shadow-[var(--shadow-3d)] hover:border-[var(--color-accent)]/30 active:translate-y-[0px] cursor-pointer'
    : '';

  return (
    <div 
      onClick={onClick}
      className={`${base} ${interactiveClasses} ${className}`}
    >
      {children}
    </div>
  );
}
