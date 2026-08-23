# G03B versioned read-only Preview Bridge v1

Date: 2026-08-23
Status: `TECHNICAL_IMPLEMENTATION / OWNER_VISUAL_REVIEW_PENDING`
Repository basis: `b220c614d169055db93b8fd8fe266935fb96ab32`
Selected candidate: `HYBRID SHELL + VERSIONED RUNTIME PREVIEW`
Product architecture verdict: `NOT_FINAL`

## Answer first

G03B adds one deterministic local Runtime mock and one closed, versioned,
read-only Preview boundary to the Hybrid route. Developer and Embedded remain
comparison baselines. The bridge can negotiate capabilities, adopt only the
next Preview revision, reject stale or mismatched data, retain a visibly frozen
Preview after Disconnect, and require a fresh binding after Runtime restart.

The spike does not add a Command Kernel, transport, product import, persistence,
authentication, real AI, collaboration, World Authority, Runtime mutation, or
product network access.

## Closed v1 state contract

The shell owns `PreviewBridgeStateV1`. It contains at least:

| Field | v1 meaning |
| --- | --- |
| `contractId` | `hestia.read-only-preview-bridge` |
| `contractVersion` | `1.0.0` |
| `runtimeSessionEpoch` | deterministic local Epoch such as `runtime-epoch-0001` |
| `capabilitySet` | negotiated, unique, canonically sorted read-only capabilities |
| `sourceBinding` | stable fixture and scene domain identity |
| `sourceRevision` | immutable source revision `12` |
| `previewRevision` | last accepted Preview revision, or `null` |
| `contentDigest` | deterministic digest of the accepted Preview projection |
| `connectionState` | shell-derived state, never Runtime authority |

Additional closed diagnostic fields expose the active Epoch binding,
capability availability, frozen state, last reject reason, accepted projection,
and deterministic transition log. Every returned state and adopted projection
is recursively frozen.

`SourceBinding` is exactly:

```json
{
  "fixtureId": "g03a-hestia-outpost",
  "fixtureVersion": "1.0.0",
  "rootStableId": "scene:hestia-outpost"
}
```

It contains no DOM node, Three.js UUID, render-object name, random identifier,
or timestamp. `sourceRevision`, `previewRevision`, and the Runtime Epoch are
independent of the mutable G03A authoring mock.

## Runtime message boundary

The local Runtime mock can emit only two exact plain-record message forms:

- `capability-offer` with contract identity, Epoch, capability set,
  SourceBinding, source revision, revision `0`, digest `none`, and no Preview;
- `preview-snapshot` with the same identity fields plus one immutable fixture
  projection, its Preview revision, and its content digest.

Unknown or missing keys fail closed. Capability names are versioned and
canonical. Unknown capabilities are invalid; a missing required capability is
degraded. The Runtime cannot send `connectionState`, reject reasons, commands,
callbacks, object references, or free authority. `connectionState` is derived
only by the shell state machine.

Required capabilities:

```text
ordered-preview-revisions.v1
preview.read.v1
source-binding.v1
```

The `fnv1a32` content digest is a deterministic fixture identity check for this
spike. It is not a cryptographic security or performance claim.

## State machine and adoption rules

| Current state / event | Result | Adoption |
| --- | --- | --- |
| `disconnected` + explicit Connect | `negotiating`, then `ready`, `degraded`, or `invalid` | none |
| unknown Contract ID/version or message shape | `invalid` | reject |
| required capability missing | `degraded` | reject, no fallback |
| exact next Preview revision | `ready` | recursively frozen copy |
| duplicate revision | `stale` | reject |
| lower revision | `stale` | reject |
| revision gap | `stale` | reject, never buffer |
| SourceBinding mismatch | `invalid` | reject |
| Runtime Session Epoch mismatch | `invalid` | reject |
| explicit Disconnect | `disconnected` | retain only last accepted Preview as frozen/stale |
| explicit reconnect with retained Preview | `ready`, Preview remains frozen/stale | no fresh adoption yet |
| Runtime restart | `invalid` with new Epoch | clear old Preview and binding |
| explicit Connect after restart | fresh negotiation | no Preview until new `p1` |

There is no retry timer and no automatic reconnection. A later valid next
revision can recover a stale state, but a rejected gap is not remembered or
adopted after the missing revision arrives. A Runtime restart must advance the
deterministic Epoch by exactly one. The shell retains that new expected Epoch;
an old capability offer cannot roll it back or make an old Preview adoptable.
An accepted reconnect can restore the binding, but it does not prove Preview
freshness: a retained projection stays visibly frozen/stale until the exact
next Preview revision is accepted.

## Authority boundary

`PreviewBridgeHarness` owns only its deterministic Runtime mock and bridge
state. It has no reference to `MockAuthoringSession`, Three.js, the viewport,
or committed fixture clones. Bridge UI refreshes only the Hybrid diagnostic
panel and a text-only Runtime Preview projection badge. It never calls
`prepareTranslation`, `commitPreview`, `undo`, `redo`, or
`viewport.updateEntity`.

The existing G03A authoring mock remains interactive and intentionally shows
its separate `r12 / p0` footer. G03B E2E asserts that this value and the
Inspector fixture remain unchanged when a Runtime Preview is adopted.

No controller is attached to `window` or `globalThis`; there is no TestBridge,
CustomEvent, query fault-injection route, `postMessage`, storage,
BroadcastChannel, fetch, WebSocket, or product service.

## Verification and evidence

Unit coverage includes negotiation, version mismatch, degraded capability,
SourceBinding mismatch, Epoch mismatch, duplicate, stale, out-of-order, gap,
Disconnect, restart, committed-fixture immutability, recursive freezing,
closed-message rejection, digest rejection, and deterministic replay.

Browser E2E drives visible controls on `/?topology=hybrid`, checks keyboard
activation, adopts and rejects revisions, verifies Disconnect and restart, and
keeps Developer and Embedded green. It records Console, page, request, and HTTP
errors, and independently rejects any non-local HTTP(S) request.

The G03B evidence package contains four 1920×1080, DPR 1 captures:

```text
connected-ready
stale-revision-rejected
disconnected-frozen-preview
runtime-restart-new-epoch
```

Hashes prove file identity only. There is no timing or performance claim. The
historical `evidence/g03a/**` package remains byte-identical and is not
regenerated by the G03B evidence command.

## Open boundaries

- A real transport and its security model are unimplemented and unauthorized.
- Product capability discovery and product content schemas are unimplemented.
- Disconnect recovery policy beyond explicit manual Connect is undecided.
- Visual quality remains pending the Owner review in
  `evidence/g03b/HUMAN_VISUAL_REVIEW.md`.
- No product architecture choice follows automatically from this spike.
