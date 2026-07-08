import React from 'react';

// Maps a status keyword to an icon + color so badges read at a glance
// without needing to read the word itself. Falls back gracefully for
// any status string not explicitly mapped.
const STATUS_MAP = {
  // Tables
  available: { icon: 'fa-circle', color: '#10B981', label: 'Available' },
  occupied: { icon: 'fa-circle', color: '#EF4444', label: 'Occupied' },
  reserved: { icon: 'fa-circle', color: '#F59E0B', label: 'Reserved' },
  // Orders / bills
  pending: { icon: 'fa-clock', color: '#F59E0B', label: 'Pending' },
  preparing: { icon: 'fa-fire-burner', color: '#F97316', label: 'Preparing' },
  ready: { icon: 'fa-bell', color: '#3B82F6', label: 'Ready' },
  done: { icon: 'fa-circle-check', color: '#10B981', label: 'Done' },
  served: { icon: 'fa-circle-check', color: '#10B981', label: 'Served' },
  paid: { icon: 'fa-circle-check', color: '#10B981', label: 'Paid' },
  unpaid: { icon: 'fa-circle-exclamation', color: '#EF4444', label: 'Unpaid' },
  cancelled: { icon: 'fa-ban', color: '#78716C', label: 'Cancelled' },
  active: { icon: 'fa-circle-play', color: '#10B981', label: 'Active' },
  inactive: { icon: 'fa-circle-pause', color: '#78716C', label: 'Inactive' },
  // Rooms
  checked_in: { icon: 'fa-door-open', color: '#EF4444', label: 'Checked In' },
  checked_out: { icon: 'fa-door-closed', color: '#10B981', label: 'Checked Out' },
  // Inventory
  in_stock: { icon: 'fa-circle-check', color: '#10B981', label: 'In Stock' },
  low_stock: { icon: 'fa-triangle-exclamation', color: '#F59E0B', label: 'Low Stock' },
  out_of_stock: { icon: 'fa-circle-xmark', color: '#EF4444', label: 'Out of Stock' },
};

export function getStatusMeta(status) {
  const key = String(status || '').toLowerCase().replace(/\s+/g, '_');
  return STATUS_MAP[key] || { icon: 'fa-circle', color: '#78716C', label: status || '—' };
}

export default function StatusBadge({ status, compact = false, showLabel = true }) {
  const meta = getStatusMeta(status);
  return (
    <span
      className={`status-badge-icon ${compact ? 'compact' : ''}`}
      style={{ color: meta.color, background: meta.color + '1A', borderColor: meta.color + '33' }}
      title={meta.label}
    >
      <i className={`fa-solid ${meta.icon}`} />
      {showLabel && !compact && <span>{meta.label}</span>}
    </span>
  );
}
