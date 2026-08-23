import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";

const root = process.cwd();
const evidenceDir = resolve(root, "evidence/g03b");
const captures = [
  ["connected-ready", "01-connected-ready.png"],
  ["stale-revision-rejected", "02-stale-revision-rejected.png"],
  ["disconnected-frozen-preview", "03-disconnected-frozen-preview.png"],
  ["runtime-restart-new-epoch", "04-runtime-restart-new-epoch.png"],
];

function readPngMetadata(path) {
  const bytes = readFileSync(path);
  if (bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
    throw new Error(`${basename(path)} is not a PNG`);
  }
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    sha256: createHash("sha256").update(bytes).digest("hex"),
    bytes: bytes.byteLength,
  };
}

const captureRecords = captures.map(([state, filename]) => ({
  state,
  path: `evidence/g03b/${filename}`,
  ...readPngMetadata(resolve(evidenceDir, filename)),
}));

for (const capture of captureRecords) {
  if (capture.width !== 1920 || capture.height !== 1080) {
    throw new Error(`${capture.path} must be exactly 1920x1080`);
  }
}

const browserErrors = JSON.parse(
  readFileSync(resolve(evidenceDir, "browser-errors.json"), "utf8"),
);
const externalRequests = JSON.parse(
  readFileSync(resolve(evidenceDir, "external-requests.json"), "utf8"),
);
const captureEnvironment = JSON.parse(
  readFileSync(resolve(evidenceDir, "capture-environment.json"), "utf8"),
);
const captureIds = captures.map(([state]) => state);
for (const [label, record] of [
  ["browser-errors.json", browserErrors],
  ["external-requests.json", externalRequests],
]) {
  const keys = Object.keys(record).sort();
  if (
    keys.length !== captureIds.length ||
    keys.some((key, index) => key !== [...captureIds].sort()[index])
  ) {
    throw new Error(`${label} must contain exactly the four G03B capture states`);
  }
}
for (const [state, errors] of Object.entries(browserErrors)) {
  if (!Array.isArray(errors) || errors.length !== 0) {
    throw new Error(`Browser errors are not empty for ${state}`);
  }
}
for (const [state, requests] of Object.entries(externalRequests)) {
  if (!Array.isArray(requests) || requests.length !== 0) {
    throw new Error(`External requests are not empty for ${state}`);
  }
}
if (
  captureEnvironment.browserEngine !== "chromium" ||
  captureEnvironment.viewport?.width !== 1920 ||
  captureEnvironment.viewport?.height !== 1080 ||
  captureEnvironment.deviceScaleFactor !== 1
) {
  throw new Error("Capture environment must be Chromium at 1920x1080 and DPR 1");
}

const packageJson = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
const manifest = {
  schemaVersion: "g03b-evidence-manifest-v1",
  scope: "G03B isolated versioned read-only Preview Bridge spike",
  basisRepository: "https://github.com/BenjaminHornung/weltraum-authoring-lab",
  basisSha: "b220c614d169055db93b8fd8fe266935fb96ab32",
  sourceIdentity: "the enclosing Git commit; intentionally not self-hashed",
  topology: "hybrid",
  contract: {
    contractId: "hestia.read-only-preview-bridge",
    contractVersion: "1.0.0",
    runtimeSessionEpochs: ["runtime-epoch-0001", "runtime-epoch-0002"],
    sourceBinding: {
      fixtureId: "g03a-hestia-outpost",
      fixtureVersion: "1.0.0",
      rootStableId: "scene:hestia-outpost",
    },
    sourceRevision: 12,
    requiredCapabilities: [
      "ordered-preview-revisions.v1",
      "preview.read.v1",
      "source-binding.v1",
    ],
  },
  toolchain: {
    three: packageJson.dependencies.three,
    vite: packageJson.devDependencies.vite,
    vitest: packageJson.devDependencies.vitest,
    playwright: packageJson.devDependencies["@playwright/test"],
  },
  captureEnvironment,
  browserErrors,
  externalRequests,
  captures: captureRecords,
  assertions: {
    performanceClaim: "NONE",
    productAuthority: "NONE",
    worldAuthority: "NONE",
    runtimeMutation: "NONE",
    productNetwork: "NONE",
    automaticReconnect: "NONE",
    ownerHumanVisualReview: "PENDING",
  },
};

writeFileSync(
  resolve(evidenceDir, "manifest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
  "utf8",
);

console.log(`Validated ${captureRecords.length} G03B captures and wrote evidence/g03b/manifest.json`);
