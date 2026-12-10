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

<!-- What a newcomer would get wrong in this component: layering, error handling, naming, what must never be done. -->

- Commit scope: `mobile`.
- Keep this component's tests next to its code; never call a paid or external service for real.
