export const CONTRACT_NAMES = Object.freeze([
  "StableId",
  "Revision",
  "CommandId",
  "PreviewRevision",
  "ValidationIssue",
  "PreparedChangeSet",
  "CommitReceipt",
]);

const ID_PATTERNS = Object.freeze({
  StableId: /^(scene|entity|stamp):[a-z0-9-]+$/,
  CommandId: /^cmd-[0-9]{4}$/,
});

export function assertStableId(value) {
  if (typeof value !== "string" || !ID_PATTERNS.StableId.test(value)) {
    throw new TypeError(`Invalid StableId: ${String(value)}`);
  }
  return value;
}

export function assertRevision(value, name = "Revision") {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new TypeError(`${name} must be a non-negative safe integer`);
  }
  return value;
}

export function assertCommandId(value) {
  if (typeof value !== "string" || !ID_PATTERNS.CommandId.test(value)) {
    throw new TypeError(`Invalid CommandId: ${String(value)}`);
  }
  return value;
}

export function assertVector3(value, name = "position") {
  if (
    !value ||
    ![value.x, value.y, value.z].every((component) => Number.isFinite(component))
  ) {
    throw new TypeError(`${name} must contain finite x, y and z components`);
  }
  return Object.freeze({ x: value.x, y: value.y, z: value.z });
}

export function createValidationIssue({
  issueId,
  severity,
  code,
  message,
  stableId,
}) {
  if (!/^issue-[0-9]{3}$/.test(issueId)) {
    throw new TypeError(`Invalid ValidationIssue id: ${issueId}`);
  }
  if (!["warning", "info"].includes(severity)) {
    throw new TypeError(`Invalid ValidationIssue severity: ${severity}`);
  }
  return Object.freeze({
    contract: "ValidationIssue",
    issueId,
    severity,
    code,
    message,
    stableId: assertStableId(stableId),
  });
}

export function createPreparedChangeSet({
  commandId,
  stableId,
  baseRevision,
  previewRevision,
  before,
  after,
  source,
}) {
  return Object.freeze({
    contract: "PreparedChangeSet",
    commandId: assertCommandId(commandId),
    stableId: assertStableId(stableId),
    baseRevision: assertRevision(baseRevision),
    previewRevision: assertRevision(previewRevision, "PreviewRevision"),
    operation: "Translate",
    before: assertVector3(before, "before"),
    after: assertVector3(after, "after"),
    source,
    validationIssues: Object.freeze([]),
  });
}

export function createCommitReceipt({
  commandId,
  revision,
  previewRevision,
  action,
  sequence,
}) {
  return Object.freeze({
    contract: "CommitReceipt",
    receiptId: `receipt-${String(sequence).padStart(4, "0")}`,
    commandId: assertCommandId(commandId),
    revision: assertRevision(revision),
    previewRevision: assertRevision(previewRevision, "PreviewRevision"),
    action,
    committedAt: `mock-sequence-${String(sequence).padStart(4, "0")}`,
  });
}

export function clonePosition(position) {
  return { x: position.x, y: position.y, z: position.z };
}

export function positionsEqual(left, right) {
  return left.x === right.x && left.y === right.y && left.z === right.z;
}
