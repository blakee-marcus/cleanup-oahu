import { MapShell } from "@/components/map/map-shell";

export default function HomePage() {
  return (
    <div className="relative isolate h-dvh overflow-hidden bg-background">
      <h1 className="pointer-events-none sr-only md:not-sr-only md:absolute md:top-4 md:left-1/2 md:z-10 md:flex md:-translate-x-1/2 md:items-center md:gap-3 md:border-l-4 md:border-accent md:bg-surface/95 md:px-5 md:py-2 md:uppercase md:shadow-lg">
        <span className="font-sans text-xs font-bold tracking-[0.18em] text-accent">
          Explore
        </span>{" "}
        <span className="font-display text-3xl leading-none font-bold text-foreground italic">
          Oʻahu
        </span>
      </h1>
      <MapShell />
    </div>
  );
}
