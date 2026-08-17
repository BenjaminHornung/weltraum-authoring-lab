# G03A provisional decision matrix

Date: 2026-08-17
Status: `EVIDENCE_MATRIX_ONLY`
Product architecture selection: `NOT_AUTHORIZED`

Scores use a five-point ordinal scale. `5` means the topology appears strongest
for that criterion inside this fixture spike. The values are reasoned UX and
integration assessments, not measurements. No weighted total is used because
the Owner has not accepted criterion weights and the spike must not create a
false architecture winner.

| Criterion | Separate Developer App | Embedded Workspace | Hybrid Shell + Preview |
| --- | ---: | ---: | ---: |
| Isolation from product authority | 5 | 2 | 4 |
| Runtime context fidelity | 2 | 5 | 4 |
| Independent release lifecycle | 5 | 1 | 4 |
| Browser E2E automation surface | 5 | 4 | 4 |
| Failure containment | 5 | 2 | 4 |
| Immediate play/edit continuity | 2 | 5 | 4 |
| Integration simplicity at V0 | 4 | 4 | 2 |
| Long-term boundary clarity | 4 | 2 | 4, if bridge is versioned |
| Risk of hidden dual authority | 2, low risk | 5, high risk | 3, bridge-dependent risk |
| Need for capability/version negotiation | 3 | 1 | 5 |

## Interpretation by topology

### Separate Developer App

Use as the safe comparison baseline when isolation, deterministic automation,
and independent lifecycle matter more than immediate Runtime context.

Unresolved before product use:

- content and capability synchronization;
- authenticated connection to a running product;
- camera, selection, and Preview handoff;
- schema drift and offline behavior.

### Embedded Workspace

Use as the context-rich comparison baseline when the author must edit while the
Runtime is already active.

Unresolved before product use:

- input ownership between gameplay and editor;
- panel lifecycle during route or world transitions;
- permission and capability boundaries;
- preventing render/editor state from becoming World Authority;
- crash and memory isolation.

### Hybrid Shell + Preview

Use as the boundary-explicit comparison baseline when authoring lifecycle and
Runtime context must both remain visible.

Unresolved before product use:

- versioned bridge envelope;
- source binding, revision adoption, and stale Preview rejection;
- capability discovery and degraded states;
- transport security and ownership;
- recovery after disconnect or Runtime restart.

## Decision rule after this spike

The current evidence is sufficient to choose which topology deserves the next
bounded research or prototype gate. It is insufficient to select the product
architecture.

| Owner intent | Safest next candidate | Required next evidence |
| --- | --- | --- |
| Maximize isolation and tool velocity | Separate Developer App | read-only Runtime context bridge spike |
| Maximize in-game authoring continuity | Embedded Workspace | input, lifecycle, authority, and failure-boundary spike |
| Preserve both with explicit contracts | Hybrid | read-only versioned Preview bridge with stale-revision tests |

No candidate advances automatically. The Owner visual review and a separate
decision must select any next gate.
