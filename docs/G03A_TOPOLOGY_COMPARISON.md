# G03A editor topology comparison

Date: 2026-08-17
Decision context: `D-037 ACCEPT`
Repository basis: `45a3fc412d30ea66844846a2697b084d2365e970`
Scope verdict: `COMPARE_ONLY`
Architecture verdict: `NOT_DECIDED`

## Answer first

The three shells are visibly comparable because they consume the same fixture,
selection state, command mock, issues, stamps, and deterministic Copilot
responses. Their differences are restricted to the shell and integration
boundary shown around that shared behavior.

- The separate Developer App exposes the cleanest lifecycle and automation
  boundary, but it has the least direct Runtime context.
- The embedded Workspace keeps the strongest Runtime context, but it creates the
  largest coupling and authority-confusion risk.
- The Hybrid preserves an isolated authoring lifecycle and Runtime context, but
  only if a versioned Preview bridge is treated as a real integration contract.

This comparison is UX and integration evidence. It is not a product
architecture decision and does not authorize a bridge, Runtime import, shared
process, persistence, collaboration, real AI, or Command Kernel.

## Shared invariant

Every topology executes this same mock flow:

```mermaid
flowchart LR
    A["StableId selection"] --> B["PreparedChangeSet preview"]
    B --> C{"Owner action"}
    C -->|Cancel| D["Restore committed pose"]
    C -->|Commit mock| E["CommitReceipt + Revision"]
    E --> F["Undo / Redo mock"]
```

`src/domain/**` owns fixture identity and mock revisions. `src/render/**` only
projects entity positions into Three.js. A `StableId` is copied into
`Object3D.userData` as an adapter lookup, but Three.js UUIDs are never read back
as identity and render state never becomes domain truth.

## Topology 01: separate Developer App

Visible boundary:

- dedicated `AUTHORING DESKTOP` context strip;
- independent application header and panel layout;
- local fixture adapter called out explicitly;
- no surrounding Runtime chrome.

Evidence gained:

- authoring panels remain readable without competing game HUD;
- test routes and deterministic fixtures have a narrow failure surface;
- process, update, and distribution lifecycle can remain separate in a later
  implementation;
- Runtime parity and in-context camera/state handoff remain unproven.

Primary risk: a separate app can drift from real Runtime presentation,
capabilities, and content schemas if the bridge is implicit or manually copied.

## Topology 02: embedded Runtime Workspace

Visible boundary:

- `HESTIA RUNTIME / EDIT MODE` frame remains visible;
- Runtime-edit state is emphasized around the same panels;
- Preview channel is labeled as an in-process mock;
- editor panels read as docks inside the Runtime frame.

Evidence gained:

- the author can keep immediate scene context while inspecting and moving an
  entity;
- switching cost between play and edit modes can be low;
- a single browser route can expose the whole workflow to E2E automation;
- no actual Runtime lifecycle, input arbitration, permissions, or failure
  isolation is tested by this mock.

Primary risk: UI convenience can blur ownership. A real embedded Workspace must
not let Inspector, Three.js objects, or editor state become product World
Authority.

## Topology 03: Hybrid shell and embedded Preview

Visible boundary:

- a separate Developer shell remains on the authoring side;
- the Preview is framed as Runtime-owned context;
- a visible `MOCK PREVIEW BRIDGE` marks the boundary;
- revision and contract chips remain visible at the bottom of the shell.

Evidence gained:

- the topology can combine separate lifecycle/testing with in-context Preview;
- bridge failure, stale Preview, capability discovery, and version mismatch can
  later be made explicit instead of hidden in shared memory;
- it preserves a place for independent tools while retaining product context;
- this spike does not implement MessageChannel, serialization, capabilities,
  adoption rules, retries, or stale-result rejection.

Primary risk: the Hybrid can become the most complex option if the bridge grows
into an undocumented second API or if the shell silently assumes Runtime state.

## Acceptance trace

| Required visible behavior | Implementation surface | Evidence gate |
| --- | --- | --- |
| Three.js block fixture | `src/render/viewport.js` | each topology capture |
| Hierarchy / Outliner | `[data-panel="hierarchy"]` | E2E selection |
| Inspector | `[data-panel="inspector"]` | E2E coordinate preview |
| Asset / Stamp Browser | `[data-panel="assets"]` | visible captures |
| Viewport selection | raycast to adapter `StableId` | visible selection helper and overlay |
| Translate gizmo Preview | axis meshes plus Inspector buttons | E2E `PreparedChangeSet` |
| Snap | 0.25 / 0.5 / 1.0 m fixture steps | unit and E2E assertions |
| Preview / Cancel / Commit | `MockAuthoringSession` | unit and E2E assertions |
| Command History | deterministic receipt timeline | E2E history assertion |
| Undo / Redo | monotonic mock revision receipts | unit and E2E assertions |
| Issue Browser | deterministic `ValidationIssue[]` | issue focus E2E |
| AI Copilot panel | two local fixture prompts | deterministic E2E response |
| Authority warnings | permanent ribbon | every route and capture |

## Evidence contract

The committed evidence uses:

- production Vite build and Preview server;
- Playwright Chromium;
- viewport 1920×1080;
- device scale factor 1;
- 3,000 ms warm-up and 600 ms settle before each capture;
- one PNG per topology and one side-by-side PNG;
- SHA-256 and dimensions recalculated from the final bytes;
- Console, page, request, and HTTP error lists stored per topology;
- no Timing, throughput, memory, responsiveness, or performance assertion.

The PNG hashes establish file identity, not design quality. The Owner review in
`evidence/g03a/HUMAN_VISUAL_REVIEW.md` is the visual gate.

## Stop gate

After comparison and Owner review, stop. A follow-up requires a new decision for
any of the following:

- real Command Kernel or transaction semantics;
- persistent content or save schemas;
- product or Voxel-Lab integration;
- real Preview bridge or Runtime import;
- real AI provider;
- collaboration, permissions, or multi-user state;
- performance budgets or claims.
