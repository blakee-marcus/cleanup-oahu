"use client";

import { useCallback } from "react";
import { ArrowClockwiseIcon } from "@phosphor-icons/react";
import { IconButton } from "@/components/ui/icon-button";

interface MapErrorProps {
  error: unknown;
  onRetry: () => void;
}

export function MapError({ error, onRetry }: MapErrorProps) {
  // Visitor-friendly message in production; detailed error retained for dev diagnostics
  const isDevelopment = process.env.NODE_ENV !== "production";
  const message =
    isDevelopment && error instanceof Error ? error.message : "Map unavailable";

  const handleRetry = useCallback(() => {
    onRetry();
  }, [onRetry]);

  return (
    <div
      className="z-panel absolute inset-0 flex flex-col items-center justify-center bg-surface p-6 text-center"
      role="alert"
      aria-label="Map unavailable"
    >
      <h2 className="mb-2 font-medium text-foreground">Map unavailable</h2>
      <p className="mb-6 max-w-xs text-foreground-secondary">{message}</p>
      <IconButton
        icon={ArrowClockwiseIcon}
        size={44}
        aria-label="Retry"
        title="Retry"
        onClick={handleRetry}
      />
    </div>
  );
}
