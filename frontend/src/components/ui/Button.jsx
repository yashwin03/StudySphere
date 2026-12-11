import React from 'react';

/**
 * Premium Button component with subtle 3D lift and tactile feedback.
 *
 * Props:
 *  - children: button label or content
 *  - onClick: click handler
 *  - variant: 'primary' | 'secondary' | 'danger' (default: primary)
 *  - disabled: boolean
 *  - className: additional utility classes
 */
export default function Button({ children, onClick, variant = 'primary', disabled = false, className = '', type = 'button', title, 'aria-label': ariaLabel, id }) {
  const baseClasses = "inline-flex items-center justify-center font-bold transition-all duration-[var(--transition-fast)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent rounded-full px-5 py-2.5 text-sm";
  const variantClasses = {
    primary: "bg-[var(--color-primary)] text-white hover:bg-black active:translate-y-[1px] shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-elevated)] border border-[var(--color-primary)]",
    secondary: "bg-[var(--color-card)] backdrop-blur-md text-[var(--text-primary)] hover:bg-[var(--color-surface-hover)] border border-white/60 active:translate-y-[1px] shadow-[var(--shadow-soft)]",
    danger: "bg-[var(--color-danger)] text-white hover:opacity-95 active:translate-y-[1px] shadow-[var(--shadow-soft)] border border-[var(--color-danger)]",
  };
  const disabledClasses = "opacity-50 cursor-not-allowed pointer-events-none";

  return (
    <button
      type={type}
      id={id}
      title={title}
      aria-label={ariaLabel || title}
      onClick={onClick}
      disabled={disabled}
      className={`${baseClasses} ${variantClasses[variant]} ${disabled ? disabledClasses : ''} ${className}`}
    >
      {children}
    </button>
  );
}
