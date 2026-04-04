# Repository Guidelines

## Project Structure & Module Organization

- UI code resides in `frontend/`, grouped by feature folders such as `pages/`, `components/`, `stores/`, and `hooks/`; shared assets live in `frontend/assets`, styles in `frontend/styles`, and cross-cutting config in `frontend/config`.
- Electron process logic sits in `electron/`: `main.ts` boots the desktop shell, preload bridges are stored in `electron/preload/`, and IPC handlers in `electron/handlers/`.
- Global runtime settings are defined in `config/index.ts`. Build output is written to `dist/` and `dist-electron/`. Infrastructure assets and sample env files stay in `server/`, which supports deployment automation but does not bundle with the desktop app.

## Build, Test, and Development Commands

- `npm install` installs dependencies; run it after editing `package.json` or regenerating `package-lock.json`.
- `npm run dev` serves the renderer; `npm run electron:dev` launches Electron against the same Vite dev server; prefer `npm run electron:start` when testing the compiled main process.
- `npm run build` emits the production renderer to `dist/`; pair with `npm run electron:build` to create distributables. `npm run electron:watch` keeps the desktop shell hot-reloaded during deeper debugging.
- Quality checks: `npm run ts:check` executes `tsc --noEmit`, `npm run lint` enforces ESLint, `npm run clean` clears `node_modules/.vite`, `dist/`, and Electron caches.

## Release Workflow

- Treat requests like `发布版本`, `发版`, `cut a release`, or `publish a version` as an AI-executed workflow, not as a reminder to the user to run commands manually.
- For this repository, use the release entry points in `package.json`: `npm run release:patch`, `npm run release:minor`, `npm run release:major`, `npm run release:prepare -- <version>`, and `npm run release:publish`.
- The AI should perform the full flow when the user asks to release: inspect git status, determine the intended bump, run the appropriate release script, update `docs/app-changes/<version>.md` in Chinese for user-visible app changes, update `docs/releases/<version>.md` for internal release details, run validation, commit release files, push the branch and tag, and publish the GitHub Release.
- Pause only when the release scope is ambiguous or risky, especially if the worktree is dirty and it is unclear whether local changes belong in the release.

## Coding Style & Naming Conventions

- Write new modules in TypeScript. Avoid `any` unless isolating legacy data; centralize shared types under `frontend/types/`.
- Follow `.eslintrc.cjs` defaults, rely on editor-integrated Prettier with two-space indentation, PascalCase React components, camelCase utilities and hooks, kebab-case style classes.
- Tailwind is enabled through Stylelint (`.stylelintrc.js`); prefer utility classes before custom CSS, and group design tokens in `frontend/styles/tokens.css` if needed.

## Frontend Design Content

- Keep frontend UI copy minimal. Avoid extra prompts, helper text, and headings unless they are necessary for comprehension or task completion.
- Reduce text that competes for attention. Prefer clean layouts that communicate through structure, spacing, and visual hierarchy instead of explanatory copy.
- When guidance or labels are necessary, prefer clear icons first and add short text only when the icon alone would be ambiguous.

## Database Migrations

- **NEVER use `prisma db push`** — This command bypasses migration history, directly modifies the database schema, and causes data chain loss
- Use `prisma migrate dev` for all schema changes in development
- Use `prisma migrate deploy` for all schema changes in production
- Every schema change must be tracked as a migration file; no exceptions

## Testing Guidelines

- Automated tests are not yet configured. Document manual verification for each PR and attach screenshots or screen recordings for UI-facing changes.
- When adding automated coverage, co-locate tests with their feature (e.g. `frontend/pages/Dashboard/__tests__/dashboard.spec.tsx`), mock IPC bridges, and wire a future `npm test` script so CI can run the suite.

## Commit & Pull Request Guidelines

- Use `<type>: <subject>` commit messages with lowercase subjects and the type list from `README.md` (`feat`, `fix`, `docs`, `chore`, etc.); keep optional bodies under 100 characters per line.
- Squash related renderer and Electron changes together so type and lint checks stay green on every commit.
- PRs should explain behavioural changes, link the tracking issue or task ID, showcase UI updates via screenshots, and call out configuration flips like `appConfig.requireAuth`.
