# SkillzEngine embedded mode

SkillzEngine shows this site in an iframe as one of its learning paths. Opened directly, the
site is unchanged.

## What changes inside SkillzEngine

SkillzEngine loads `<site>?se_api=<its origin>&se_path=<path id>&se_kata=<kata id>`. Embedded
mode turns on when the page is in a frame and `se_api` and `se_path` are valid.

- **Opens** the kata named in `se_kata` before the first render.
- **Hides** the sidebar, top bar, status bar, previous/next links, and tag links. SkillzEngine's
  sidebar is the navigation.
- **Completes by click only.** Reading to the end doesn't complete a kata there, because
  completion counts towards a tracked path. It's also one-way: SkillzEngine has no "un-complete".
- **Takes progress from SkillzEngine.** The browser's own saved progress isn't read or written.

`[[kata-id]]` links in a lesson still work. SkillzEngine follows along, or sends the learner back
if the kata isn't in their path.

## Messages

Sent only to the `se_api` origin, and accepted only from that origin and the parent window.

| Direction | Message |
|---|---|
| site to SkillzEngine | `GET_KATA_PROGRESS`, `KATA_OPENED { kataId or null }`, `KATA_COMPLETED { kataId }`, each with `pathId` |
| SkillzEngine to site | `KATA_PROGRESS_DATA { completed_katas }`, `NAVIGATE_TO_KATA { kataId }` |

## Generated files

`npm run content` writes two files next to `index.html`, from the kata index and
`categories.json`:

- `kata-catalog.json`: every kata, in sidebar order.
- `learning-path-metadata.json`: a ready-made path with one phase per category. In SkillzEngine,
  paste its URL into Admin > Manage Paths > Autofill.

`KATA_APP_URL=http://localhost:4173/ npm run build` points the path template at a local copy.

A kata's `id` is what SkillzEngine stores as progress. **Renaming an id loses learners' progress
for that kata.**

## Code

- `frontend/src/lib/skillzengine-bridge.ts`: the messages. No app imports, so system-design-katas
  uses the same file.
- `frontend/src/lib/lessons.ts`: switches the progress source.
- `frontend/src/App.tsx`: `EmbeddedApp`.
- `frontend/scripts/skillzengine-catalog.mjs`: the two generated files.
- `npm test` in `frontend/` covers the bridge and the catalog.

This replaced an earlier bridge that posted to any origin and never applied the progress it got
back. Its `?se_progress=0` parameter, which cleared the visitor's saved progress, is gone.
