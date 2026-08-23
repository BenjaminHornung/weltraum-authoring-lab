export const TOPOLOGIES = Object.freeze({
  developer: Object.freeze({
    id: "developer",
    number: "01",
    label: "Separate Developer App",
    shortLabel: "Developer App",
    eyebrow: "Standalone process boundary",
    route: "/?topology=developer",
    channel: "Local fixture adapter",
    coupling: "LOW COUPLING",
    contextTitle: "AUTHORING DESKTOP",
    contextDetail: "Dedicated shell · independent lifecycle · local mock preview",
  }),
  embedded: Object.freeze({
    id: "embedded",
    number: "02",
    label: "Embedded Runtime Workspace",
    shortLabel: "Embedded Workspace",
    eyebrow: "In-process workspace boundary",
    route: "/?topology=embedded",
    channel: "In-process mock adapter",
    coupling: "HIGH CONTEXT",
    contextTitle: "HESTIA RUNTIME / EDIT MODE",
    contextDetail: "Gameplay frame retained · editor docks inside runtime chrome",
  }),
  hybrid: Object.freeze({
    id: "hybrid",
    number: "03",
    label: "Hybrid Shell + Embedded Preview",
    shortLabel: "Hybrid",
    eyebrow: "Versioned preview bridge boundary",
    route: "/?topology=hybrid",
    channel: "Read-only Preview Bridge v1",
    coupling: "EXPLICIT BRIDGE",
    contextTitle: "DEVELOPER SHELL ↔ RUNTIME PREVIEW",
    contextDetail: "Separate authoring lifecycle · local Runtime mock · explicit revision adoption",
  }),
});

export function resolveTopology(search) {
  const params = new URLSearchParams(search);
  const requested = params.get("topology") || "developer";
  if (!Object.hasOwn(TOPOLOGIES, requested)) {
    return { topology: TOPOLOGIES.developer, invalid: requested };
  }
  return { topology: TOPOLOGIES[requested], invalid: null };
}
