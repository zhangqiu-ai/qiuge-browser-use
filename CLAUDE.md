# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Mold ERP management system built as an Electron desktop application with React/TypeScript frontend and optional Python/FastAPI backend. The application supports two modes: with authentication (multi-user) or without authentication (single-user/public access).

## Development Commands

### Primary Development

- `npm run dev` - Start Electron development mode
- `npm run react:dev` - Start web-only React development (port 5173)
- `npm run electron:dev` - Start Electron development mode explicitly

### Build & Production

- `npm run build` - Full production build (includes TypeScript check)
- `npm run ts:check` - TypeScript type checking only
- `npm run electron:build` - Build Electron app for distribution
- `npm run electron:start` - Build and start Electron app

### Code Quality

- `npm run lint` - Run ESLint with TypeScript support
- `npm run lint:lint-staged` - Run lint-staged (used by git hooks)

### Maintenance

- `npm run clean` - Clean build artifacts and node_modules/.vite cache
- `npm run preview` - Preview production build

Note: The project automatically clears `.vite` cache on each startup, making initial builds slower but eliminating cache issues.

## Project Architecture

### Directory Structure

- **`frontend/`** - React/TypeScript frontend application
  - `components/` - Reusable UI components
  - `pages/` - Route-based page components
  - `stores/` - Zustand state management
  - `hooks/` - Custom React hooks
  - `api/` - API integration layers
  - `router/` - React Router configuration
  - `i18n/` - Internationalization (i18next)
  - `ipc/` - Electron IPC communication
  - `config/` - Frontend configuration
  - `db/` - IndexedDB client-side database
  - `types/` - TypeScript type definitions

- **`electron/`** - Electron main process and preload scripts
  - `main.ts` - Electron main process entry
  - `preload/` - Preload scripts for renderer communication
  - `handlers/` - IPC message handlers
  - `stores/` - Electron-side data stores
  - `common/` - Shared utilities

- **`server/`** - Optional Python/FastAPI backend
  - `backend/` - FastAPI application code

- **`config/`** - Shared configuration files

### Key Technologies

- **Frontend**: React 18, TypeScript, Ant Design as the baseline component system, Tailwind CSS, modern UI primitives when needed
- **State Management**: Zustand
- **Routing**: React Router DOM v7
- **Build Tool**: Vite with Electron plugin
- **Desktop**: Electron 30
- **Internationalization**: i18next
- **Database**: IndexedDB (frontend), optional PostgreSQL (backend)

### Configuration System

The app uses a dual-mode authentication system controlled by `frontend/config/rendererConfig.json`:

- `requireAuth: true` - Multi-user mode with login/authentication
- `requireAuth: false` - Single-user mode, bypasses authentication entirely

This affects routing, UI elements, and API calls throughout the application.

## Development Guidelines

### Code Standards

- Follow the comprehensive rules in `.cursorrules` file
- Maximum 650 lines per file - split larger files into modules
- Use functional components with TypeScript interfaces
- Prefer `const` declarations over `function` for components
- Use Zustand for state management, not Redux or Context API
- Error handling: Use early returns and guard clauses
- File naming: lowercase-with-dashes for directories, PascalCase for components
- Keep frontend UI copy concise and minimal; avoid adding extra prompts, helper text, or headings unless they are necessary
- Prefer visual communication through layout and hierarchy over explanatory text that competes for attention
- When labels or guidance are required, prefer icons first and add short text only if the icon alone is ambiguous
- Aim for an Apple-like product feel: rounded geometry, soft borders, layered surfaces, calm spacing, and restrained motion
- Do not default to generic Ant Design compositions when a more intentional layout or modern primitive creates a better experience
- Favor strong visual narrative for new or redesigned screens: summary cards, staged reveals, imagery/illustrations/diagrams, and clear hierarchy
- Follow `docs/theme-system.md` for theme changes: root-driven theme state only, semantic tokens first, and no hardcoded dark/light color branches in page code

### UI Delivery Checklist

- Start with hierarchy, not component choice: define the primary surface, supporting surface, and action surface first
- Keep copy ruthless: delete every sentence, subtitle, or helper line that is not required for the task
- Use one clear accent color per screen unless multiple states or brand rules demand more
- Prefer rounded corners, soft borders, layered elevation, and spacious padding over dense boxed layouts
- Choose modern primitives when they improve the composition, even if Ant Design can technically do the job
- Use icons, chips, and compact labels before verbose text in toolbars, lists, drawers, and dialogs
- Add motion only when it clarifies state, transition, or affordance
- Check both light and dark surfaces for contrast, depth, and visual consistency before shipping

### Path Aliases (configured in tsconfig.json)

- `@/components` → `frontend/components`
- `@/stores` → `frontend/stores`
- `@/hooks` → `frontend/hooks`
- `@/pages` → `frontend/pages`
- `@/api` → `frontend/api`
- `@/config` → `config`
- `@/types` → `frontend/types`
- `@/utils` → `frontend/common/utils`

### Database Migrations

- **NEVER use `prisma db push`** - This command directly modifies the database without creating migration records, which breaks the migration history chain and causes data loss
- Always use `prisma migrate dev` for development schema changes
- Always use `prisma migrate deploy` for production deployments
- All schema changes must go through migration files to maintain data integrity

### Git Commit Convention

Follow conventional commits format: `<type>(<scope>): <description>`

- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`
- Keep subject line under 100 characters
- Use present tense, no period at end

### Testing

- Always run `npm run ts:check` before builds
- Run `npm run lint` to check code style
- Test both Electron and web modes when making UI changes

## ERP-Specific Features

This is a **QiuGe Helper** with:

- Project and quotation management
- QiuGe specification tracking
- Customer relationship management
- Development workflow management
- Role-based access control (when auth enabled)
- Real-time notifications via WebSocket
- File upload and document management

### Business Logic Considerations

- Validate qiuge specifications and measurements carefully
- Implement proper date range validation for project schedules
- Use soft deletes for critical business data
- Maintain audit trails for sensitive operations
- Handle status workflows (projects, quotations, development phases)

## Electron-Specific Notes

- Uses `vite-plugin-electron` for seamless development
- IPC communication organized in `frontend/ipc/` modules
- Auto-launch capability with `auto-launch` package
- Electron store for persistent settings
- Auto-updater configured for production deployment
- Window state management with `electron-win-state`

## Package Management

- Use **npm** (not pnpm or yarn) - package-lock.json is committed
- Dependencies include Electron, React ecosystem, Ant Design, and ERP-specific utilities

## Ide management

- Use Cursor to manage the IDE
- Use PowerShell to manage the IDE
