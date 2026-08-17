import {
  assertStableId,
  clonePosition,
  createCommitReceipt,
  createPreparedChangeSet,
  positionsEqual,
} from "./contracts.js";
import {
  FIXTURE_META,
  VALIDATION_ISSUES,
  createFixtureEntityMap,
} from "./fixture.js";

function commandId(sequence) {
  return `cmd-${String(sequence).padStart(4, "0")}`;
}

function cloneEntity(entity) {
  return {
    ...entity,
    position: clonePosition(entity.position),
    size: { ...entity.size },
    tags: [...entity.tags],
  };
}

export class MockAuthoringSession {
  constructor() {
    this.revision = 12;
    this.previewRevision = 0;
    this.commandSequence = 0;
    this.receiptSequence = 0;
    this.selectedStableId = "entity:habitat-module";
    this.snapEnabled = true;
    this.snapStep = 0.5;
    this.entities = createFixtureEntityMap();
    this.pending = null;
    this.history = [];
    this.historyCursor = 0;
    this.timeline = [];
    this.copilotMessage =
      "Fixture copilot ready. Choose a deterministic prompt; no request leaves this page.";
  }

  select(stableId) {
    assertStableId(stableId);
    if (!this.entities.has(stableId)) {
      throw new RangeError(`Unknown StableId: ${stableId}`);
    }
    this.selectedStableId = stableId;
    return this.getSelectedEntity();
  }

  setSnapEnabled(enabled) {
    this.snapEnabled = Boolean(enabled);
  }

  setSnapStep(step) {
    if (![0.25, 0.5, 1].includes(step)) {
      throw new RangeError(`Unsupported mock snap step: ${step}`);
    }
    this.snapStep = step;
  }

  snap(value) {
    if (!this.snapEnabled) return Number(value.toFixed(3));
    return Number((Math.round(value / this.snapStep) * this.snapStep).toFixed(3));
  }

  prepareTranslation(stableId, requestedPosition, source = "inspector") {
    assertStableId(stableId);
    const entity = this.entities.get(stableId);
    if (!entity) throw new RangeError(`Unknown StableId: ${stableId}`);

    const before = this.pending?.stableId === stableId
      ? this.pending.before
      : clonePosition(entity.position);
    const after = {
      x: this.snap(requestedPosition.x),
      y: this.snap(requestedPosition.y),
      z: this.snap(requestedPosition.z),
    };

    if (positionsEqual(before, after)) {
      this.cancelPreview();
      return null;
    }

    this.previewRevision += 1;
    this.commandSequence += 1;
    const prepared = createPreparedChangeSet({
      commandId: commandId(this.commandSequence),
      stableId,
      baseRevision: this.revision,
      previewRevision: this.previewRevision,
      before,
      after,
      source,
    });
    this.pending = prepared;
    entity.position = clonePosition(after);
    return prepared;
  }

  cancelPreview() {
    if (!this.pending) return null;
    const canceled = this.pending;
    const entity = this.entities.get(canceled.stableId);
    entity.position = clonePosition(canceled.before);
    this.pending = null;
    return canceled;
  }

  commitPreview() {
    if (!this.pending) return null;
    const prepared = this.pending;
    this.revision += 1;
    this.receiptSequence += 1;
    const receipt = createCommitReceipt({
      commandId: prepared.commandId,
      revision: this.revision,
      previewRevision: prepared.previewRevision,
      action: "Commit",
      sequence: this.receiptSequence,
    });

    if (this.historyCursor < this.history.length) {
      this.history.splice(this.historyCursor);
    }
    const entry = Object.freeze({ prepared, receipt });
    this.history.push(entry);
    this.historyCursor = this.history.length;
    this.timeline.push(receipt);
    this.pending = null;
    return receipt;
  }

  undo() {
    if (this.pending) this.cancelPreview();
    if (this.historyCursor === 0) return null;
    const entry = this.history[this.historyCursor - 1];
    const entity = this.entities.get(entry.prepared.stableId);
    entity.position = clonePosition(entry.prepared.before);
    this.historyCursor -= 1;
    this.revision += 1;
    this.receiptSequence += 1;
    this.commandSequence += 1;
    const receipt = createCommitReceipt({
      commandId: commandId(this.commandSequence),
      revision: this.revision,
      previewRevision: entry.prepared.previewRevision,
      action: "Undo",
      sequence: this.receiptSequence,
    });
    this.timeline.push(receipt);
    return receipt;
  }

  redo() {
    if (this.pending) this.cancelPreview();
    if (this.historyCursor >= this.history.length) return null;
    const entry = this.history[this.historyCursor];
    const entity = this.entities.get(entry.prepared.stableId);
    entity.position = clonePosition(entry.prepared.after);
    this.historyCursor += 1;
    this.revision += 1;
    this.receiptSequence += 1;
    this.commandSequence += 1;
    const receipt = createCommitReceipt({
      commandId: commandId(this.commandSequence),
      revision: this.revision,
      previewRevision: entry.prepared.previewRevision,
      action: "Redo",
      sequence: this.receiptSequence,
    });
    this.timeline.push(receipt);
    return receipt;
  }

  runCopilotPrompt(promptId) {
    const selected = this.getSelectedEntity();
    if (promptId === "align") {
      this.prepareTranslation(
        selected.stableId,
        {
          x: Math.round(selected.position.x / 0.5) * 0.5,
          y: Math.round(selected.position.y / 0.5) * 0.5,
          z: Math.round(selected.position.z / 0.5) * 0.5,
        },
        "copilot-fixture",
      );
      this.copilotMessage = `${selected.label}: prepared deterministic 0.5 m alignment preview.`;
    } else if (promptId === "review") {
      const count = this.getIssuesFor(selected.stableId).length;
      this.copilotMessage = `${selected.label}: fixture review found ${count} linked issue${count === 1 ? "" : "s"}; no commit was made.`;
    } else {
      throw new RangeError(`Unknown fixture prompt: ${promptId}`);
    }
    return this.copilotMessage;
  }

  getSelectedEntity() {
    return cloneEntity(this.entities.get(this.selectedStableId));
  }

  getEntity(stableId) {
    const entity = this.entities.get(stableId);
    return entity ? cloneEntity(entity) : null;
  }

  getEntities() {
    return [...this.entities.values()].map(cloneEntity);
  }

  getIssues() {
    return [...VALIDATION_ISSUES];
  }

  getIssuesFor(stableId) {
    return VALIDATION_ISSUES.filter((issue) => issue.stableId === stableId);
  }

  canUndo() {
    return this.historyCursor > 0;
  }

  canRedo() {
    return this.historyCursor < this.history.length;
  }

  getState() {
    return {
      fixture: FIXTURE_META,
      revision: this.revision,
      previewRevision: this.previewRevision,
      selectedStableId: this.selectedStableId,
      snapEnabled: this.snapEnabled,
      snapStep: this.snapStep,
      pending: this.pending,
      historyCursor: this.historyCursor,
      historyLength: this.history.length,
      timeline: [...this.timeline],
      copilotMessage: this.copilotMessage,
    };
  }
}
