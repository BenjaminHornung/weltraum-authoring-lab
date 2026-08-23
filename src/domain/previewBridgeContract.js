import { assertRevision, assertStableId } from "./contracts.js";
import { FIXTURE_ENTITIES, FIXTURE_META, FIXTURE_ROOT } from "./fixture.js";

export const PREVIEW_BRIDGE_V1 = Object.freeze({
  contractId: "hestia.read-only-preview-bridge",
  contractVersion: "1.0.0",
  connectionStates: Object.freeze([
    "disconnected",
    "negotiating",
    "ready",
    "degraded",
    "stale",
    "invalid",
  ]),
  requiredCapabilities: Object.freeze([
    "ordered-preview-revisions.v1",
    "preview.read.v1",
    "source-binding.v1",
  ]),
});

export const PREVIEW_SOURCE_BINDING = deepFreeze({
  fixtureId: FIXTURE_META.fixtureId,
  fixtureVersion: FIXTURE_META.fixtureVersion,
  rootStableId: FIXTURE_ROOT.stableId,
});

export const PREVIEW_SOURCE_REVISION = 12;

const ENVELOPE_KEYS = Object.freeze([
  "capabilitySet",
  "contentDigest",
  "contractId",
  "contractVersion",
  "messageKind",
  "preview",
  "previewRevision",
  "runtimeSessionEpoch",
  "sourceBinding",
  "sourceRevision",
]);

const SOURCE_BINDING_KEYS = Object.freeze([
  "fixtureId",
  "fixtureVersion",
  "rootStableId",
]);

const PREVIEW_KEYS = Object.freeze([
  "entities",
  "focusStableId",
  "projectionRevision",
  "sceneStableId",
]);

const ENTITY_KEYS = Object.freeze(["position", "stableId"]);
const POSITION_KEYS = Object.freeze(["x", "y", "z"]);

export class PreviewContractError extends TypeError {
  constructor(code, message) {
    super(message);
    this.name = "PreviewContractError";
    this.code = code;
  }
}

function fail(code, message) {
  throw new PreviewContractError(code, message);
}

function assertPlainObject(value, label) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    fail("NON_PLAIN_OBJECT", `${label} must be a plain object`);
  }
}

function assertExactKeys(value, expectedKeys, label) {
  assertPlainObject(value, label);
  const actual = Object.keys(value).sort();
  const expected = [...expectedKeys].sort();
  if (
    actual.length !== expected.length ||
    actual.some((key, index) => key !== expected[index])
  ) {
    fail(
      "UNKNOWN_OR_MISSING_FIELD",
      `${label} fields must be exactly: ${expected.join(", ")}`,
    );
  }
}

function assertString(value, pattern, label) {
  if (typeof value !== "string" || !pattern.test(value)) {
    fail("INVALID_FIELD", `${label} has an invalid value`);
  }
}

function assertCanonicalCapabilities(value) {
  if (
    !Array.isArray(value) ||
    value.some((capability) =>
      typeof capability !== "string" ||
      !/^[a-z][a-z0-9.-]*\.v[1-9][0-9]*$/.test(capability)
    )
  ) {
    fail("INVALID_CAPABILITY_SET", "capabilitySet must contain versioned capability names");
  }
  const canonical = [...new Set(value)].sort();
  if (
    canonical.length !== value.length ||
    canonical.some((capability, index) => capability !== value[index])
  ) {
    fail("NON_CANONICAL_CAPABILITY_SET", "capabilitySet must be unique and sorted");
  }
}

function assertSourceBinding(value) {
  assertExactKeys(value, SOURCE_BINDING_KEYS, "sourceBinding");
  assertString(value.fixtureId, /^[a-z0-9][a-z0-9-]*$/, "sourceBinding.fixtureId");
  assertString(
    value.fixtureVersion,
    /^[0-9]+\.[0-9]+\.[0-9]+$/,
    "sourceBinding.fixtureVersion",
  );
  try {
    assertStableId(value.rootStableId);
  } catch {
    fail("INVALID_SOURCE_BINDING", "sourceBinding.rootStableId must be a StableId");
  }
}

function assertPosition(value, label) {
  assertExactKeys(value, POSITION_KEYS, label);
  if (![value.x, value.y, value.z].every(Number.isFinite)) {
    fail("INVALID_PREVIEW_POSITION", `${label} must contain finite components`);
  }
}

function assertPreview(value, envelope) {
  assertExactKeys(value, PREVIEW_KEYS, "preview");
  try {
    assertRevision(value.projectionRevision, "projectionRevision");
    assertStableId(value.sceneStableId);
    assertStableId(value.focusStableId);
  } catch (error) {
    fail("INVALID_PREVIEW", error.message);
  }
  if (value.projectionRevision !== envelope.previewRevision) {
    fail("PREVIEW_REVISION_INCONSISTENT", "preview projectionRevision must match envelope");
  }
  if (value.sceneStableId !== envelope.sourceBinding.rootStableId) {
    fail("PREVIEW_SOURCE_INCONSISTENT", "preview sceneStableId must match SourceBinding");
  }
  if (
    !Array.isArray(value.entities) ||
    value.entities.length !== FIXTURE_ENTITIES.length
  ) {
    fail(
      "INVALID_PREVIEW_ENTITIES",
      "preview.entities must contain the complete committed fixture projection",
    );
  }

  const stableIds = new Set();
  for (const [index, entity] of value.entities.entries()) {
    assertExactKeys(entity, ENTITY_KEYS, `preview.entities[${index}]`);
    try {
      assertStableId(entity.stableId);
    } catch (error) {
      fail("INVALID_PREVIEW_ENTITY", error.message);
    }
    if (stableIds.has(entity.stableId)) {
      fail("DUPLICATE_PREVIEW_ENTITY", `Duplicate preview StableId: ${entity.stableId}`);
    }
    stableIds.add(entity.stableId);
    assertPosition(entity.position, `preview.entities[${index}].position`);
    const expected = FIXTURE_ENTITIES[index];
    if (
      entity.stableId !== expected.stableId ||
      entity.position.x !== expected.position.x ||
      entity.position.y !== expected.position.y ||
      entity.position.z !== expected.position.z
    ) {
      fail(
        "PREVIEW_FIXTURE_MISMATCH",
        `preview.entities[${index}] must match the committed fixture projection`,
      );
    }
  }
  if (!stableIds.has(value.focusStableId)) {
    fail("UNKNOWN_PREVIEW_FOCUS", "preview focusStableId must name an included entity");
  }
}

export function deepClone(value) {
  if (Array.isArray(value)) return value.map(deepClone);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, nested]) => [key, deepClone(nested)]),
    );
  }
  return value;
}

export function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const nested of Object.values(value)) deepFreeze(nested);
  return Object.freeze(value);
}

export function canonicalSerialize(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map(canonicalSerialize).join(",")}]`;
  }
  return `{${Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalSerialize(value[key])}`)
    .join(",")}}`;
}

export function createContentDigest(preview) {
  const serialized = canonicalSerialize(preview);
  let hash = 0x811c9dc5;
  for (let index = 0; index < serialized.length; index += 1) {
    hash ^= serialized.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `fnv1a32:${hash.toString(16).padStart(8, "0")}`;
}

export function sourceBindingsEqual(left, right) {
  return (
    left.fixtureId === right.fixtureId &&
    left.fixtureVersion === right.fixtureVersion &&
    left.rootStableId === right.rootStableId
  );
}

export function createCapabilityOffer({
  runtimeSessionEpoch,
  capabilitySet = PREVIEW_BRIDGE_V1.requiredCapabilities,
  contractVersion = PREVIEW_BRIDGE_V1.contractVersion,
  sourceBinding = PREVIEW_SOURCE_BINDING,
} = {}) {
  return deepFreeze({
    messageKind: "capability-offer",
    contractId: PREVIEW_BRIDGE_V1.contractId,
    contractVersion,
    runtimeSessionEpoch,
    capabilitySet: [...capabilitySet].sort(),
    sourceBinding: deepClone(sourceBinding),
    sourceRevision: PREVIEW_SOURCE_REVISION,
    previewRevision: 0,
    contentDigest: "none",
    preview: null,
  });
}

export function createPreviewEnvelope({
  runtimeSessionEpoch,
  capabilitySet = PREVIEW_BRIDGE_V1.requiredCapabilities,
  sourceBinding = PREVIEW_SOURCE_BINDING,
  sourceRevision = PREVIEW_SOURCE_REVISION,
  previewRevision,
  preview,
  contractVersion = PREVIEW_BRIDGE_V1.contractVersion,
} = {}) {
  const clonedPreview = deepClone(preview);
  return deepFreeze({
    messageKind: "preview-snapshot",
    contractId: PREVIEW_BRIDGE_V1.contractId,
    contractVersion,
    runtimeSessionEpoch,
    capabilitySet: [...capabilitySet].sort(),
    sourceBinding: deepClone(sourceBinding),
    sourceRevision,
    previewRevision,
    contentDigest: createContentDigest(clonedPreview),
    preview: clonedPreview,
  });
}

export function assertPreviewBridgeEnvelope(value) {
  assertExactKeys(value, ENVELOPE_KEYS, "PreviewBridgeEnvelopeV1");
  assertString(value.contractId, /^[a-z][a-z0-9.-]+$/, "contractId");
  assertString(value.contractVersion, /^[0-9]+\.[0-9]+\.[0-9]+$/, "contractVersion");
  assertString(
    value.runtimeSessionEpoch,
    /^runtime-epoch-[0-9]{4}$/,
    "runtimeSessionEpoch",
  );
  assertCanonicalCapabilities(value.capabilitySet);
  assertSourceBinding(value.sourceBinding);
  try {
    assertRevision(value.sourceRevision, "sourceRevision");
    assertRevision(value.previewRevision, "previewRevision");
  } catch (error) {
    fail("INVALID_REVISION", error.message);
  }

  if (value.messageKind === "capability-offer") {
    if (
      value.preview !== null ||
      value.previewRevision !== 0 ||
      value.contentDigest !== "none"
    ) {
      fail("INVALID_CAPABILITY_OFFER", "Capability offer fields are inconsistent");
    }
  } else if (value.messageKind === "preview-snapshot") {
    assertPreview(value.preview, value);
    if (!/^fnv1a32:[0-9a-f]{8}$/.test(value.contentDigest)) {
      fail("INVALID_CONTENT_DIGEST", "contentDigest must use fnv1a32 format");
    }
    if (createContentDigest(value.preview) !== value.contentDigest) {
      fail("CONTENT_DIGEST_MISMATCH", "contentDigest does not match preview bytes");
    }
  } else {
    fail("UNKNOWN_MESSAGE_KIND", `Unsupported messageKind: ${String(value.messageKind)}`);
  }

  return value;
}
