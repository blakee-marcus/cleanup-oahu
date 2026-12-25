import {
  CompassIcon,
  CrosshairIcon,
  StackIcon,
  MinusIcon,
  PlusIcon,
  type Icon,
} from "@phosphor-icons/react";

import { IconButton } from "@/components/ui/icon-button";

interface MapControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRecenter: () => void;
  onResetOrientation: () => void;
  onLayersToggle?: () => void;
  layersExpanded?: boolean;
  layersControlsId?: string;
  disabled?: boolean;
}

const CONTROLS = [
  { action: "onZoomIn", label: "Zoom in", icon: PlusIcon },
  { action: "onZoomOut", label: "Zoom out", icon: MinusIcon },
  { action: "onRecenter", label: "Recenter map", icon: CrosshairIcon },
  {
    action: "onResetOrientation",
    label: "Reset orientation",
    icon: CompassIcon,
  },
  {
    action: "onLayersToggle",
    label: "Layers",
    icon: StackIcon,
  },
] as const satisfies ReadonlyArray<{
  action:
    | "onZoomIn"
    | "onZoomOut"
    | "onRecenter"
    | "onResetOrientation"
    | "onLayersToggle";
  label: string;
  icon: Icon;
}>;

export function MapControls({
  disabled = false,
  layersExpanded = false,
  layersControlsId,
  ...actions
}: MapControlsProps) {
  return (
    <div
      role="group"
      aria-label="Map controls"
      className="absolute top-[max(1rem,var(--safe-top,0px))] left-20 z-(--z-controls) flex flex-col gap-1 border-t-2 border-accent bg-surface/95 p-1 shadow-(--shadow-panel) backdrop-blur-sm forced-colors:border-current [&>button]:rounded-none [&>button]:border-0 [&>button]:bg-transparent [&>button:enabled]:hover:bg-foreground [&>button:enabled]:hover:text-surface [&>button:enabled]:active:bg-accent [&>button:enabled]:active:text-accent-foreground [&>button:focus-visible]:-outline-offset-2"
    >
      {CONTROLS.map(({ action, label, icon }) => (
        <IconButton
          key={action}
          icon={icon}
          size={44}
          aria-label={label}
          title={label}
          onClick={actions[action]}
          aria-expanded={
            action === "onLayersToggle" ? layersExpanded : undefined
          }
          aria-controls={
            action === "onLayersToggle" ? layersControlsId : undefined
          }
          disabled={disabled}
        />
      ))}
    </div>
  );
}
