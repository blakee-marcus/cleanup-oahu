import { MoonIcon, SunIcon } from "@phosphor-icons/react";

import { IconButton } from "@/components/ui/icon-button";
import type { ResolvedTheme, ThemePreference } from "@/lib/theme/resolve-theme";

interface MapThemeControlProps {
  theme: ResolvedTheme;
  preference: ThemePreference;
  onThemeChange: (preference: ThemePreference) => void;
  className?: string;
}

const NEXT_PREFERENCE = {
  auto: "day",
  day: "night",
  night: "auto",
} as const satisfies Record<ThemePreference, ThemePreference>;

const THEMES = {
  day: { icon: SunIcon, label: "Theme: daytime" },
  night: { icon: MoonIcon, label: "Theme: nighttime" },
};

export function MapThemeControl({
  theme,
  preference,
  onThemeChange,
  className,
}: MapThemeControlProps) {
  const isAuto = preference === "auto";
  const active = THEMES[isAuto ? theme : preference];
  const label = isAuto ? `Theme: automatic (${theme})` : active.label;

  return (
    <IconButton
      icon={active.icon}
      size={44}
      aria-label={label}
      title={label}
      onClick={() => onThemeChange(NEXT_PREFERENCE[preference])}
      className={className}
    />
  );
}
