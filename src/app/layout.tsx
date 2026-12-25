import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Geist } from "next/font/google";
import type { ReactNode } from "react";

import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

const interfaceFont = Geist({
  subsets: ["latin"],
  variable: "--font-interface",
  display: "swap",
});

const displayFont = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-map-display",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: "Oʻahu",
    template: "%s | Oʻahu",
  },
  description: "Explore Oʻahu through an interactive island map.",
};

export const viewport: Viewport = {
  themeColor: "#151324",
  colorScheme: "dark",
};

// Override interface colors only. MapLibre owns the day and night map palettes.
const interfaceTheme = [
  "[--background:#151324] [--surface:#242035] [--surface-elevated:#332b47]",
  "[--surface-hover:#433554] [--border:#584963]",
  "[--foreground:#fff8ee] [--foreground-secondary:#d6c9da] [--foreground-muted:#b8a9c5]",
  "[--accent:#8adcc8] [--accent-hover:#a4e8d8] [--accent-foreground:#151324]",
  "[--focus-ring:#ffadc2]",
].join(" ");

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${interfaceFont.variable} ${displayFont.variable} bg-background`}
    >
      <body
        className={`${interfaceTheme} min-h-dvh bg-background font-sans text-foreground antialiased selection:bg-accent selection:text-accent-foreground [&_:is(h1,h2,h3)]:font-display`}
      >
        {children}
        {process.env.VERCEL === "1" && <SpeedInsights />}
      </body>
    </html>
  );
}
