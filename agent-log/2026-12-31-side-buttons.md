# Planner buttons beside the wardrobe
2026-12-31 · `feat/side-buttons`, from local `dev` · no PR yet

**Asked:** the buttons over the wardrobe go to the right, one under the other, and never hide it, also when it is turned.

**Done:** `.tools` left the 3D stage for a column beside it (`#view`); on a phone it is rows under the picture. The voice command buttons moved under the picture.

**Went wrong:** `light.spec` "the light follows the doors" is flaky: it failed 4 of 5 times on `dev` without this change and 1 of 5 with it. Not fixed.

**Checked:** build, 20 unit tests, `access`, `flow`, `figure` (8 passed). `commands` and `light` passed except the flaky one. The other browser files, the backend tests and a security review were not run.

**Open:** turned far to one side, the woman covers part of the wardrobe. No PR.
