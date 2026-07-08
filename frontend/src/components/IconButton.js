import React from 'react';

// Compact icon-only button for repeated row actions (Edit/Delete/View...)
// in dense tables, with a native tooltip via title= and a color variant.
export default function IconButton({ icon, label, onClick, variant = 'default', disabled = false, size = 'md' }) {
  return (
    <button
      type="button"
      className={`icon-action-btn icon-action-${variant} icon-action-${size}`}
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      <i className={`fa-solid ${icon}`} />
    </button>
  );
}
