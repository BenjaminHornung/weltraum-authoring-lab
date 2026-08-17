# Weltraum Authoring Lab

Browser-visible G03A spike for D-037. It compares three editor topologies over
one deterministic fixture, one mock command session, and one set of contract
names:

1. separate Developer App;
2. Runtime-embedded Workspace;
3. Hybrid shell with embedded Preview boundary.

The repository is deliberately isolated. Every route displays
`ISOLATED PROTOTYPE`, `NO PRODUCT AUTHORITY`, and `MOCK DATA`. Nothing here is a
product integration, Voxel-Lab integration, World Authority, persistence layer,
collaboration system, production AI client, or Command Kernel.

## Exact basis and scope

- Target: `BenjaminHornung/weltraum-authoring-lab`
- Bootstrap basis: `45a3fc412d30ea66844846a2697b084d2365e970`
- Owner decision: `D-037 ACCEPT`
- Fixture: `g03a-hestia-outpost@1.0.0`
- Runtime renderer: Three.js `0.185.1`, used only as a browser projection
- Shared mock contract: `StableId`, `Revision`, `CommandId`,
  `PreviewRevision`, `ValidationIssue`, `PreparedChangeSet`, `CommitReceipt`

No Three.js UUID, DOM node, or render object is a domain identity. The fixture
and command mock in `src/domain/**` import no Three.js code.

## Run and verify

Node.js 22 or newer is required.

```sh
npm ci
npm run dev
npm test
npm run test:e2e
npm run evidence:g03a
```

Open the explicit routes:

- `/?topology=developer`
- `/?topology=embedded`
- `/?topology=hybrid`

`npm run evidence:g03a` performs a production build, captures all three routes
at 1920×1080 with DPR 1, creates the side-by-side comparison, verifies PNG
dimensions and SHA-256 values, and writes `evidence/g03a/manifest.json`.
It makes no performance claim.

## Visible interaction contract

- select an entity in the Outliner or Three.js Viewport;
- click an X/Y/Z translate-gizmo handle or edit an Inspector coordinate;
- observe a `PreparedChangeSet` preview with snap applied;
- Cancel restores the committed position;
- Commit creates a deterministic mock `CommitReceipt`;
- Undo and Redo create visible mock history entries;
- Issues focus their linked `StableId`;
- Copilot buttons return deterministic local fixture responses and never call a
  model or network service.

## Evidence and review

- [Topology comparison](docs/G03A_TOPOLOGY_COMPARISON.md)
- [Decision matrix](docs/G03A_DECISION_MATRIX.md)
- [Human visual review](evidence/g03a/HUMAN_VISUAL_REVIEW.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)

Technical gates can establish `TECHNICAL_ACCEPT_VISUAL_PENDING`. Only the Owner
can complete the human visual review and decide whether the evidence is
accepted. The spike stops after that comparison.
