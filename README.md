# Oʻahu Map

Explore Oʻahu through an interactive island map — a visually distinctive, game-inspired interface built with Next.js, TypeScript, Tailwind CSS, and MapLibre GL JS.

## Tech stack

| Technology                     | Purpose                              |
| ------------------------------ | ------------------------------------ |
| Next.js 16                     | Application framework (App Router)   |
| React 19                       | Component architecture               |
| TypeScript                     | Type safety                          |
| Tailwind CSS v4                | Styling and design tokens            |
| MapLibre GL JS                 | Geographic rendering                 |
| GraphQL + SQLite + bcrypt      | API, persistence, and authentication |
| @phosphor-icons/react          | Interface iconography                |
| Zod                            | Runtime configuration validation     |
| @vercel/speed-insights         | Performance monitoring               |
| Vitest + Playwright + axe-core | Testing and accessibility            |

## Getting started

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Commands

| Command                | Description                          |
| ---------------------- | ------------------------------------ |
| `npm run dev`          | Start development server (Turbopack) |
| `npm run build`        | Production build                     |
| `npm run start`        | Start production server              |
| `npm run lint`         | ESLint                               |
| `npm run typecheck`    | TypeScript type checking             |
| `npm run format`       | Prettier format                      |
| `npm run format:check` | Prettier check                       |
| `npm run test`         | Vitest unit tests                    |
| `npm run test:e2e`     | Playwright end-to-end tests          |
| `npm run test:e2e:ui`  | Playwright interactive test UI       |
| `npm run auth:migrate` | Apply authentication DB migrations   |
| `npm run check`        | Lint + typecheck + format + tests    |

## Current scope

The first commit establishes the project foundation and a functional map homepage:

- Full-viewport dark-styled map of Oʻahu
- Zoom, pan, recenter, and orientation reset controls
- Loading and error states
- Responsive layout with mobile safe areas
- Reduced-motion support
- Accessibility-tested controls

The backend foundation now includes GraphQL account sign-up, login, logout, password recovery, password-confirmed account deletion, and current-user identity with migration-managed local persistence and HTTP-only sessions. Recovery delivery is provider-neutral and intentionally inactive until a production email provider is approved. See [`docs/authentication.md`](docs/authentication.md) for operations, lifecycle retention, environment variables, migrations, threat assumptions, and production requirements.

Deferred: custom region boundaries, 3D terrain, extruded buildings, cleanup marker workflows, community issue UI, production email-provider activation, and production database provisioning.

See `docs/` for architecture, design guidelines, and map data documentation.

## Deployment

Configured for Vercel (Next.js framework preset, Node 24, production branch `main`, preview deployments enabled). Connect the GitHub repository to Vercel and set `NEXT_PUBLIC_MAP_STYLE_URL` as a public environment variable.

## License

UNLICENSED — private project.
