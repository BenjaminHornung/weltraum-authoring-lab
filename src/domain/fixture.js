import { createValidationIssue } from "./contracts.js";

export const FIXTURE_META = Object.freeze({
  fixtureId: "g03a-hestia-outpost",
  fixtureVersion: "1.0.0",
  seed: "hestia-authoring-fixture-037",
  worldDigest: "fixture:6f4d2c7b",
});

export const FIXTURE_ROOT = Object.freeze({
  stableId: "scene:hestia-outpost",
  label: "Hestia Survey Outpost",
  type: "Scene",
});

export const FIXTURE_ENTITIES = Object.freeze([
  Object.freeze({
    stableId: "entity:foundation-deck",
    parentStableId: FIXTURE_ROOT.stableId,
    label: "Foundation Deck",
    type: "Block Platform",
    position: Object.freeze({ x: 0, y: 0.25, z: 0 }),
    size: Object.freeze({ x: 7, y: 0.5, z: 5 }),
    color: 0x7d8792,
    tags: Object.freeze(["fixture", "structure"]),
  }),
  Object.freeze({
    stableId: "entity:habitat-module",
    parentStableId: FIXTURE_ROOT.stableId,
    label: "Habitat Module A",
    type: "Voxel Stamp",
    position: Object.freeze({ x: -1.5, y: 1.25, z: 0 }),
    size: Object.freeze({ x: 3, y: 2, z: 2.5 }),
    color: 0xa66e45,
    tags: Object.freeze(["fixture", "habitat"]),
  }),
  Object.freeze({
    stableId: "entity:relay-tower",
    parentStableId: FIXTURE_ROOT.stableId,
    label: "Relay Tower",
    type: "Block Assembly",
    position: Object.freeze({ x: 1.75, y: 2.25, z: -0.75 }),
    size: Object.freeze({ x: 0.75, y: 4, z: 0.75 }),
    color: 0x4f7699,
    tags: Object.freeze(["fixture", "utility"]),
  }),
  Object.freeze({
    stableId: "entity:solar-array",
    parentStableId: FIXTURE_ROOT.stableId,
    label: "Solar Array 02",
    type: "Block Assembly",
    position: Object.freeze({ x: 1.75, y: 0.85, z: 1.5 }),
    size: Object.freeze({ x: 3, y: 0.25, z: 1.25 }),
    color: 0xd4b879,
    tags: Object.freeze(["fixture", "power"]),
  }),
  Object.freeze({
    stableId: "entity:cargo-stack",
    parentStableId: FIXTURE_ROOT.stableId,
    label: "Cargo Stack",
    type: "Voxel Stamp",
    position: Object.freeze({ x: -2.75, y: 0.75, z: 1.5 }),
    size: Object.freeze({ x: 1, y: 1, z: 1 }),
    color: 0xd4b879,
    tags: Object.freeze(["fixture", "prop"]),
  }),
]);

export const STAMP_FIXTURES = Object.freeze([
  Object.freeze({
    stableId: "stamp:habitat-block",
    label: "Habitat Block",
    category: "Structures",
    footprint: "3 × 2 × 2.5 m",
    color: "shell",
  }),
  Object.freeze({
    stableId: "stamp:relay-mast",
    label: "Relay Mast",
    category: "Utilities",
    footprint: "0.75 × 4 × 0.75 m",
    color: "stairs",
  }),
  Object.freeze({
    stableId: "stamp:cargo-cube",
    label: "Cargo Cube",
    category: "Props",
    footprint: "1 × 1 × 1 m",
    color: "roof",
  }),
  Object.freeze({
    stableId: "stamp:foundation-tile",
    label: "Foundation Tile",
    category: "Structures",
    footprint: "1 × 0.5 × 1 m",
    color: "platform",
  }),
]);

export const VALIDATION_ISSUES = Object.freeze([
  createValidationIssue({
    issueId: "issue-001",
    severity: "warning",
    code: "CLEARANCE_UNVERIFIED",
    message: "Relay sweep clearance uses a fixture-only validation rule.",
    stableId: "entity:relay-tower",
  }),
  createValidationIssue({
    issueId: "issue-002",
    severity: "warning",
    code: "ACCESS_RADIUS_OVERLAP",
    message: "Solar Array 02 overlaps the mocked service access radius.",
    stableId: "entity:solar-array",
  }),
  createValidationIssue({
    issueId: "issue-003",
    severity: "info",
    code: "FIXTURE_PROVENANCE",
    message: "All stamps are deterministic placeholders without product provenance.",
    stableId: "entity:habitat-module",
  }),
]);

export function createFixtureEntityMap() {
  return new Map(
    FIXTURE_ENTITIES.map((entity) => [
      entity.stableId,
      {
        ...entity,
        position: { ...entity.position },
        size: { ...entity.size },
        tags: [...entity.tags],
      },
    ]),
  );
}
