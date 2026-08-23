# G03B evidence package

This directory is reserved for the four browser-visible states of the isolated,
versioned, read-only Preview Bridge v1 spike:

1. `connected-ready`;
2. `stale-revision-rejected`;
3. `disconnected-frozen-preview`;
4. `runtime-restart-new-epoch`.

Run `npm run evidence:g03b` after `npm ci`. The command builds the production
bundle, drives only visible Hybrid-route controls, captures each state at
1920×1080 with DPR 1, records browser errors and external requests, verifies
PNG dimensions and SHA-256 identities, and writes `manifest.json`.

The hashes prove file identity only. They do not establish visual quality or a
performance result. The G03A evidence package is historical and must not be
regenerated or modified by this command.
