import React from 'react';

// Simple shimmering placeholder blocks shown while data is loading,
// instead of a plain "Loading..." text string.
export function Skeleton({ width = '100%', height = 16, radius = 6, style = {} }) {
  return <div className="skeleton-block" style={{ width, height, borderRadius: radius, ...style }} />;
}

export function SkeletonCard() {
  return (
    <div className="skeleton-card">
      <Skeleton height={14} width="50%" style={{ marginBottom: 10 }} />
      <Skeleton height={22} width="70%" style={{ marginBottom: 8 }} />
      <Skeleton height={12} width="40%" />
    </div>
  );
}

export function SkeletonRow() {
  return (
    <div className="skeleton-row">
      <Skeleton height={36} width={36} radius={8} />
      <div style={{ flex: 1 }}>
        <Skeleton height={12} width="60%" style={{ marginBottom: 6 }} />
        <Skeleton height={10} width="35%" />
      </div>
    </div>
  );
}

export function SkeletonGrid({ count = 6, CardComponent = SkeletonCard }) {
  return (
    <div className="skeleton-grid">
      {Array.from({ length: count }).map((_, i) => <CardComponent key={i} />)}
    </div>
  );
}
