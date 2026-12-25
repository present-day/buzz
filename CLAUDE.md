# CLAUDE.md

## How to verify a change

- Install: `bun install` (bun version is pinned in `package.json`).
- Playground: `bun run build:all`, then `python3 -m http.server -d docs 8000`
  and open http://localhost:8000 (its module script does not load from `file://`).
- Before saying a change is done, run `bun run verify` (types, unit tests). A Stop
  hook runs it for you when the tree has changes.
- For a change to behavior in the browser, also run `bun run test:e2e`
  (`bunx playwright install` once first).
