import { describe, expect, it } from "vitest";
import { CONTRACT_NAMES, assertStableId } from "../../src/domain/contracts.js";
import { FIXTURE_ENTITIES } from "../../src/domain/fixture.js";
import { MockAuthoringSession } from "../../src/domain/mockAuthoringSession.js";

describe("G03A shared mock contract", () => {
  it("exposes exactly the seven accepted contract names", () => {
    expect(CONTRACT_NAMES).toEqual([
      "StableId",
      "Revision",
      "CommandId",
      "PreviewRevision",
      "ValidationIssue",
      "PreparedChangeSet",
      "CommitReceipt",
    ]);
  });

  it("keeps fixture identity independent of render UUIDs", () => {
    for (const entity of FIXTURE_ENTITIES) {
      expect(assertStableId(entity.stableId)).toBe(entity.stableId);
      expect(entity).not.toHaveProperty("uuid");
      expect(entity).not.toHaveProperty("domNode");
      expect(entity).not.toHaveProperty("renderObject");
    }
  });
});

describe("MockAuthoringSession", () => {
  it("previews a snapped translation without changing the authority revision", () => {
    const session = new MockAuthoringSession();
    const prepared = session.prepareTranslation(
      "entity:habitat-module",
      { x: -0.8, y: 1.25, z: 0 },
      "unit-test",
    );

    expect(prepared.contract).toBe("PreparedChangeSet");
    expect(prepared.baseRevision).toBe(12);
    expect(prepared.previewRevision).toBe(1);
    expect(prepared.after).toEqual({ x: -1, y: 1.5, z: 0 });
    expect(session.getState().revision).toBe(12);
    expect(session.getSelectedEntity().position).toEqual({ x: -1, y: 1.5, z: 0 });
  });

  it("cancels a preview and restores the committed position", () => {
    const session = new MockAuthoringSession();
    const before = session.getSelectedEntity().position;
    session.prepareTranslation("entity:habitat-module", { x: 2, y: 2, z: 2 });

    const canceled = session.cancelPreview();

    expect(canceled.commandId).toBe("cmd-0001");
    expect(session.getSelectedEntity().position).toEqual(before);
    expect(session.getState().pending).toBeNull();
    expect(session.getState().revision).toBe(12);
  });

  it("commits a prepared change and returns a deterministic receipt", () => {
    const session = new MockAuthoringSession();
    session.prepareTranslation("entity:habitat-module", { x: -1, y: 1.5, z: 0 });

    const receipt = session.commitPreview();

    expect(receipt).toMatchObject({
      contract: "CommitReceipt",
      receiptId: "receipt-0001",
      commandId: "cmd-0001",
      revision: 13,
      previewRevision: 1,
      action: "Commit",
      committedAt: "mock-sequence-0001",
    });
    expect(session.getState().pending).toBeNull();
    expect(session.canUndo()).toBe(true);
  });

  it("undoes and redoes a committed mock command while revisions remain monotonic", () => {
    const session = new MockAuthoringSession();
    const before = session.getSelectedEntity().position;
    session.prepareTranslation("entity:habitat-module", { x: 0, y: 2, z: 0 });
    session.commitPreview();

    const undoReceipt = session.undo();
    expect(undoReceipt.action).toBe("Undo");
    expect(undoReceipt.revision).toBe(14);
    expect(session.getSelectedEntity().position).toEqual(before);
    expect(session.canRedo()).toBe(true);

    const redoReceipt = session.redo();
    expect(redoReceipt.action).toBe("Redo");
    expect(redoReceipt.revision).toBe(15);
    expect(session.getSelectedEntity().position).toEqual({ x: 0, y: 2, z: 0 });
  });

  it("truncates the redo branch after a new commit", () => {
    const session = new MockAuthoringSession();
    session.prepareTranslation("entity:habitat-module", { x: -1, y: 1.5, z: 0 });
    session.commitPreview();
    session.undo();
    session.prepareTranslation("entity:habitat-module", { x: -2, y: 1.5, z: 0 });
    session.commitPreview();

    expect(session.canRedo()).toBe(false);
    expect(session.getState().historyLength).toBe(1);
  });

  it("returns deterministic issue and copilot fixtures", () => {
    const session = new MockAuthoringSession();
    session.select("entity:relay-tower");
    expect(session.getIssuesFor("entity:relay-tower")).toHaveLength(1);
    expect(session.runCopilotPrompt("review")).toContain("1 linked issue");
    expect(session.getState().pending).toBeNull();
  });
});
