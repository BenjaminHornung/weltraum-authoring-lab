import { FIXTURE_ENTITIES } from "./fixture.js";
import {
  PREVIEW_BRIDGE_V1,
  PREVIEW_SOURCE_BINDING,
  PREVIEW_SOURCE_REVISION,
  PreviewContractError,
  assertPreviewBridgeEnvelope,
  createCapabilityOffer,
  createPreviewEnvelope,
  deepClone,
  deepFreeze,
  sourceBindingsEqual,
} from "./previewBridgeContract.js";

const WRONG_SOURCE_BINDING = deepFreeze({
  fixtureId: "foreign-preview-fixture",
  fixtureVersion: "1.0.0",
  rootStableId: "scene:foreign-outpost",
});

function epochLabel(sequence) {
  return `runtime-epoch-${String(sequence).padStart(4, "0")}`;
}

function parseEpochSequence(runtimeSessionEpoch) {
  if (!/^runtime-epoch-[0-9]{4}$/.test(runtimeSessionEpoch)) {
    throw new TypeError("Runtime Session Epoch is invalid");
  }
  return Number(runtimeSessionEpoch.slice(-4));
}

function createProjection(previewRevision, sourceBinding = PREVIEW_SOURCE_BINDING) {
  const focusIndex = Math.max(0, previewRevision - 1) % FIXTURE_ENTITIES.length;
  return {
    projectionRevision: previewRevision,
    sceneStableId: sourceBinding.rootStableId,
    focusStableId: FIXTURE_ENTITIES[focusIndex].stableId,
    entities: FIXTURE_ENTITIES.map((entity) => ({
      stableId: entity.stableId,
      position: {
        x: entity.position.x,
        y: entity.position.y,
        z: entity.position.z,
      },
    })),
  };
}

function missingCapabilities(capabilitySet) {
  return PREVIEW_BRIDGE_V1.requiredCapabilities.filter(
    (capability) => !capabilitySet.includes(capability),
  );
}

function unknownCapabilities(capabilitySet) {
  return capabilitySet.filter(
    (capability) => !PREVIEW_BRIDGE_V1.requiredCapabilities.includes(capability),
  );
}

function capabilitiesEqual(left, right) {
  return (
    left.length === right.length &&
    left.every((capability, index) => capability === right[index])
  );
}

export class DeterministicMockPreviewRuntime {
  constructor() {
    this.epochSequence = 1;
    this.previewRevision = 0;
    this.lastPreview = null;
  }

  get runtimeSessionEpoch() {
    return epochLabel(this.epochSequence);
  }

  createOffer({ degraded = false, contractVersion } = {}) {
    const capabilitySet = degraded
      ? PREVIEW_BRIDGE_V1.requiredCapabilities.filter(
          (capability) => capability !== "preview.read.v1",
        )
      : PREVIEW_BRIDGE_V1.requiredCapabilities;
    return createCapabilityOffer({
      runtimeSessionEpoch: this.runtimeSessionEpoch,
      capabilitySet,
      contractVersion,
    });
  }

  createNextPreview() {
    this.previewRevision += 1;
    this.lastPreview = createPreviewEnvelope({
      runtimeSessionEpoch: this.runtimeSessionEpoch,
      previewRevision: this.previewRevision,
      preview: createProjection(this.previewRevision),
    });
    return this.lastPreview;
  }

  createDuplicatePreview() {
    if (!this.lastPreview) throw new RangeError("No mock Preview exists to duplicate");
    return this.lastPreview;
  }

  createOutOfOrderPreview() {
    if (!this.lastPreview) throw new RangeError("No mock Preview exists to reorder");
    const previewRevision = Math.max(0, this.previewRevision - 1);
    return createPreviewEnvelope({
      runtimeSessionEpoch: this.runtimeSessionEpoch,
      previewRevision,
      preview: createProjection(previewRevision),
    });
  }

  createGapPreview() {
    const previewRevision = this.previewRevision + 2;
    return createPreviewEnvelope({
      runtimeSessionEpoch: this.runtimeSessionEpoch,
      previewRevision,
      preview: createProjection(previewRevision),
    });
  }

  createWrongSourcePreview() {
    const previewRevision = this.previewRevision + 1;
    return createPreviewEnvelope({
      runtimeSessionEpoch: this.runtimeSessionEpoch,
      sourceBinding: WRONG_SOURCE_BINDING,
      previewRevision,
      preview: createProjection(previewRevision, WRONG_SOURCE_BINDING),
    });
  }

  createWrongEpochPreview() {
    const previewRevision = this.previewRevision + 1;
    return createPreviewEnvelope({
      runtimeSessionEpoch: "runtime-epoch-9001",
      previewRevision,
      preview: createProjection(previewRevision),
    });
  }

  restart() {
    this.epochSequence += 1;
    this.previewRevision = 0;
    this.lastPreview = null;
    return this.runtimeSessionEpoch;
  }

  getState() {
    return deepFreeze({
      runtimeSessionEpoch: this.runtimeSessionEpoch,
      previewRevision: this.previewRevision,
      hasPreview: this.lastPreview !== null,
    });
  }
}

export class ReadOnlyPreviewBridgeSession {
  constructor({ runtimeSessionEpochHint = null } = {}) {
    if (runtimeSessionEpochHint !== null) parseEpochSequence(runtimeSessionEpochHint);
    this.connectionState = "disconnected";
    this.runtimeSessionEpoch = runtimeSessionEpochHint;
    this.expectedRuntimeSessionEpoch = runtimeSessionEpochHint;
    this.activeRuntimeSessionEpoch = null;
    this.capabilitySet = [];
    this.lastAcceptedPreview = null;
    this.frozenPreview = false;
    this.staleOrRejectReason = "NOT_CONNECTED";
    this.transitionSequence = 0;
    this.transitionLog = [
      deepFreeze({ sequence: 0, state: "disconnected", event: "SESSION_CREATED" }),
    ];
  }

  transition(state, event, staleOrRejectReason = "NONE") {
    if (!PREVIEW_BRIDGE_V1.connectionStates.includes(state)) {
      throw new RangeError(`Unknown Preview Bridge state: ${state}`);
    }
    this.transitionSequence += 1;
    this.connectionState = state;
    this.staleOrRejectReason = staleOrRejectReason;
    this.transitionLog.push(
      deepFreeze({ sequence: this.transitionSequence, state, event }),
    );
  }

  result(accepted) {
    return deepFreeze({
      accepted,
      connectionState: this.connectionState,
      reason: this.staleOrRejectReason,
    });
  }

  invalidateEnvelope(error) {
    const code = error instanceof PreviewContractError ? error.code : "INVALID_ENVELOPE";
    this.transition("invalid", "ENVELOPE_REJECTED", `INVALID_ENVELOPE:${code}`);
    return this.result(false);
  }

  negotiate(offer) {
    this.transition("negotiating", "NEGOTIATION_STARTED");
    try {
      assertPreviewBridgeEnvelope(offer);
    } catch (error) {
      return this.invalidateEnvelope(error);
    }

    if (offer.contractId !== PREVIEW_BRIDGE_V1.contractId) {
      this.transition("invalid", "CONTRACT_ID_REJECTED", "CONTRACT_ID_UNSUPPORTED");
      return this.result(false);
    }
    if (offer.contractVersion !== PREVIEW_BRIDGE_V1.contractVersion) {
      this.transition(
        "invalid",
        "CONTRACT_VERSION_REJECTED",
        `CONTRACT_VERSION_UNSUPPORTED:${offer.contractVersion}`,
      );
      return this.result(false);
    }
    if (offer.messageKind !== "capability-offer") {
      this.transition("invalid", "MESSAGE_KIND_REJECTED", "CAPABILITY_OFFER_REQUIRED");
      return this.result(false);
    }
    const unknown = unknownCapabilities(offer.capabilitySet);
    if (unknown.length) {
      this.transition("invalid", "CAPABILITY_REJECTED", `UNKNOWN_CAPABILITY:${unknown[0]}`);
      return this.result(false);
    }
    if (!sourceBindingsEqual(offer.sourceBinding, PREVIEW_SOURCE_BINDING)) {
      this.transition("invalid", "SOURCE_BINDING_REJECTED", "SOURCE_BINDING_MISMATCH");
      return this.result(false);
    }
    if (offer.sourceRevision !== PREVIEW_SOURCE_REVISION) {
      this.transition("invalid", "SOURCE_REVISION_REJECTED", "SOURCE_REVISION_MISMATCH");
      return this.result(false);
    }
    if (
      this.expectedRuntimeSessionEpoch !== null &&
      offer.runtimeSessionEpoch !== this.expectedRuntimeSessionEpoch
    ) {
      this.transition(
        "invalid",
        "NEGOTIATION_SESSION_EPOCH_REJECTED",
        `SESSION_EPOCH_MISMATCH:expected=${this.expectedRuntimeSessionEpoch},received=${offer.runtimeSessionEpoch}`,
      );
      return this.result(false);
    }

    if (this.expectedRuntimeSessionEpoch === null) {
      this.expectedRuntimeSessionEpoch = offer.runtimeSessionEpoch;
      this.runtimeSessionEpoch = offer.runtimeSessionEpoch;
    }
    this.capabilitySet = [...offer.capabilitySet];

    const missing = missingCapabilities(offer.capabilitySet);
    if (missing.length) {
      this.activeRuntimeSessionEpoch = null;
      this.frozenPreview = this.lastAcceptedPreview !== null;
      this.transition("degraded", "CAPABILITY_SET_DEGRADED", `MISSING_CAPABILITY:${missing[0]}`);
      return this.result(false);
    }

    if (
      this.activeRuntimeSessionEpoch !== null &&
      this.activeRuntimeSessionEpoch !== offer.runtimeSessionEpoch
    ) {
      this.lastAcceptedPreview = null;
    }
    this.activeRuntimeSessionEpoch = offer.runtimeSessionEpoch;
    if (this.lastAcceptedPreview !== null) {
      this.frozenPreview = true;
      this.transition(
        "ready",
        "NEGOTIATION_ACCEPTED_WITH_RETAINED_PREVIEW",
        "NEGOTIATED_PREVIEW_AWAITS_FRESH_REVISION",
      );
    } else {
      this.frozenPreview = false;
      this.transition("ready", "NEGOTIATION_ACCEPTED");
    }
    return this.result(true);
  }

  acceptPreview(envelope) {
    if (
      this.activeRuntimeSessionEpoch === null ||
      !["ready", "stale"].includes(this.connectionState)
    ) {
      return this.result(false);
    }

    try {
      assertPreviewBridgeEnvelope(envelope);
    } catch (error) {
      return this.invalidateEnvelope(error);
    }

    if (envelope.contractId !== PREVIEW_BRIDGE_V1.contractId) {
      this.transition("invalid", "CONTRACT_ID_REJECTED", "CONTRACT_ID_UNSUPPORTED");
      return this.result(false);
    }
    if (envelope.contractVersion !== PREVIEW_BRIDGE_V1.contractVersion) {
      this.transition(
        "invalid",
        "CONTRACT_VERSION_REJECTED",
        `CONTRACT_VERSION_UNSUPPORTED:${envelope.contractVersion}`,
      );
      return this.result(false);
    }
    if (envelope.messageKind !== "preview-snapshot") {
      this.transition("invalid", "MESSAGE_KIND_REJECTED", "PREVIEW_SNAPSHOT_REQUIRED");
      return this.result(false);
    }

    const missing = missingCapabilities(envelope.capabilitySet);
    if (missing.length) {
      this.activeRuntimeSessionEpoch = null;
      this.transition("degraded", "CAPABILITY_SET_DEGRADED", `MISSING_CAPABILITY:${missing[0]}`);
      return this.result(false);
    }
    if (
      unknownCapabilities(envelope.capabilitySet).length ||
      !capabilitiesEqual(envelope.capabilitySet, this.capabilitySet)
    ) {
      this.transition("invalid", "CAPABILITY_SET_CHANGED", "CAPABILITY_SET_MISMATCH");
      return this.result(false);
    }
    if (!sourceBindingsEqual(envelope.sourceBinding, PREVIEW_SOURCE_BINDING)) {
      this.transition("invalid", "SOURCE_BINDING_REJECTED", "SOURCE_BINDING_MISMATCH");
      return this.result(false);
    }
    if (envelope.sourceRevision !== PREVIEW_SOURCE_REVISION) {
      this.transition("invalid", "SOURCE_REVISION_REJECTED", "SOURCE_REVISION_MISMATCH");
      return this.result(false);
    }
    if (envelope.runtimeSessionEpoch !== this.activeRuntimeSessionEpoch) {
      this.transition("invalid", "SESSION_EPOCH_REJECTED", "SESSION_EPOCH_MISMATCH");
      return this.result(false);
    }

    const lastRevision = this.lastAcceptedPreview?.previewRevision ?? 0;
    if (envelope.previewRevision === lastRevision) {
      this.transition(
        "stale",
        "DUPLICATE_PREVIEW_REJECTED",
        `DUPLICATE_PREVIEW_REVISION:p${envelope.previewRevision}`,
      );
      return this.result(false);
    }
    if (envelope.previewRevision < lastRevision) {
      this.transition(
        "stale",
        "OUT_OF_ORDER_PREVIEW_REJECTED",
        `OUT_OF_ORDER_PREVIEW_REVISION:last=p${lastRevision},received=p${envelope.previewRevision}`,
      );
      return this.result(false);
    }
    if (envelope.previewRevision > lastRevision + 1) {
      this.transition(
        "stale",
        "PREVIEW_REVISION_GAP_REJECTED",
        `PREVIEW_REVISION_GAP:expected=p${lastRevision + 1},received=p${envelope.previewRevision}`,
      );
      return this.result(false);
    }

    this.lastAcceptedPreview = deepFreeze(deepClone(envelope));
    this.frozenPreview = false;
    this.transition("ready", `PREVIEW_ACCEPTED:p${envelope.previewRevision}`);
    return this.result(true);
  }

  disconnect() {
    this.activeRuntimeSessionEpoch = null;
    this.frozenPreview = this.lastAcceptedPreview !== null;
    this.transition(
      "disconnected",
      "DISCONNECTED_MANUALLY",
      this.frozenPreview ? "DISCONNECTED_PREVIEW_FROZEN" : "DISCONNECTED_NO_PREVIEW",
    );
    return this.result(true);
  }

  invalidateForRuntimeRestart(runtimeSessionEpoch) {
    const nextSequence = parseEpochSequence(runtimeSessionEpoch);
    if (this.expectedRuntimeSessionEpoch !== null) {
      const expectedNextSequence =
        parseEpochSequence(this.expectedRuntimeSessionEpoch) + 1;
      if (nextSequence !== expectedNextSequence) {
        throw new RangeError(
          `Runtime restart Epoch must advance exactly once to ${epochLabel(expectedNextSequence)}`,
        );
      }
    }
    this.runtimeSessionEpoch = runtimeSessionEpoch;
    this.expectedRuntimeSessionEpoch = runtimeSessionEpoch;
    this.activeRuntimeSessionEpoch = null;
    this.capabilitySet = [];
    this.lastAcceptedPreview = null;
    this.frozenPreview = false;
    this.transition(
      "invalid",
      "RUNTIME_RESTARTED",
      "RUNTIME_RESTART_REQUIRES_FRESH_BINDING",
    );
    return this.result(true);
  }

  getState() {
    const available = new Set(this.capabilitySet);
    return deepFreeze({
      contractId: PREVIEW_BRIDGE_V1.contractId,
      contractVersion: PREVIEW_BRIDGE_V1.contractVersion,
      connectionState: this.connectionState,
      runtimeSessionEpoch: this.runtimeSessionEpoch,
      activeRuntimeSessionEpoch: this.activeRuntimeSessionEpoch,
      capabilitySet: [...this.capabilitySet],
      capabilityAvailability: PREVIEW_BRIDGE_V1.requiredCapabilities.map((capability) => ({
        capability,
        available: available.has(capability),
      })),
      sourceBinding: deepClone(PREVIEW_SOURCE_BINDING),
      sourceRevision: PREVIEW_SOURCE_REVISION,
      previewRevision: this.lastAcceptedPreview?.previewRevision ?? null,
      lastAcceptedPreviewRevision: this.lastAcceptedPreview?.previewRevision ?? null,
      contentDigest: this.lastAcceptedPreview?.contentDigest ?? "none",
      frozenPreview: this.frozenPreview,
      staleOrRejectReason: this.staleOrRejectReason,
      lastAcceptedPreview: this.lastAcceptedPreview
        ? deepClone(this.lastAcceptedPreview)
        : null,
      transitionSequence: this.transitionSequence,
      transitionLog: this.transitionLog.map(deepClone),
    });
  }
}

export class PreviewBridgeHarness {
  constructor() {
    this.runtime = new DeterministicMockPreviewRuntime();
    this.bridge = new ReadOnlyPreviewBridgeSession({
      runtimeSessionEpochHint: this.runtime.runtimeSessionEpoch,
    });
  }

  connect() {
    return this.bridge.negotiate(this.runtime.createOffer());
  }

  negotiateDegradedCapabilitySet() {
    return this.bridge.negotiate(this.runtime.createOffer({ degraded: true }));
  }

  deliverNextValidPreview() {
    return this.bridge.acceptPreview(this.runtime.createNextPreview());
  }

  deliverDuplicatePreview() {
    return this.bridge.acceptPreview(this.runtime.createDuplicatePreview());
  }

  deliverOutOfOrderPreview() {
    return this.bridge.acceptPreview(this.runtime.createOutOfOrderPreview());
  }

  deliverGapPreview() {
    return this.bridge.acceptPreview(this.runtime.createGapPreview());
  }

  deliverWrongSourcePreview() {
    return this.bridge.acceptPreview(this.runtime.createWrongSourcePreview());
  }

  deliverWrongEpochPreview() {
    return this.bridge.acceptPreview(this.runtime.createWrongEpochPreview());
  }

  disconnect() {
    return this.bridge.disconnect();
  }

  restartMockRuntime() {
    const runtimeSessionEpoch = this.runtime.restart();
    return this.bridge.invalidateForRuntimeRestart(runtimeSessionEpoch);
  }

  getState() {
    const bridgeState = this.bridge.getState();
    const runtimeState = this.runtime.getState();
    return deepFreeze({
      ...deepClone(bridgeState),
      runtimePreviewRevision: runtimeState.previewRevision,
      runtimeHasPreview: runtimeState.hasPreview,
    });
  }
}
