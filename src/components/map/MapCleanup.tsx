"use client";

import {
  BiohazardIcon,
  BagIcon,
  CaretDownIcon,
  CheckIcon,
  FunnelIcon,
  LeafIcon,
  RecycleIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import {
  useId,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";

const CATEGORIES = [
  { id: "general", label: "General", icon: TrashIcon },
  { id: "recyclables", label: "Recyclables", icon: RecycleIcon },
  { id: "plastics", label: "Plastics", icon: BagIcon },
  { id: "hazardous", label: "Hazardous", icon: BiohazardIcon },
  { id: "organic", label: "Organic", icon: LeafIcon },
] as const;

type CategoryId = (typeof CATEGORIES)[number]["id"];
type CategoryState = Record<string, boolean>;

interface MapCleanupProps {
  categories?: CategoryState;
  setCategories: Dispatch<SetStateAction<CategoryState>>;
}

export function MapCleanup({ categories, setCategories }: MapCleanupProps) {
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const count = CATEGORIES.filter(({ id }) => categories?.[id] ?? true).length;

  function toggle(id: CategoryId) {
    setCategories((previous) => ({
      ...previous,
      [id]: !(previous[id] ?? true),
    }));
  }

  return (
    <section
      aria-label="Cleanup categories"
      onKeyDown={(event) => {
        if (event.key === "Escape" && expanded) {
          event.stopPropagation();
          setExpanded(false);
          trigger.current?.focus();
        }
      }}
      className="cleanup-control-panel absolute bottom-[calc(3.5rem+var(--safe-bottom,0px))] left-20 z-(--z-controls) w-60 max-w-[calc(100%-6rem)] border-t-2 border-accent bg-surface/95 p-1 text-foreground shadow-(--shadow-panel) backdrop-blur-sm min-[600px]:[@media(max-height:580px)]:left-36"
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => setExpanded((open) => !open)}
        className="flex min-h-11 w-full items-center gap-2 px-2 hover:bg-surface-hover focus-visible:-outline-offset-2"
      >
        <FunnelIcon
          aria-hidden="true"
          size={20}
          weight="fill"
          className="text-accent"
        />
        <span className="font-display text-xl font-bold tracking-wide uppercase italic">
          Cleanup
        </span>
        <span className="ml-auto shrink-0 text-sm font-semibold whitespace-nowrap text-accent tabular-nums">
          {count === CATEGORIES.length
            ? "All"
            : count === 0
              ? "None"
              : count + " of " + CATEGORIES.length}
          <span className="sr-only"> categories enabled</span>
        </span>
        <CaretDownIcon
          aria-hidden="true"
          size={16}
          className={expanded ? "" : "rotate-180"}
        />
      </button>

      <div id={panelId} hidden={!expanded}>
        <div className="grid max-h-[max(5.75rem,calc(100dvh-21rem-var(--safe-bottom,0px)))] gap-1 overflow-y-auto overscroll-contain pt-1 min-[600px]:max-h-[calc(100dvh-11rem-var(--safe-bottom,0px))]">
          {CATEGORIES.map(({ id, label, icon: Icon }) => {
            const selected = categories?.[id] ?? true;

            return (
              <button
                key={id}
                type="button"
                aria-pressed={selected}
                onClick={() => toggle(id)}
                className="category-toggle flex min-h-11 items-center gap-3 px-3 text-sm font-semibold hover:bg-surface-hover focus-visible:-outline-offset-2 aria-pressed:bg-foreground aria-pressed:text-surface aria-pressed:hover:bg-accent motion-safe:transition-colors"
              >
                <Icon
                  aria-hidden="true"
                  size={20}
                  weight={selected ? "fill" : "regular"}
                />
                {label}
                {selected && (
                  <CheckIcon
                    aria-hidden="true"
                    className="ml-auto"
                    size={18}
                    weight="bold"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
