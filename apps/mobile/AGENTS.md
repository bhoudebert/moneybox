# mobile

Node.js / TypeScript, in `apps/mobile/`. The repository-wide rules (branches, Conventional Commits, tests, what to ask before
doing) are in the root `AGENTS.md`; this file adds what is specific to this component.

## Commands (run from this folder)

```
npm install      # set up
npm test       # tests
npm run lint       # lint
npm run format     # format
npm run quality    # the gate: it must pass before you push
```

## Conventions

- `src/core` has no React or Expo import; Node tests it (`test/`). `src/ui` holds screens, `src/app` only routes.
- Colours and fonts come from `src/ui/theme.ts`, components from `src/ui/kit.tsx`. The mark is `assets/logo.svg`.
- The server address is `src/ui/config.ts`; no screen asks for it.
- UI tests in `test/ui` (Jest). UI text goes through `t()` (`src/core/i18n.ts`), in English and French.
- A money request keeps its idempotency key until it succeeds or the input changes (`MoneyForm`).

- Commit scope: `mobile`.
- Keep this component's tests next to its code; never call a paid or external service for real.
