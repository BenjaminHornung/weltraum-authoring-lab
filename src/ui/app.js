import { CONTRACT_NAMES } from "../domain/contracts.js";
import {
  FIXTURE_META,
  FIXTURE_ROOT,
  STAMP_FIXTURES,
} from "../domain/fixture.js";
import { MockAuthoringSession } from "../domain/mockAuthoringSession.js";
import { PreviewBridgeHarness } from "../domain/mockPreviewBridge.js";
import { createViewport } from "../render/viewport.js";
import {
  bindPreviewBridgePanel,
  renderPreviewBridgePanel,
} from "./previewBridgePanel.js";
import { TOPOLOGIES, resolveTopology } from "./topologies.js";

function formatNumber(value) {
  return Number(value).toFixed(2).replace(/\.00$/, ".0");
}

function positionLabel(position) {
  return `${formatNumber(position.x)}, ${formatNumber(position.y)}, ${formatNumber(position.z)}`;
}

function topologyTabs(activeId) {
  return Object.values(TOPOLOGIES)
    .map(
      (topology) => `
        <a
          class="topology-tab ${activeId === topology.id ? "is-active" : ""}"
          href="${topology.route}"
          data-topology-tab="${topology.id}"
          aria-current="${activeId === topology.id ? "page" : "false"}"
        >
          <span>${topology.number}</span>
          ${topology.shortLabel}
        </a>
      `,
    )
    .join("");
}

function renderHierarchy(session) {
  return `
    <div class="panel-heading">
      <div><span class="panel-kicker">SCENE</span><h2>Hierarchy</h2></div>
      <span class="count-chip">${session.getEntities().length}</span>
    </div>
    <div class="hierarchy-tree" role="tree" aria-label="Fixture hierarchy">
      <div class="tree-root"><span class="disclosure">⌄</span><span class="root-icon">◇</span>${FIXTURE_ROOT.label}</div>
      ${session
        .getEntities()
        .map(
          (entity) => `
            <button
              type="button"
              role="treeitem"
              class="tree-item ${session.selectedStableId === entity.stableId ? "is-selected" : ""}"
              data-select-stable-id="${entity.stableId}"
              data-testid="hierarchy-${entity.stableId.replace("entity:", "")}"
            >
              <span class="tree-branch"></span>
              <span class="entity-icon">${entity.type === "Voxel Stamp" ? "▦" : "▣"}</span>
              <span><strong>${entity.label}</strong><small>${entity.type}</small></span>
            </button>
          `,
        )
        .join("")}
    </div>
  `;
}

function renderAssets() {
  return `
    <div class="panel-heading compact">
      <div><span class="panel-kicker">FIXTURE LIBRARY</span><h2>Assets / Stamps</h2></div>
      <button class="icon-button" type="button" aria-label="Asset filters">☷</button>
    </div>
    <div class="asset-grid">
      ${STAMP_FIXTURES.map(
        (stamp, index) => `
          <button class="asset-card" type="button" data-stamp-id="${stamp.stableId}">
            <span class="stamp-preview stamp-${index + 1}" aria-hidden="true"><i></i><i></i><i></i></span>
            <span><strong>${stamp.label}</strong><small>${stamp.category} · ${stamp.footprint}</small></span>
          </button>
        `,
      ).join("")}
    </div>
  `;
}

function renderInspector(session) {
  const entity = session.getSelectedEntity();
  const state = session.getState();
  const linkedIssues = session.getIssuesFor(entity.stableId);
  return `
    <div class="panel-heading">
      <div><span class="panel-kicker">SELECTION</span><h2>Inspector</h2></div>
      <span class="selection-dot"></span>
    </div>
    <div class="inspector-identity">
      <strong>${entity.label}</strong>
      <code>${entity.stableId}</code>
      <span>${entity.type}</span>
    </div>
    <section class="inspector-section">
      <div class="section-title"><span>Transform</span><small>Preview only</small></div>
      <div class="axis-grid" aria-label="Position inspector">
        ${["x", "y", "z"]
          .map(
            (axis) => `
              <label class="axis-input axis-${axis}">
                <span>${axis.toUpperCase()}</span>
                <input
                  type="number"
                  step="${state.snapStep}"
                  value="${entity.position[axis]}"
                  data-position-axis="${axis}"
                  data-testid="inspector-position-${axis}"
                  aria-label="Position ${axis.toUpperCase()}"
                />
              </label>
            `,
          )
          .join("")}
      </div>
      <div class="gizmo-actions" aria-label="Translate gizmo controls">
        <button type="button" class="axis-button axis-x" data-gizmo-axis="x" data-testid="gizmo-x">X +</button>
        <button type="button" class="axis-button axis-y" data-gizmo-axis="y" data-testid="gizmo-y">Y +</button>
        <button type="button" class="axis-button axis-z" data-gizmo-axis="z" data-testid="gizmo-z">Z +</button>
      </div>
      <div class="snap-row">
        <label class="toggle-control">
          <input type="checkbox" data-snap-enabled ${state.snapEnabled ? "checked" : ""} />
          <span></span> Snap
        </label>
        <label class="snap-select">Step
          <select data-snap-step aria-label="Snap step">
            ${[0.25, 0.5, 1]
              .map((step) => `<option value="${step}" ${state.snapStep === step ? "selected" : ""}>${step.toFixed(2)} m</option>`)
              .join("")}
          </select>
        </label>
      </div>
    </section>
    <section class="inspector-section compact-section">
      <div class="section-title"><span>Fixture binding</span><small>${linkedIssues.length} issues</small></div>
      <dl class="property-list">
        <div><dt>Revision</dt><dd>r${state.revision}</dd></div>
        <div><dt>Preview</dt><dd>p${state.previewRevision}</dd></div>
        <div><dt>Tags</dt><dd>${entity.tags.join(", ")}</dd></div>
      </dl>
    </section>
  `;
}

function renderIssues(session) {
  const issues = session.getIssues();
  return `
    <div class="panel-heading compact">
      <div><span class="panel-kicker">VALIDATION</span><h2>Issue Browser</h2></div>
      <span class="count-chip warning">${issues.filter((issue) => issue.severity === "warning").length}</span>
    </div>
    <div class="issue-list" role="list">
      ${issues
        .map(
          (issue) => `
            <button
              type="button"
              class="issue-row ${issue.stableId === session.selectedStableId ? "is-linked" : ""}"
              data-select-stable-id="${issue.stableId}"
              data-testid="${issue.issueId}"
            >
              <span class="issue-severity ${issue.severity}">${issue.severity === "warning" ? "!" : "i"}</span>
              <span><strong>${issue.code}</strong><small>${issue.message}</small></span>
            </button>
          `,
        )
        .join("")}
    </div>
  `;
}

function renderCopilot(session) {
  const state = session.getState();
  return `
    <div class="panel-heading compact">
      <div><span class="panel-kicker">DETERMINISTIC FIXTURE</span><h2>AI Copilot</h2></div>
      <span class="mock-indicator">MOCK</span>
    </div>
    <div class="copilot-message" data-testid="copilot-response" aria-live="polite">
      <span class="copilot-glyph">✦</span>
      <p>${state.copilotMessage}</p>
    </div>
    <div class="copilot-actions">
      <button type="button" data-copilot-prompt="align">Align to 0.5 m grid</button>
      <button type="button" data-copilot-prompt="review">Review selection</button>
    </div>
  `;
}

function renderHistory(session) {
  const state = session.getState();
  const pending = state.pending;
  const timeline = [...state.timeline].reverse();
  return `
    <div class="history-header">
      <div>
        <span class="panel-kicker">MOCK COMMAND STREAM</span>
        <h2>Command History</h2>
      </div>
      <div class="history-controls">
        <button type="button" data-undo data-testid="undo" ${session.canUndo() ? "" : "disabled"} title="Undo">↶ Undo</button>
        <button type="button" data-redo data-testid="redo" ${session.canRedo() ? "" : "disabled"} title="Redo">↷ Redo</button>
      </div>
    </div>
    <div class="transaction-strip ${pending ? "has-preview" : ""}" data-testid="preview-state">
      <div class="transaction-icon">${pending ? "△" : "○"}</div>
      <div>
        <strong>${pending ? "PreparedChangeSet ready" : "No active preview"}</strong>
        <small>${
          pending
            ? `${pending.commandId} · ${pending.stableId} · ${positionLabel(pending.before)} → ${positionLabel(pending.after)}`
            : "Move a gizmo axis or edit the Inspector to prepare a mock change."
        }</small>
      </div>
      <div class="transaction-actions">
        <button type="button" data-cancel-preview data-testid="cancel-preview" ${pending ? "" : "disabled"}>Cancel</button>
        <button type="button" class="primary-action" data-commit-preview data-testid="commit-preview" ${pending ? "" : "disabled"}>Commit mock</button>
      </div>
    </div>
    <div class="timeline" data-testid="command-timeline">
      ${
        timeline.length
          ? timeline
              .map(
                (receipt) => `
                  <div class="timeline-item">
                    <span class="timeline-node"></span>
                    <strong>${receipt.action}</strong>
                    <code>${receipt.commandId}</code>
                    <span>r${receipt.revision}</span>
                    <small>${receipt.receiptId}</small>
                  </div>
                `,
              )
              .join("")
          : `<div class="timeline-empty"><span>History begins after the first mock commit.</span><code>Revision r${state.revision}</code></div>`
      }
    </div>
  `;
}

function renderContractChips() {
  return CONTRACT_NAMES.map((name) => `<span>${name}</span>`).join("");
}

function shellTemplate(topology, invalid) {
  const isHybrid = topology.id === "hybrid";
  return `
    <div class="prototype-frame topology-${topology.id}" data-topology="${topology.id}">
      <div class="authority-ribbon" aria-label="Prototype authority warnings">
        <strong>ISOLATED PROTOTYPE</strong>
        <span>NO PRODUCT AUTHORITY</span>
        <span>MOCK DATA</span>
        <small>${isHybrid ? "G03B · READ-ONLY PREVIEW BRIDGE SPIKE" : "G03A · D-037 ACCEPTED SCOPE"}</small>
      </div>
      <header class="app-header">
        <div class="brand-lockup">
          <span class="brand-mark"><i></i><i></i><i></i></span>
          <div><small>HESTIA TOOLING STUDY</small><h1>Authoring Lab</h1></div>
          <span class="version-chip">${isHybrid ? "V1" : "V0"}</span>
        </div>
        <nav class="topology-tabs" aria-label="Editor topology">${topologyTabs(topology.id)}</nav>
        <div class="header-status">
          <span class="status-light"></span>
          <div><strong>Fixture online</strong><small>${FIXTURE_META.fixtureId} · ${FIXTURE_META.fixtureVersion}</small></div>
        </div>
      </header>
      ${
        invalid
          ? `<div class="route-warning" role="alert">Unknown topology “${invalid}” was rejected. Showing the safe Developer App fixture.</div>`
          : ""
      }
      <section class="topology-context" aria-label="Topology boundary">
        <div><span>${topology.eyebrow}</span><strong>${topology.contextTitle}</strong></div>
        <p>${topology.contextDetail}</p>
        <dl>
          <div><dt>Preview channel</dt><dd>${topology.channel}</dd></div>
          <div><dt>Coupling signal</dt><dd>${topology.coupling}</dd></div>
        </dl>
      </section>
      ${
        isHybrid
          ? `<section
              class="preview-bridge-panel"
              data-preview-bridge-panel
              data-testid="bridge-panel"
              aria-label="Versioned read-only Preview Bridge"
            ></section>`
          : ""
      }
      <main class="editor-grid">
        <aside class="left-rail">
          <section class="panel hierarchy-panel" data-panel="hierarchy"></section>
          <section class="panel assets-panel" data-panel="assets"></section>
        </aside>
        <section class="panel viewport-panel" aria-label="Three.js fixture viewport">
          <div class="viewport-toolbar">
            <div class="tool-group">
              <button class="tool-button" type="button" title="Select tool" aria-pressed="false">⌁</button>
              <button class="tool-button is-active" type="button" title="Translate tool" aria-pressed="true">✣</button>
              <span class="toolbar-divider"></span>
              <span class="tool-label">TRANSLATE · CLICK AXIS TO PREVIEW</span>
            </div>
            <div class="viewport-badges"><span>THREE.JS FIXTURE</span><span>WEBGL PROJECTION</span></div>
          </div>
          <div class="viewport-stage">
            <canvas data-viewport-canvas aria-label="Interactive Hestia fixture scene"></canvas>
            <div class="viewport-crosshair" aria-hidden="true"></div>
            <div class="viewport-overlay top-left">
              <span>CAMERA / AUTHORING-3Q</span>
              <strong>Hestia Survey Outpost</strong>
            </div>
            <div class="viewport-overlay bottom-left">
              <span>SELECTION</span>
              <strong data-selected-overlay>Habitat Module A</strong>
              <code data-selected-id>entity:habitat-module</code>
            </div>
            <div class="viewport-overlay bottom-right">
              <span>GRID 0.5 m</span>
              <span>Y UP</span>
              <span>MOCK SCENE</span>
            </div>
            <div class="bridge-rail" aria-hidden="true"><span>${isHybrid ? "READ-ONLY PREVIEW BRIDGE V1" : "MOCK PREVIEW BRIDGE"}</span><i></i></div>
            ${
              isHybrid
                ? `<div class="runtime-preview-projection" data-runtime-preview-projection>
                    <strong data-runtime-preview-title>NO ACCEPTED PREVIEW</strong>
                    <code data-runtime-preview-focus>UNBOUND</code>
                    <span data-runtime-preview-binding>READ ONLY · SOURCE r12</span>
                  </div>`
                : ""
            }
          </div>
        </section>
        <section class="panel history-panel" data-panel="history"></section>
        <aside class="right-rail">
          <section class="panel inspector-panel" data-panel="inspector"></section>
          <section class="panel issues-panel" data-panel="issues"></section>
          <section class="panel copilot-panel" data-panel="copilot"></section>
        </aside>
      </main>
      <footer class="status-footer">
        <div><span class="status-light"></span><strong>Ready</strong><span data-footer-selection>entity:habitat-module</span></div>
        <div class="contract-chips" aria-label="Shared mock contract">${renderContractChips()}</div>
        <div><span>Authority</span><strong>NONE</strong><span>·</span><span data-revision-footer>r12 / p0</span></div>
      </footer>
    </div>
  `;
}

export function mountAuthoringLab(root) {
  const { topology, invalid } = resolveTopology(window.location.search);
  const session = new MockAuthoringSession();
  const previewBridge = topology.id === "hybrid" ? new PreviewBridgeHarness() : null;
  root.innerHTML = shellTemplate(topology, invalid);
  const canvas = root.querySelector("[data-viewport-canvas]");
  const viewport = createViewport({
    canvas,
    entities: session.getEntities(),
    onSelect(stableId) {
      session.select(stableId);
      refresh();
    },
    onGizmoNudge(axis) {
      previewAxis(axis, "viewport-gizmo");
    },
  });

  function previewAxis(axis, source) {
    const entity = session.getSelectedEntity();
    const nextPosition = { ...entity.position };
    nextPosition[axis] += session.snapStep;
    session.prepareTranslation(entity.stableId, nextPosition, source);
    refresh();
  }

  function previewInspector(axis, value) {
    const entity = session.getSelectedEntity();
    const nextPosition = { ...entity.position, [axis]: Number(value) };
    session.prepareTranslation(entity.stableId, nextPosition, "inspector");
    refresh();
  }

  function bindPanelEvents() {
    root.querySelectorAll("[data-select-stable-id]").forEach((button) => {
      button.addEventListener("click", () => {
        session.select(button.dataset.selectStableId);
        refresh();
      });
    });
    root.querySelectorAll("[data-gizmo-axis]").forEach((button) => {
      button.addEventListener("click", () => previewAxis(button.dataset.gizmoAxis, "inspector-gizmo"));
    });
    root.querySelectorAll("[data-position-axis]").forEach((input) => {
      input.addEventListener("change", () => previewInspector(input.dataset.positionAxis, input.value));
    });
    root.querySelector("[data-snap-enabled]")?.addEventListener("change", (event) => {
      session.setSnapEnabled(event.currentTarget.checked);
      refresh();
    });
    root.querySelector("[data-snap-step]")?.addEventListener("change", (event) => {
      session.setSnapStep(Number(event.currentTarget.value));
      refresh();
    });
    root.querySelector("[data-cancel-preview]")?.addEventListener("click", () => {
      session.cancelPreview();
      refresh();
    });
    root.querySelector("[data-commit-preview]")?.addEventListener("click", () => {
      session.commitPreview();
      refresh();
    });
    root.querySelector("[data-undo]")?.addEventListener("click", () => {
      session.undo();
      refresh();
    });
    root.querySelector("[data-redo]")?.addEventListener("click", () => {
      session.redo();
      refresh();
    });
    root.querySelectorAll("[data-copilot-prompt]").forEach((button) => {
      button.addEventListener("click", () => {
        session.runCopilotPrompt(button.dataset.copilotPrompt);
        refresh();
      });
    });
    root.querySelectorAll("[data-stamp-id]").forEach((button) => {
      button.addEventListener("click", () => {
        session.copilotMessage = `${button.textContent.trim().split(/\s{2,}/)[0]} selected from fixture library. Placement is outside G03A.`;
        refresh();
      });
    });
  }

  function refreshPreviewBridge() {
    if (!previewBridge) return;
    const panel = root.querySelector("[data-preview-bridge-panel]");
    panel.innerHTML = renderPreviewBridgePanel(previewBridge);
    bindPreviewBridgePanel(panel, previewBridge, refreshPreviewBridge);

    const state = previewBridge.getState();
    root.dataset.previewBridgeState = state.connectionState;
    const projection = root.querySelector("[data-runtime-preview-projection]");
    const accepted = state.lastAcceptedPreview?.preview;
    projection.classList.toggle("is-frozen", state.frozenPreview);
    root.querySelector("[data-runtime-preview-title]").textContent = accepted
      ? `ACCEPTED RUNTIME PREVIEW p${state.lastAcceptedPreviewRevision}`
      : "NO ACCEPTED RUNTIME PREVIEW";
    root.querySelector("[data-runtime-preview-focus]").textContent = accepted
      ? accepted.focusStableId
      : state.staleOrRejectReason;
    root.querySelector("[data-runtime-preview-binding]").textContent =
      `${state.runtimeSessionEpoch} · SOURCE r${state.sourceRevision} · READ ONLY`;
  }

  function refresh() {
    root.querySelector('[data-panel="hierarchy"]').innerHTML = renderHierarchy(session);
    root.querySelector('[data-panel="assets"]').innerHTML = renderAssets();
    root.querySelector('[data-panel="inspector"]').innerHTML = renderInspector(session);
    root.querySelector('[data-panel="issues"]').innerHTML = renderIssues(session);
    root.querySelector('[data-panel="copilot"]').innerHTML = renderCopilot(session);
    root.querySelector('[data-panel="history"]').innerHTML = renderHistory(session);

    const selected = session.getSelectedEntity();
    const state = session.getState();
    root.querySelector("[data-selected-overlay]").textContent = selected.label;
    root.querySelector("[data-selected-id]").textContent = selected.stableId;
    root.querySelector("[data-footer-selection]").textContent = selected.stableId;
    root.querySelector("[data-revision-footer]").textContent = `r${state.revision} / p${state.previewRevision}`;
    viewport.setSelection(selected.stableId);
    for (const entity of session.getEntities()) {
      viewport.updateEntity(entity.stableId, entity.position);
    }
    bindPanelEvents();
    refreshPreviewBridge();
    root.dataset.appReady = "true";
  }

  refresh();
  return { session, viewport, topology };
}
