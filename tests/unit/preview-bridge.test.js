import { describe, expect, it } from "vitest";
import { FIXTURE_ENTITIES } from "../../src/domain/fixture.js";
import { MockAuthoringSession } from "../../src/domain/mockAuthoringSession.js";
import {
  DeterministicMockPreviewRuntime,
  PreviewBridgeHarness,
  ReadOnlyPreviewBridgeSession,
} from "../../src/domain/mockPreviewBridge.js";
import {
  PREVIEW_BRIDGE_V1,
  PREVIEW_SOURCE_BINDING,
  PREVIEW_SOURCE_REVISION,
  assertPreviewBridgeEnvelope,
  deepClone,
} from "../../src/domain/previewBridgeContract.js";

function createConnectedHarness() {
  const harness = new PreviewBridgeHarness();
  expect(harness.connect()).toMatchObject({ accepted: true, connectionState: "ready" });
  return harness;
}

function expectDeepFrozen(value) {
  if (!value || typeof value !== "object") return;
  expect(Object.isFrozen(value)).toBe(true);
  for (const nested of Object.values(value)) expectDeepFrozen(nested);
}

describe("G03B PreviewBridgeStateV1", () => {
  it("negotiates the exact v1 contract and full read-only capability set", () => {
    const harness = new PreviewBridgeHarness();
    expect(harness.getState()).toMatchObject({
      contractId: "hestia.read-only-preview-bridge",
      contractVersion: "1.0.0",
      connectionState: "disconnected",
      runtimeSessionEpoch: "runtime-epoch-0001",
      sourceBinding: PREVIEW_SOURCE_BINDING,
      sourceRevision: PREVIEW_SOURCE_REVISION,
      lastAcceptedPreviewRevision: null,
      contentDigest: "none",
    });

    harness.connect();
    const state = harness.getState();
    expect(state.connectionState).toBe("ready");
    expect(state.activeRuntimeSessionEpoch).toBe("runtime-epoch-0001");
    expect(state.capabilitySet).toEqual(PREVIEW_BRIDGE_V1.requiredCapabilities);
    expect(state.capabilityAvailability.every(({ available }) => available)).toBe(true);
    expect(state.lastAcceptedPreview).toBeNull();
    expect(state.transitionLog.map(({ state: transitionState }) => transitionState)).toEqual([
      "disconnected",
      "negotiating",
      "ready",
    ]);
    expectDeepFrozen(state);
  });

  it("fails closed for unknown Contract versions in negotiation and Preview", () => {
    const runtime = new DeterministicMockPreviewRuntime();
    const bridge = new ReadOnlyPreviewBridgeSession({
      runtimeSessionEpochHint: runtime.runtimeSessionEpoch,
    });

    expect(bridge.negotiate(runtime.createOffer({ contractVersion: "2.0.0" }))).toMatchObject({
      accepted: false,
      connectionState: "invalid",
      reason: "CONTRACT_VERSION_UNSUPPORTED:2.0.0",
    });

    expect(bridge.negotiate(runtime.createOffer()).accepted).toBe(true);
    const previewV2 = { ...deepClone(runtime.createNextPreview()), contractVersion: "2.0.0" };
    expect(bridge.acceptPreview(previewV2)).toMatchObject({
      accepted: false,
      connectionState: "invalid",
      reason: "CONTRACT_VERSION_UNSUPPORTED:2.0.0",
    });
    expect(bridge.getState().lastAcceptedPreview).toBeNull();
  });

  it("enters degraded without a silent fallback when a required capability is missing", () => {
    const harness = new PreviewBridgeHarness();
    expect(harness.negotiateDegradedCapabilitySet()).toMatchObject({
      accepted: false,
      connectionState: "degraded",
      reason: "MISSING_CAPABILITY:preview.read.v1",
    });
    const state = harness.getState();
    expect(state.activeRuntimeSessionEpoch).toBeNull();
    expect(
      state.capabilityAvailability.find(
        ({ capability }) => capability === "preview.read.v1",
      ),
    ).toEqual({ capability: "preview.read.v1", available: false });
    expect(state.lastAcceptedPreviewRevision).toBeNull();
  });

  it("rejects a SourceBinding mismatch without replacing the accepted Preview", () => {
    const harness = createConnectedHarness();
    harness.deliverNextValidPreview();
    const accepted = harness.getState().lastAcceptedPreview;

    expect(harness.deliverWrongSourcePreview()).toMatchObject({
      accepted: false,
      connectionState: "invalid",
      reason: "SOURCE_BINDING_MISMATCH",
    });
    expect(harness.getState().lastAcceptedPreview).toEqual(accepted);
    expect(harness.getState().lastAcceptedPreviewRevision).toBe(1);
  });

  it("rejects a Runtime Session Epoch mismatch without adoption", () => {
    const harness = createConnectedHarness();
    harness.deliverNextValidPreview();

    expect(harness.deliverWrongEpochPreview()).toMatchObject({
      accepted: false,
      connectionState: "invalid",
      reason: "SESSION_EPOCH_MISMATCH",
    });
    expect(harness.getState().lastAcceptedPreviewRevision).toBe(1);
  });

  it("rejects a duplicate Preview revision as stale", () => {
    const harness = createConnectedHarness();
    harness.deliverNextValidPreview();

    expect(harness.deliverDuplicatePreview()).toMatchObject({
      accepted: false,
      connectionState: "stale",
      reason: "DUPLICATE_PREVIEW_REVISION:p1",
    });
    expect(harness.getState().lastAcceptedPreviewRevision).toBe(1);
  });

  it("rejects a lower stale revision and preserves the newest accepted snapshot", () => {
    const runtime = new DeterministicMockPreviewRuntime();
    const bridge = new ReadOnlyPreviewBridgeSession({
      runtimeSessionEpochHint: runtime.runtimeSessionEpoch,
    });
    bridge.negotiate(runtime.createOffer());
    const first = runtime.createNextPreview();
    bridge.acceptPreview(first);
    bridge.acceptPreview(runtime.createNextPreview());

    expect(bridge.acceptPreview(first)).toMatchObject({
      accepted: false,
      connectionState: "stale",
      reason: "OUT_OF_ORDER_PREVIEW_REVISION:last=p2,received=p1",
    });
    expect(bridge.getState().lastAcceptedPreviewRevision).toBe(2);
  });

  it("makes out-of-order and revision gaps visible and never buffers them", () => {
    const harness = createConnectedHarness();
    harness.deliverNextValidPreview();

    expect(harness.deliverOutOfOrderPreview()).toMatchObject({
      accepted: false,
      connectionState: "stale",
      reason: "OUT_OF_ORDER_PREVIEW_REVISION:last=p1,received=p0",
    });
    expect(harness.deliverGapPreview()).toMatchObject({
      accepted: false,
      connectionState: "stale",
      reason: "PREVIEW_REVISION_GAP:expected=p2,received=p3",
    });
    expect(harness.getState().lastAcceptedPreviewRevision).toBe(1);

    expect(harness.deliverNextValidPreview()).toMatchObject({
      accepted: true,
      connectionState: "ready",
      reason: "NONE",
    });
    expect(harness.getState().lastAcceptedPreviewRevision).toBe(2);
    expect(harness.getState().runtimePreviewRevision).toBe(2);
  });

  it("freezes only the last accepted Preview on Disconnect and never reconnects silently", () => {
    const harness = createConnectedHarness();
    harness.deliverNextValidPreview();
    const accepted = harness.getState().lastAcceptedPreview;

    expect(harness.disconnect()).toMatchObject({
      accepted: true,
      connectionState: "disconnected",
      reason: "DISCONNECTED_PREVIEW_FROZEN",
    });
    const disconnected = harness.getState();
    expect(disconnected.frozenPreview).toBe(true);
    expect(disconnected.lastAcceptedPreview).toEqual(accepted);
    expect(disconnected.activeRuntimeSessionEpoch).toBeNull();

    expect(harness.bridge.acceptPreview(harness.runtime.createNextPreview()).accepted).toBe(false);
    expect(harness.getState()).toMatchObject({
      connectionState: "disconnected",
      lastAcceptedPreviewRevision: 1,
      staleOrRejectReason: "DISCONNECTED_PREVIEW_FROZEN",
    });
  });

  it("keeps a retained Preview visibly frozen after reconnect until fresh adoption", () => {
    const harness = createConnectedHarness();
    harness.deliverNextValidPreview();
    harness.disconnect();
    const missedPreview = harness.runtime.createNextPreview();
    expect(harness.bridge.acceptPreview(missedPreview).accepted).toBe(false);

    expect(harness.connect()).toMatchObject({
      accepted: true,
      connectionState: "ready",
      reason: "NEGOTIATED_PREVIEW_AWAITS_FRESH_REVISION",
    });
    expect(harness.getState()).toMatchObject({
      activeRuntimeSessionEpoch: "runtime-epoch-0001",
      lastAcceptedPreviewRevision: 1,
      runtimePreviewRevision: 2,
      frozenPreview: true,
      staleOrRejectReason: "NEGOTIATED_PREVIEW_AWAITS_FRESH_REVISION",
    });

    expect(harness.deliverNextValidPreview()).toMatchObject({
      accepted: false,
      connectionState: "stale",
      reason: "PREVIEW_REVISION_GAP:expected=p2,received=p3",
    });
    expect(harness.getState()).toMatchObject({
      lastAcceptedPreviewRevision: 1,
      frozenPreview: true,
    });
  });

  it("invalidates old Preview data on Runtime restart and requires a fresh binding", () => {
    const harness = createConnectedHarness();
    const oldPreview = harness.runtime.createNextPreview();
    harness.bridge.acceptPreview(oldPreview);

    expect(harness.restartMockRuntime()).toMatchObject({
      accepted: true,
      connectionState: "invalid",
      reason: "RUNTIME_RESTART_REQUIRES_FRESH_BINDING",
    });
    expect(harness.getState()).toMatchObject({
      runtimeSessionEpoch: "runtime-epoch-0002",
      activeRuntimeSessionEpoch: null,
      lastAcceptedPreviewRevision: null,
      lastAcceptedPreview: null,
      frozenPreview: false,
    });
    expect(harness.bridge.acceptPreview(oldPreview).accepted).toBe(false);
    expect(harness.getState().connectionState).toBe("invalid");

    expect(harness.connect().accepted).toBe(true);
    expect(harness.deliverNextValidPreview().accepted).toBe(true);
    expect(harness.getState()).toMatchObject({
      connectionState: "ready",
      activeRuntimeSessionEpoch: "runtime-epoch-0002",
      lastAcceptedPreviewRevision: 1,
    });
  });

  it("rejects an old Epoch offer and old Preview after Runtime restart", () => {
    const harness = new PreviewBridgeHarness();
    const oldOffer = harness.runtime.createOffer();
    const oldPreview = harness.runtime.createNextPreview();
    expect(harness.bridge.negotiate(oldOffer).accepted).toBe(true);
    expect(harness.bridge.acceptPreview(oldPreview).accepted).toBe(true);

    harness.restartMockRuntime();
    expect(harness.bridge.negotiate(oldOffer)).toMatchObject({
      accepted: false,
      connectionState: "invalid",
      reason:
        "SESSION_EPOCH_MISMATCH:expected=runtime-epoch-0002,received=runtime-epoch-0001",
    });
    expect(harness.getState()).toMatchObject({
      runtimeSessionEpoch: "runtime-epoch-0002",
      activeRuntimeSessionEpoch: null,
      capabilitySet: [],
      lastAcceptedPreview: null,
    });
    expect(harness.bridge.acceptPreview(oldPreview).accepted).toBe(false);

    expect(harness.connect().accepted).toBe(true);
    expect(harness.deliverNextValidPreview().accepted).toBe(true);
    expect(harness.getState()).toMatchObject({
      connectionState: "ready",
      activeRuntimeSessionEpoch: "runtime-epoch-0002",
      lastAcceptedPreviewRevision: 1,
    });
  });

  it("rejects same, lower, or skipped Epoch values as Runtime restarts", () => {
    const bridge = new ReadOnlyPreviewBridgeSession({
      runtimeSessionEpochHint: "runtime-epoch-0001",
    });

    expect(() => bridge.invalidateForRuntimeRestart("runtime-epoch-0001")).toThrow(
      /advance exactly once to runtime-epoch-0002/,
    );
    expect(() => bridge.invalidateForRuntimeRestart("runtime-epoch-0000")).toThrow(
      /advance exactly once to runtime-epoch-0002/,
    );
    expect(() => bridge.invalidateForRuntimeRestart("runtime-epoch-0003")).toThrow(
      /advance exactly once to runtime-epoch-0002/,
    );
    expect(bridge.getState()).toMatchObject({
      connectionState: "disconnected",
      runtimeSessionEpoch: "runtime-epoch-0001",
      activeRuntimeSessionEpoch: null,
    });

    expect(bridge.invalidateForRuntimeRestart("runtime-epoch-0002")).toMatchObject({
      accepted: true,
      connectionState: "invalid",
      reason: "RUNTIME_RESTART_REQUIRES_FRESH_BINDING",
    });
  });

  it("never mutates the committed fixture or the independent authoring mock", () => {
    const fixtureBefore = JSON.stringify(FIXTURE_ENTITIES);
    const authoring = new MockAuthoringSession();
    const authoringBefore = JSON.stringify({
      state: authoring.getState(),
      entities: authoring.getEntities(),
    });
    const harness = createConnectedHarness();

    harness.deliverNextValidPreview();
    harness.deliverDuplicatePreview();
    harness.deliverNextValidPreview();
    harness.deliverWrongSourcePreview();
    harness.connect();
    harness.deliverWrongEpochPreview();
    harness.connect();
    harness.disconnect();
    harness.restartMockRuntime();
    harness.connect();
    harness.deliverNextValidPreview();

    expect(JSON.stringify(FIXTURE_ENTITIES)).toBe(fixtureBefore);
    expect(
      JSON.stringify({ state: authoring.getState(), entities: authoring.getEntities() }),
    ).toBe(authoringBefore);
    expectDeepFrozen(harness.getState().lastAcceptedPreview);
  });

  it("replays the same action sequence into byte-identical frozen state", () => {
    const replay = () => {
      const harness = new PreviewBridgeHarness();
      harness.connect();
      harness.deliverNextValidPreview();
      harness.deliverDuplicatePreview();
      harness.deliverNextValidPreview();
      harness.deliverWrongSourcePreview();
      harness.connect();
      harness.restartMockRuntime();
      harness.connect();
      harness.deliverNextValidPreview();
      harness.disconnect();
      return harness.getState();
    };

    const first = replay();
    const second = replay();
    expect(second).toStrictEqual(first);
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
    expectDeepFrozen(first);
  });
});

describe("PreviewBridgeEnvelopeV1 closure", () => {
  it("rejects unknown fields, including Runtime-owned connectionState", () => {
    const runtime = new DeterministicMockPreviewRuntime();
    const offerWithAuthorityLeak = {
      ...deepClone(runtime.createOffer()),
      connectionState: "ready",
    };
    expect(() => assertPreviewBridgeEnvelope(offerWithAuthorityLeak)).toThrow(
      /fields must be exactly/,
    );
  });

  it("rejects a corrupted content digest", () => {
    const runtime = new DeterministicMockPreviewRuntime();
    const corrupted = {
      ...deepClone(runtime.createNextPreview()),
      contentDigest: "fnv1a32:00000000",
    };
    expect(() => assertPreviewBridgeEnvelope(corrupted)).toThrow(
      /contentDigest does not match/,
    );
  });
});
