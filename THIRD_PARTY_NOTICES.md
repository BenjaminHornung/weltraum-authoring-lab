# Third-party notices

This isolated prototype contains no copied product, voxel-lab, concept-art, font,
texture, audio, or third-party source assets. The block scene, interface, fixture
data, and mock command implementation were authored for this repository.

Direct packages are pinned exactly in `package.json` and `package-lock.json`:

| Package | Version | Role | License | Upstream |
| --- | ---: | --- | --- | --- |
| `three` | 0.185.1 | Browser-only reference renderer | MIT | https://github.com/mrdoob/three.js/tree/r185 |
| `vite` | 8.2.1 | Development and production build | MIT | https://github.com/vitejs/vite |
| `vitest` | 4.1.10 | Unit tests | MIT | https://github.com/vitest-dev/vitest |
| `@playwright/test` | 1.62.1 | Browser E2E and evidence capture | Apache-2.0 | https://github.com/microsoft/playwright |

The package lock records transitive dependency versions. This notice is a
technical inventory, not legal advice. D-037 did not select a license for this
repository's original source, so this commit does not add or imply one.
