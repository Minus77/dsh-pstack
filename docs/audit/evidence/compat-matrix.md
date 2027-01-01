> **Historical audit snapshot (pre-v0.4.0).** This report records the baseline and the findings that drove the compatibility work. Statements about `engines.dsh` being `>=0.2.2-rc.5 <0.3.0`, "15 preset plugin rows", and the client reading `items` / `props.hooks` describe the code before commits `ec74668`, `2e5f932` and `aa69d9c`. Shipped v0.4.0 uses `^0.2.2-rc.5 || ^0.2.3-alpha.4 || ^0.3.0-rc.4`, validates 16 host and preset rows, and reads `useSessions`, `byId` and top-level `refresh`. CI run 51358031902 passed all six jobs on `7205df0`; final-HEAD UI evidence is in `e2e-final-head.md`. DSH 0.4.0-rc.2 evidence (engines `^0.4.0-rc.2`, 18 validated rows, five-version live UI) is in [dsh-040.md](./dsh-040.md).

# pstack-dsh DSH compatibility matrix

Goal: make `@minus77/pstack-dsh` reliably load on multiple DeepSeek Harness versions, including 0.2.2-rc.5, 0.3.0-rc.4 (installed), and 0.3.0-rc.5.

Audit date: 2026-12-23. This audit did not modify tracked files. Note: other agents committed `10fbe50`/`a8feab6` and edited `client.js`, `lib/projection.js`, `test/projection.test.mjs` while this audit ran; the checks below were re-run against the working tree at close. `package.json` and `scripts/check-dsh-compat.mjs` were unchanged.

## Tested version matrix

All npm installs used `npm_config_cache=<repo>/.npm-cache` and stayed under `.verify/`. The initial `npm view` without the local cache failed with `EPERM` on `~/.npm` (root-owned files); it was rerun with the local cache and the profile was untouched.

| Version | Channel / layout | `engines.node` | `check-dsh-compat.mjs` | Current range `>=0.2.2-rc.5 <0.3.0` under npm default | Under DSH validator (`includePrerelease: true`) | Candidate range `^0.2.2-rc.5 \|\| ^0.2.3-alpha.4 \|\| ^0.3.0-rc.4` (npm default / DSH) |
| --- | --- | --- | --- | --- | --- | --- |
| 0.2.2-rc.5 | npm; retired baseline; full install `.verify/runtimes/0.2.2-rc.5` | `>=24.9.0` | exit 0, 60 skills, 15 rows | pass | pass | pass / pass |
| 0.2.3-alpha.4 | npm; latest published 0.2.3-alpha line (alpha.1–alpha.4 exist); install `.verify/runtimes/0.2.3-alpha.4` | `^24.22.3 \|\| >=26.13.1` | exit 0, 60 skills, 15 rows | **fail** | pass | pass / pass |
| 0.3.0-rc.4 | npm `latest`; install `.verify/runtimes/0.3.0-rc.4`; Electron ASAR copy `/Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh` | `^24.22.3 \|\| >=26.13.1` | exit 0, 60 skills, 15 rows (both npm and ASAR) | **fail** | pass | pass / pass |
| 0.3.0-rc.5 | npm `next` (newest published); install `.verify/runtimes/0.3.0-rc.5` | `^24.22.3 \|\| >=26.13.1` | exit 0, 60 skills, 15 rows | **fail** | pass | pass / pass |

Dist-tags queried: `latest: 0.3.0-rc.4`, `next: 0.3.0-rc.5`, `alpha: 0.3.0-alpha.1`. Published versions also include `0.2.3-alpha.1` through `0.2.3-alpha.4` and `0.3.0-alpha.1`, `0.3.0-rc.1` through `0.3.0-rc.5`.

ASAR copy: package versions inside ASAR are `0.3.0-rc.4`; SHA-256 prefixes of 9 checked files (including `dsh-app-boot/src/plugin-compatibility.ts`, `client-ui-renderer/src/client/scoped-slots.tsx`, `api-session-controller/src/client/sessions/service.ts`, `tool-subagent/src/index.ts`) matched the npm 0.3.0-rc.4 install exactly.

### Exact compat-checker output

Logs: `.verify/audit/logs/compat-<version>.out` / `.err` and `compat-asart-0.3.0-rc.4.out` / `.err`. Every runtime and the ASAR copy produced the same four `ok` lines with its own version substituted:

```text
ok DSH <version> satisfies engines.dsh >=0.2.2-rc.5 <0.3.0
ok provider lists 60 skills and loads every body
ok validated 15 preset plugin row(s) against their schemas
ok: DSH compatibility checks passed
```

Exit code was 0 for all five runs, including the ASAR run with `DSH_INSTALL_DIR="/Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh" node scripts/check-dsh-compat.mjs`.

Commands used (representative):

```sh
npm_config_cache="$PWD/.npm-cache" npm view @deepseek-ai/dsh versions --json
npm_config_cache="$PWD/.npm-cache" npm view @deepseek-ai/dsh dist-tags --json
npm_config_cache="$PWD/.npm-cache" npm install --prefix .verify/runtimes/<ver> \
  --ignore-scripts --no-audit --no-fund --no-save --package-lock=false @deepseek-ai/dsh@<ver>
npm_config_cache="$PWD/.npm-cache" npm install --prefix .verify/runtimes/extra-slots-0.2.2-rc.5 \
  --ignore-scripts --no-audit --no-fund --no-save --package-lock=false @deepseek-ai/dsh-client-ui-slots@0.2.2-rc.5
node scripts/check-dsh-compat.mjs --dsh-dir "$PWD/.verify/runtimes/<ver>/node_modules/@deepseek-ai/dsh"
DSH_INSTALL_DIR="/Applications/DeepSeek Harness.app/Contents/Resources/app.asar/dsh/node_modules/@deepseek-ai/dsh" \
  node scripts/check-dsh-compat.mjs
node .verify/runtimes/probes/probe-compat.mjs
```

Probe output JSON: `.verify/audit/logs/probe-compat.json`.

## Finding 1: `engines.dsh` under DSH semantics vs npm semver

Confirmed. DSH validates `engines.dsh` in `@deepseek-ai/dsh-app-boot/src/plugin-compatibility.ts` identically in all four runtimes:

- lines 51–53 (`0.2.2-rc.5` lines 51–53; `0.2.3-alpha.4` lines 51–53; `0.3.0-rc.4/5` lines 51–53):
  `return range.trim() !== '' && semver.satisfies(runtimeVersion, range, { includePrerelease: true })`
- lines 55–60: an own `engines.dsh` string decides alone; empty/invalid or unmet ranges return `{ 'engines.dsh': range }`.
- lines 87–101 export `evaluatePluginCompatibility`; callers include `dsh-plugin-manager` (package install/update/start) and `dsh-app-boot/src/profile.ts` (profile startup).

Calling each runtime's own bundled `evaluatePluginCompatibility(pkg, {}, runtimeVersion)` returned `undefined` (compatible) for the current range on **all four** runtimes. Calling with the candidate range also returned `undefined` on all four. Each runtime's `semver` is 7.8.6; pstack's local comparison tool used semver 7.7.3.

Npm-default `semver.satisfies(version, '>=0.2.2-rc.5 <0.3.0')` results: `0.2.2-rc.5=true`, `0.2.3-alpha.4=false`, `0.3.0-rc.4=false`, `0.3.0-rc.5=false`. Under `{ includePrerelease: true }` all four are `true`. Why: default semver only lets a prerelease match a comparator set that contains a prerelease comparator on the same `major.minor.patch` tuple. Thus the current range is accepted by DSH on 0.3.0-rc.4/5, but is not an npm-semver range that satisfies those tested versions.

`scripts/check-dsh-compat.mjs` lines 56–100 implement custom `compare()`/`satisfies()`; they split on whitespace only, do not implement the semver prerelease-tuple rule, and do not parse `||`. For the current range they return `true` for all four tested versions, coincidentally matching DSH's `includePrerelease: true` result on this set, but not npm default semver and not future/OR ranges. Evidence from the probe shows all three comparisons per runtime in `.verify/audit/logs/probe-compat.json`.

### Recommended range

Use an explicit OR of prerelease-bearing comparator sets:

```json
"dsh": "^0.2.2-rc.5 || ^0.2.3-alpha.4 || ^0.3.0-rc.4"
```

`semver.validRange` normalizes this to `>=0.2.2-rc.5 <0.3.0-0||>=0.2.3-alpha.4 <0.3.0-0||>=0.3.0-rc.4 <0.4.0-0`. With semver 7.7.3 and runtime semver 7.8.6 it satisfies all four tested versions under **both** npm default and DSH `includePrerelease: true`, and also accepts `0.3.0` final and stable `0.3.x` while excluding untested `0.3.0-alpha.1` and `0.3.0-rc.1..3`. If the 0.2.3 alpha line below alpha.4 must be supported, test alpha.1–alpha.3 first and change the middle clause to `^0.2.3-alpha.1`; that variant was also verified to satisfy all four tested runtimes under both semantics and excludes the same untested 0.3.0 pre-releases.

## Finding 2: API/schema comparison across the four runtimes

No confirmed breaking API removal for the host-side APIs or the slot/locale/session APIs that pstack currently invokes. Concrete changes and confirmed pstack mismatches are below.

| Area pstack uses | 0.2.2-rc.5 → 0.2.3-alpha.4 → 0.3.0-rc.4/5 | Evidence and verdict |
| --- | --- | --- |
| `ctx.skills.registerProvider` / provider contract | Stable. `SkillLookupOptions` gained `environment` in alpha.4, renamed `host` in 0.3.0-rc.4; `SkillResourceBase` directory gained optional `host`. pstack reads/returns only `signal`, `name`, `description`, `whenToUse`, `invocation`, `source`, `provider`, `rank`, `locator`, `path`, `resourceBase.kind/path`. | `dsh-skill/src/index.ts` `SkillProvider` 247–266 (0.2.2), 256–275 (alpha.4), 268–287 (rc.4/5); `registerProvider` body ~400–428 / 400–437 / 411–449. Dynamic mount lists/loads 60 skills in probe; no break. |
| `ctx.sessionProjections.register`, `ProjectionDefinition` fields | Definition shape remains `key/stateVersion/stateSchema/init/apply/wire` (`wire.viewSchema/view/summary`). 0.2.3-alpha.4 changed cells to key on session data view. 0.3.0-rc.4/5 moved state registration into `ctx.sessionData.register(definition)` and added `static inject = ['sessionData']`; `ProjectionSnapshot` adds `meta`/`error`; `register()` still returns a callable thenable with `.catch` (register implementation lines 374–414 rc.4/5). | `dsh-session-projection/src/index.ts`: `ProjectionDefinition`/`register` 322–375 (0.2.2), 332–385 (alpha.4), 358–414 (rc.4/5); `static inject` line 316 (rc.4/5); `sessionData.register` line 451. `lib/index.js:169` calls `.catch` on the thenable; valid all four. pstack only registers and reads via `faceOf`, never snapshot shape. Probe host mount saw definition accepted; working tree currently has `stateVersion: 3` and `trace` added by concurrent edit; DSH only requires non-negative safe integer stateVersion. No break. |
| `ctx.sessions.list` / `binding` / `refreshProjections` | API methods unchanged. `ISessions` additions in alpha.4 are optional `SessionRetainOptions.connection/facets` and retain info fields; `refreshProjections` and `binding` signatures unchanged. | `dsh-api-session-controller/src/client/contract/sessions.ts` 49–168 (0.2.2), 67–189 (rc.5) and diff shows only additive changes; `service.ts` `refreshProjections` 364/370 and `binding` 558/574. `SessionSnapshot.running` present all four (`contract/snapshot.ts:69-73`). |
| **`ctx.sessions.list` snapshot shape** | **Confirmed pstack bug on all four, not a DSH regression.** `SessionListState` has `ids`, `byId`, `phase`, `projectionsBySession`; it has **no `items`** array. Rows are `SessionSummary` with `id` (not `sessionId`), optional `title`, `displayTitle`, `running`. `byId` includes catalog and retained-subagent fallback rows. | `dsh-api-session-controller/src/client/sessions/service.ts:61-70` (all four; direct probe `listContractHasItems=false`), `SessionSummary` 27–40, `projectList()` 639–710/656–728. pstack `client.js:583` reads `listSnapshot.items`, and line 586/629 keys on `entry.sessionId`; both wrong on every tested version. |
| `ctx.uiSession.adapter.current` | Stable runtime shape; type name changed `UiSession` → `UiSessionService` in alpha.4. `adapter.current` is `HostObservable<StandardSourceBinding>`; snapshot has `key` (binding sessionId) and `props.sessionId`. | `SlotScopeAdapter` in 0.2.2 ui-slots `src/renderer.ts:98-116` and 0.3.0 ui-slots `src/client/renderer.ts:98-116`; `UiSession` constructor assigns `adapter = { current: this.current, ... }` at ui-session lines 320–324 (0.2.2) / 309–313 (rc.5); `getSnapshot` returns `key: binding.sessionId, props: { sessionId }` at 595–601 (0.2.2) / 520–526 (rc.5). pstack `client.js:734-735` fallback is valid all four. |
| `ctx.slots.inject` / `register` | `inject(key, callback)` unchanged; `register(options, component)` overloads unchanged. List `label` accepts `SlotLabel = string \| (() => string)` in both baseline and latest; `inject` function accepted. | `dsh-client-ui-renderer/src/client/registry.ts` `inject` 209–271 (0.2.2) / 228–290 (rc.5); `register` overloads in extra-slots 0.2.2 `src/index.ts:1220-1264` / 0.3.0 `src/client/index.ts:1222-1266`; `SlotLabel` 795/801; built-in trajectory/chat register `conversation.view` with same `name/id/order/locale/label/inject` shape in all versions. No break. |
| `ui-slots` package layout | 0.2.2 npm install has no root `@deepseek-ai/dsh-client-ui-slots`; renderer declares it only as devDependency and ships built output. Starting 0.2.3-alpha.2 it is a separate dynamic `dsh.client` package (`immediately: true`); host composition lists it. pstack never imports it directly, only consumes `ctx.slots`. | 0.2.2 renderer `package.json` devDependencies + `src/client/scoped-slots.tsx:16` type import; 0.3.0 ui-slots `package.json` `dsh.client`. For inspection we installed `@deepseek-ai/dsh-client-ui-slots@0.2.2-rc.5` under `.verify/runtimes/extra-slots-0.2.2-rc.5`. No pstack break; probes must not assume the package resolves from 0.2.2 installs. |
| `ctx.locale.register/bind` | Source identical all four (only internal import path changed in alpha.4). `register(ns, Record<locale, dict>)` and `bind(ns)` unchanged; en/zh baseline present. | `dsh-client-locale/src/client/index.ts:390-468` in all four. pstack `client.js:699-700` and `label: () => t('view.pstack')` valid. No break. |
| `conversation.view` slot / props | Slot remains `{ kind: 'list', scope: 'session' }`. Owner props grew `inspectRequest` and changed `openView` focus to `ConversationFocus` in alpha.4/rc.4; pstack uses none of those. Standard props `useProjection`, `useSession`, `sessionId` remain; global `useSessions` remains supplied by ui-session `provideRoot({ hooks: { sessions: ctx.sessions.list } })`. | Slot declaration `dsh-client-ui-conversation/src/client/contract/slots.ts:285` (0.2.2) / `:289` (rc.5); `ConvViewOwnerProps` 455–467 / 469–483; `SessionStandardProps` ui-session 166–175 (0.2.2) / 148–157 (rc.5); `useSessions` merge line 159/142 and `provideRoot` 697–708 (0.2.2) / 622–632 (rc.5). No DSH-side break. |
| **`inject` hooks prop contract** | **Confirmed pstack bug on all four.** The slot renderer strips the reserved `hooks` compartment and binds each source to a `use<Name>` prop; top-level `refresh` passes through. Component types map `{ hooks: { sessionsList } }` to `useSessionsList`, not to raw `hooks`. | `dsh-client-ui-renderer/src/client/scoped-slots.tsx` `bindInjectSources` 188–206 (0.2.2) / 210–228 (rc.5); `ui-slots` `InjectFace` / `PropsSlotHooks` 617–629 (rc.5) and extra-slots 0.2.2 `src/index.ts:594-630`. pstack `client.js:711-714` returns `{ hooks: { sessionsList }, refresh }`, but `PstackView` reads `props.hooks` at `:576-580`, `:608`, `:618`, and never uses the top-level `refresh` or synthesized `useSessionsList`. Probe `probeA` rendered with DSH-normalized props: actual parent/child titles absent, fallback parent title, child shown finished, no child tokens, `refreshCalls=0`. |
| Projection keys `todos`, `subagentCatalog`, `sessionStats`, `tokenUsage`, `contextPressure`, `contextBreakdown` | All six keys exist in all four runtimes with stable wire field names. Internal stateVersions changed only in token-meter (`contextPressure` 5→6, `contextBreakdown` 6→7 at alpha.4; breakdown `systemTokens` now sums all surviving system messages instead of last). `subagentTiming.lastTurnEndedAt?` added rc.4 (unused). | `dsh-tool-todo/src/types.ts:23-46` (`todos: TodoItem[] \| null`; `content`, `status`); `dsh-subagent/src/projection-types.ts:10-43` (`id`, optional `label`/`name`, `mode`), `src/catalog.ts:131-140`; `dsh-session-stats/src/types.ts:24-41` (`turns,steps,llmMs,toolMs,ttftMs,ttftSteps,decodeMs,decodeTokens`), `src/projection.ts:108-205`; `dsh-token-meter/src/projection.ts:15-68` (`tokenUsage`: four buckets; `contextPressure`: optional `pressureTokens/projectedTokens/contextWindow`; `contextBreakdown`: `systemTokens/toolsTokens/messageTokens`) and `usage-projection.ts:111-213`, `breakdown-projection.ts:118-146`. `sessionStats`, `contextPressure`, `contextBreakdown` are summary-excluded, but pstack reads them via `useProjection` on the opened session; only child `tokenUsage` is read from `listSnapshot.projectionsBySession`, which is a summary key and valid. No field mismatch found. |
| `dsh-tool-subagent` Config | Schema fields identical across all four: `provider` (required string), `toolName`, `modelSelection`, `modelDiscovery`, `agentOptions`, `agentPreset`, `allowedAgentPresets`, `maxDepth`. pstack's row (`provider: spawn`, `toolName: pstack_agent`, `modelSelection: true`, `agentPreset`, `allowedAgentPresets`, `maxDepth: 1`) validates on all four. | `dsh-tool-subagent/src/index.ts:82-102` (0.2.2) / `:86-106` (0.2.3+); actual `lib/index.js` `Config(row.config)` returned OK on all four. Behavior difference: alpha.4 removed `sessionProjections` from the plugin `inject` list and moved model selection policy from Session projection to Host setting; config accepted but live allowlist semantics not exercised. |
| `dsh-agent-preset` Config | Identical all four: `id` required, optional `name/description/order`, `plugins: z.array(z.any()).required()`. pstack rows have 9 and 6 plugins. | `dsh-agent-preset/src/index.ts:16-23` all four; actual default export `Config` accepted both rows on all four; compat checker validated all 15 plugin rows on every runtime. Note row-level plugin schemas are only checked because compat script separately imports each plugin's `Config`. |
| Compatibility-gate blind spot | Schemastery `Config()` does not reject unknown keys; it passes them through. `tool-subagent` also accepts `persona` at schema level and rejects it only in `apply()`. Thus a removed/renamed optional field would still pass the current preset-schema check. | Probe `toolUnknownKeyAccepted=true`, `presetUnknownKeyAccepted=true`, `toolMissingRequiredThrows=true` on all four. Confirmed gate limitation. |

Additional verified changes that do not affect pstack: `dsh-client-ui-session` alpha.4 removed the `useSessionStatus` standard prop (moved to separate `uiSession.sessionStatus` plugin) and changed `inject` from `['sessions','slots','remote','remoteAccess']` to `['sessions','slots','remoteAccess']`; pstack does not use either. Client module loader: `window.__ModuleLoader__.load({ id, factory })` remains valid in all four; `ClientBundleRegistration` was `{id, chunk?, factory}` in 0.2.2 (`dsh-client-modules/src/client/manifest.ts:363-374`) and is an alias of `DshClientModuleManifest` (id, optional chunk/deps/meta/provides, factory) in 0.2.3+, with `chunk/meta` optional (`dsh-package-manifest/src/client-module.ts:45-70`), and `DshClientManifest` `dsh.client` fields are identical all four (`dsh-package-manifest/src/types.ts:86-99`). No client-loader break. Only 3 source files differ between 0.3.0-rc.4 and 0.3.0-rc.5 across all installed `@deepseek-ai/*/src` trees (`dsh-tool-pwsh/src/index.ts`, `dsh-client-ui-tool` terminal-card/bash-sample files); none of those APIs are used by pstack.

## Finding 3: smallest robust code changes

1. **Fix the engines range in `package.json:33`** to `^0.2.2-rc.5 || ^0.2.3-alpha.4 || ^0.3.0-rc.4` (or `^0.2.3-alpha.1` after testing alpha.1–alpha.3). This is the range that npm semver and DSH's validator both satisfy for all four tested versions.
2. **Replace custom `compare`/`satisfies` in `scripts/check-dsh-compat.mjs:56-100`** with real semver from the installed DSH (or DSH's own `evaluatePluginCompatibility`):
   ```js
   const dshRequire = createRequire(join(dshDir, 'package.json'))
   const semver = dshRequire('semver')
   const npmOk = semver.satisfies(dshVersion, pkg.engines.dsh)
   const dshOk = semver.satisfies(dshVersion, pkg.engines.dsh, { includePrerelease: true })
   // fail unless both hold; optional: also import @deepseek-ai/dsh-app-boot's evaluatePluginCompatibility(pkg, {}, dshVersion)
   ```
   This keeps OR ranges working and makes the gate enforce the same rule DSH actually applies plus npm default semver. Current script would mis-evaluate the recommended OR range (it splits on whitespace, not `||`).
3. **Fix `client.js` to use the actual slot props and `SessionListState` contract** (working-tree lines 561–629 and 711–714):
   - Destructure from props: `const { useProjection, useSession, useSessions, refresh, t, sessionId } = props`.
   - Delete the `props.hooks`/`useSyncExternalStore` block. Use the standard root hook that ui-session already provides in all four versions: `const listSnapshot = useSessions(snapshot => snapshot)`. (Alternative: keep injected `hooks: { sessionsList }` and destructure `useSessionsList`; do not read `props.hooks`.)
   - Build rows from `byId`: `const entries = listSnapshot?.byId ? Object.values(listSnapshot.byId) : []`; key the map by `String(entry.id)` (not `entry.sessionId`). Look up parent with `byId.get(String(sessionId))`, render `parentEntry?.displayTitle || parentEntry?.title || t('agents.parent')`, and child title with `listEntry?.displayTitle || listEntry?.title`.
   - In the effect, use top-level `refresh` and call `Promise.resolve(refresh(child.id)).catch(...)`. Keep reading child tokens from `listSnapshot?.projectionsBySession?.[id]?.values?.tokenUsage?.outputTokens`; that shape is valid.
   - `viewOptions.inject` can shrink to `() => ({ refresh: (sessionId) => ctx.sessions.refreshProjections(sessionId) })`, and the `sessionsList` object becomes unused.
4. **Extend the compat gate with the contract probes that caught the real bugs** (cheap static markers or a small check like `.verify/runtimes/probes/probe-compat.mjs`): assert `SessionListState` has `ids`/`byId` and no `items`; assert DSH renderer transforms `hooks` to `use<Name>` and keeps top-level inject members; assert the six projection keys exist; validate each preset row's Config and check for rejected legacy fields in `apply` if feasible. Keep `Config`-only checks but note they cannot detect unknown-key removal.
5. **Do not chase the 0.2.3-alpha.4 / 0.3.0-rc.4 API churn with shims.** The only real pstack breaks found are its own list-shape and injected-props assumptions; the host provider, projection registration, locale, slots, sessions services, client module loader, and config schemas all remain compatible across the four runtimes.

## Open unknowns

- No live full DSH/Web UI session was driven for 0.2.2-rc.5, 0.2.3-alpha.4, or 0.3.0-rc.5. Verification was package-source inspection, each runtime's actual `evaluatePluginCompatibility`, actual Config invocation, host plugin dynamic mount with a stand-in registry, and a vm render probe of `client.js` with DSH-normalized props. Existing app is 0.3.0-rc.4; ASAR key files hash-match npm rc.4.
- Provider acceptance was not tested through a real Cordis `dsh-skill` registry instance (source contract markers and stand-in `list/get` passed on all four).
- `dsh-tool-subagent` `modelSelection: true` live allowlist behavior in alpha.4/rc.4/rc.5 (Host setting vs Session policy) was not exercised; only schema acceptance and source review confirmed.
- `0.2.3-alpha.1`–`alpha.3`, `0.3.0-alpha.1`, and `0.3.0-rc.1`–`rc.3` were not installed or run. The recommended range with `alpha.4` lower bound excludes untested 0.3.0 pre-releases; the current range accepts them under DSH's `includePrerelease` check (but not npm default).
- `dsh-package-manifest/README.md:95` says current installers/loaders do not enforce `engines.dsh`, which conflicts with actual `dsh-app-boot` code and package-manager call sites; the executable code is treated as authoritative.
- Working tree was being edited concurrently during this audit (`client.js` trace/direct-mode work, `lib/projection.js` stateVersion 3, tests, new commits); line numbers above are from the working tree at audit close and may shift, though the two client contract mismatches and the engines range were still present.
