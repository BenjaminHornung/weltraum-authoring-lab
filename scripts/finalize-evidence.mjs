import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";

const root = process.cwd();
const evidenceDir = resolve(root, "evidence/g03a");
const captureNames = [
  "01-separate-developer-app.png",
  "02-embedded-runtime-workspace.png",
  "03-hybrid-shell-preview.png",
  "04-side-by-side-comparison.png",
];

function readPngMetadata(path) {
  const bytes = readFileSync(path);
  const signature = bytes.subarray(0, 8).toString("hex");
  if (signature !== "89504e470d0a1a0a") throw new Error(`${basename(path)} is not a PNG`);
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    sha256: createHash("sha256").update(bytes).digest("hex"),
    bytes: bytes.byteLength,
  };
}

const captures = captureNames.map((name) => ({
  path: `evidence/g03a/${name}`,
  ...readPngMetadata(resolve(evidenceDir, name)),
}));

for (const capture of captures) {
  if (capture.width !== 1920 || capture.height !== 1080) {
    throw new Error(`${capture.path} must be exactly 1920x1080`);
  }
}

const environment = JSON.parse(readFileSync(resolve(evidenceDir, "capture-environment.json"), "utf8"));
const browserErrors = JSON.parse(readFileSync(resolve(evidenceDir, "browser-errors.json"), "utf8"));
for (const [topology, errors] of Object.entries(browserErrors)) {
  if (!Array.isArray(errors) || errors.length !== 0) {
    throw new Error(`Browser errors are not empty for ${topology}`);
  }
}

const packageJson = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
const manifest = {
  schemaVersion: "g03a-evidence-manifest-v1",
  scope: "D-037 / G03A isolated visible authoring lab spike",
  basisRepository: "https://github.com/BenjaminHornung/weltraum-authoring-lab",
  basisSha: "45a3fc412d30ea66844846a2697b084d2365e970",
  sourceIdentity: "the enclosing Git commit; intentionally not self-hashed",
  fixture: {
    id: "g03a-hestia-outpost",
    version: "1.0.0",
    seed: "hestia-authoring-fixture-037",
    worldDigest: "fixture:6f4d2c7b",
  },
  topologies: ["developer", "embedded", "hybrid"],
  contracts: [
    "StableId",
    "Revision",
    "CommandId",
    "PreviewRevision",
    "ValidationIssue",
    "PreparedChangeSet",
    "CommitReceipt",
  ],
  toolchain: {
    three: packageJson.dependencies.three,
    vite: packageJson.devDependencies.vite,
    vitest: packageJson.devDependencies.vitest,
    playwright: packageJson.devDependencies["@playwright/test"],
  },
  captureEnvironment: environment,
  browserErrors,
  captures,
  assertions: {
    performanceClaim: "NONE",
    productAuthority: "NONE",
    worldAuthority: "NONE",
    externalAssets: "NONE",
    ownerHumanVisualReview: "PENDING",
  },
};

writeFileSync(
  resolve(evidenceDir, "manifest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
  "utf8",
);

console.log(`Validated ${captures.length} captures and wrote evidence/g03a/manifest.json`);
