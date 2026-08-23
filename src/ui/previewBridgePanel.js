import "./previewBridgePanel.css";

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function displayRevision(value) {
  return value === null ? "NONE" : `p${value}`;
}

function renderCapabilityAvailability(capabilities) {
  return capabilities
    .map(
      ({ capability, available }) => `
        <li class="${available ? "is-available" : "is-missing"}">
          <span aria-hidden="true">${available ? "✓" : "×"}</span>
          <code>${escapeHtml(capability)}</code>
        </li>
      `,
    )
    .join("");
}

function renderProjectionSummary(state) {
  const preview = state.lastAcceptedPreview?.preview;
  if (!preview) {
    return `<span class="bridge-empty-projection">No accepted Runtime Preview</span>`;
  }
  return `
    <span>${preview.entities.length} read-only fixture entities</span>
    <code>${escapeHtml(preview.focusStableId)}</code>
  `;
}

export function renderPreviewBridgePanel(harness) {
  const state = harness.getState();
  const canDeliver =
    state.activeRuntimeSessionEpoch !== null &&
    ["ready", "stale"].includes(state.connectionState);
  const canRejectRevision = canDeliver && state.runtimeHasPreview;
  const canDisconnect = state.activeRuntimeSessionEpoch !== null;
  const canConnect = state.connectionState !== "ready";
  const sourceBinding = `${state.sourceBinding.fixtureId}@${state.sourceBinding.fixtureVersion} / ${state.sourceBinding.rootStableId}`;

  return `
    <div class="bridge-authority-boundary">
      <span class="bridge-kicker">EXPLICIT AUTHORITY BOUNDARY</span>
      <strong>RUNTIME PREVIEW → SHELL PROJECTION</strong>
      <p>READ ONLY · LOCAL DETERMINISTIC MOCK · NO WORLD AUTHORITY</p>
      <div class="bridge-state-row">
        <span
          class="bridge-state state-${state.connectionState}"
          data-testid="bridge-connection-state"
          data-state="${state.connectionState}"
        >${state.connectionState}</span>
        <span
          class="bridge-freeze-state ${state.frozenPreview ? "is-frozen" : ""}"
          data-testid="bridge-frozen-preview"
        >${state.frozenPreview ? "FROZEN / STALE" : "NOT FROZEN"}</span>
      </div>
      <div class="bridge-projection-summary" data-testid="bridge-projection-summary">
        ${renderProjectionSummary(state)}
      </div>
    </div>

    <dl class="bridge-contract-facts" aria-label="Preview Bridge v1 contract facts">
      <div><dt>Contract</dt><dd><code>${escapeHtml(state.contractId)}</code></dd></div>
      <div><dt>Contract version</dt><dd data-testid="bridge-contract-version">${escapeHtml(state.contractVersion)}</dd></div>
      <div><dt>Runtime Session Epoch</dt><dd data-testid="bridge-runtime-epoch">${escapeHtml(state.runtimeSessionEpoch ?? "UNBOUND")}</dd></div>
      <div><dt>Active Epoch binding</dt><dd data-testid="bridge-active-epoch">${escapeHtml(state.activeRuntimeSessionEpoch ?? "UNBOUND")}</dd></div>
      <div class="bridge-wide-fact"><dt>SourceBinding</dt><dd data-testid="bridge-source-binding"><code>${escapeHtml(sourceBinding)}</code></dd></div>
      <div><dt>Source Revision</dt><dd data-testid="bridge-source-revision">r${state.sourceRevision}</dd></div>
      <div><dt>Last accepted Preview</dt><dd data-testid="bridge-last-preview-revision">${displayRevision(state.lastAcceptedPreviewRevision)}</dd></div>
      <div class="bridge-wide-fact"><dt>Content digest</dt><dd data-testid="bridge-content-digest"><code>${escapeHtml(state.contentDigest)}</code></dd></div>
      <div class="bridge-wide-fact bridge-reason"><dt>Stale / reject reason</dt><dd data-testid="bridge-reject-reason" aria-live="polite"><code>${escapeHtml(state.staleOrRejectReason)}</code></dd></div>
    </dl>

    <div class="bridge-controls">
      <div class="bridge-capabilities">
        <span class="bridge-kicker">CAPABILITY AVAILABILITY</span>
        <ul data-testid="bridge-capabilities">${renderCapabilityAvailability(state.capabilityAvailability)}</ul>
      </div>
      <div class="bridge-actions" aria-label="Deterministic Preview Bridge mock actions">
        <button type="button" data-bridge-action="connect" data-testid="bridge-connect" ${canConnect ? "" : "disabled"}>Connect</button>
        <button type="button" data-bridge-action="disconnect" data-testid="bridge-disconnect" ${canDisconnect ? "" : "disabled"}>Disconnect</button>
        <button type="button" data-bridge-action="degraded" data-testid="bridge-negotiate-degraded">Negotiate degraded capability set</button>
        <button type="button" data-bridge-action="valid" data-testid="bridge-deliver-valid" ${canDeliver ? "" : "disabled"}>Deliver next valid Preview</button>
        <button type="button" data-bridge-action="duplicate" data-testid="bridge-deliver-duplicate" ${canRejectRevision ? "" : "disabled"}>Deliver duplicate revision</button>
        <button type="button" data-bridge-action="out-of-order" data-testid="bridge-deliver-out-of-order" ${canRejectRevision ? "" : "disabled"}>Deliver out-of-order revision</button>
        <button type="button" data-bridge-action="wrong-source" data-testid="bridge-deliver-wrong-source" ${canDeliver ? "" : "disabled"}>Deliver wrong SourceBinding</button>
        <button type="button" data-bridge-action="restart" data-testid="bridge-restart-runtime">Restart mock Runtime</button>
      </div>
    </div>
  `;
}

const ACTIONS = Object.freeze({
  connect: (harness) => harness.connect(),
  disconnect: (harness) => harness.disconnect(),
  degraded: (harness) => harness.negotiateDegradedCapabilitySet(),
  valid: (harness) => harness.deliverNextValidPreview(),
  duplicate: (harness) => harness.deliverDuplicatePreview(),
  "out-of-order": (harness) => harness.deliverOutOfOrderPreview(),
  "wrong-source": (harness) => harness.deliverWrongSourcePreview(),
  restart: (harness) => harness.restartMockRuntime(),
});

export function bindPreviewBridgePanel(panel, harness, refresh) {
  panel.querySelectorAll("[data-bridge-action]").forEach((button) => {
    button.addEventListener("click", () => {
      ACTIONS[button.dataset.bridgeAction](harness);
      refresh();
    });
  });
}
