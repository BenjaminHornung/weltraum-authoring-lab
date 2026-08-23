# Weltraum Authoring Lab

Browser-visible G03A topology comparison plus the bounded G03B versioned,
read-only Preview Bridge spike. G03A compares three editor topologies over one
deterministic fixture, one mock command session, and one set of contract names:

1. separate Developer App;
2. Runtime-embedded Workspace;
3. Hybrid shell with embedded Preview boundary.

The repository is deliberately isolated. Every route displays
`ISOLATED PROTOTYPE`, `NO PRODUCT AUTHORITY`, and `MOCK DATA`. Nothing here is a
product integration, Voxel-Lab integration, World Authority, persistence layer,
collaboration system, production AI client, or Command Kernel.

G03B extends only the Hybrid route with a deterministic local Runtime mock. It
adds capability negotiation, an explicit Runtime Session Epoch and
SourceBinding, ordered Preview adoption, stale rejection, Disconnect freezing,
and restart invalidation. It does not connect to a product or mutate the G03A
authoring session.

## Exact basis and scope

- Target: `BenjaminHornung/weltraum-authoring-lab`
- Bootstrap basis: `45a3fc412d30ea66844846a2697b084d2365e970`
- G03B parent: `b220c614d169055db93b8fd8fe266935fb96ab32`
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
npm run evidence:g03b
```

Open the explicit routes:

- `/?topology=developer`
- `/?topology=embedded`
- `/?topology=hybrid`

The checked-in `evidence/g03a/**` tree is historical evidence from the parent
commit. Do not run the legacy `npm run evidence:g03a` command from G03B HEAD,
because the Hybrid route now intentionally differs. Verify byte identity
without writing files:

```bash
git diff --exit-code b220c614d169055db93b8fd8fe266935fb96ab32 -- evidence/g03a
```

The historical package contains all three routes at 1920×1080 with DPR 1 and
makes no performance claim.

`npm run evidence:g03b` captures four Hybrid bridge states at 1920×1080 with
DPR 1, records browser and external-request lists, validates PNG identities,
and writes `evidence/g03b/manifest.json`. It does not write to
`evidence/g03a/**`.

## G03B visible Preview Bridge contract

On `/?topology=hybrid`, the bridge panel exposes:

- Contract ID and version;
- connection state and Runtime Session Epoch;
- stable SourceBinding and source revision;
- last accepted Preview revision and content digest;
- required capability availability;
- stale or reject reason and frozen projection state;
- a permanent read-only, no-World-Authority boundary.

The visible deterministic actions are Connect, Disconnect, degraded
negotiation, valid/duplicate/out-of-order/wrong-source delivery, and Runtime
restart. They mutate only the isolated bridge state. See
[`docs/G03B_VERSIONED_PREVIEW_BRIDGE.md`](docs/G03B_VERSIONED_PREVIEW_BRIDGE.md)
for the closed v1 contract and state-machine rules.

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
- [G03B contract and state machine](docs/G03B_VERSIONED_PREVIEW_BRIDGE.md)
- [G03B human visual review](evidence/g03b/HUMAN_VISUAL_REVIEW.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)

Technical gates can establish `TECHNICAL_ACCEPT_VISUAL_PENDING`. Only the Owner
can complete the human visual review and decide whether the evidence is
accepted. G03B grants no follow-up implementation or integration authority.
