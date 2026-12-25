"use client";

export function MapLoading() {
  return (
    <div
      className="z-panel absolute inset-0 flex items-center justify-center bg-surface"
      role="status"
      aria-label="Preparing geographic data"
    >
      <span className="text-foreground-secondary">
        Preparing geographic data
      </span>
    </div>
  );
}
