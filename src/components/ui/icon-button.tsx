"use client";

import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ComponentType,
} from "react";

export {
  CompassIcon,
  CrosshairIcon,
  MinusIcon,
  PlusIcon,
} from "@phosphor-icons/react";

const SIZES = {
  // Extend the compact button’s hit area past its 1px border to 44px.
  40: {
    button: "relative size-[40px] after:absolute after:-inset-[3px]",
    icon: "1.25rem",
  },
  44: { button: "size-[44px]", icon: "1.5rem" },
  48: { button: "size-[48px]", icon: "1.75rem" },
} as const;

interface IconButtonProps extends ComponentPropsWithoutRef<"button"> {
  icon: ComponentType<{ size?: string | number }>;
  "aria-label": string;
  size?: keyof typeof SIZES;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton(
    { icon: Icon, size = 44, type = "button", className, ...props },
    ref,
  ) {
    const dimensions = SIZES[size];

    return (
      <button
        {...props}
        ref={ref}
        type={type}
        className={[
          "inline-flex shrink-0 items-center justify-center rounded-md border border-border bg-surface p-0 text-foreground",
          "enabled:hover:bg-surface-hover enabled:active:bg-surface-elevated motion-safe:transition-colors",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
          "disabled:cursor-not-allowed disabled:opacity-50",
          dimensions.button,
          className,
        ].join(" ")}
      >
        <Icon aria-hidden="true" size={dimensions.icon} />
      </button>
    );
  },
);
