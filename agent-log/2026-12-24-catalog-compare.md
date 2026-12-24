# Catalog and comparison
2026-12-24 · `feat/catalog-compare` · PR into `dev`

**Asked:** in a catalog, let the customer pick 2 or 3 models and compare their sizes, material, doors and price, with the differences between them highlighted.

**Done:** there was no catalog, so one was added. `backend/app/catalog.py` holds 5 ready-made designs; `GET /api/catalog` returns each one's design, geometry and price range, computed by the same rules and price list as any design. `/catalog` in the frontend shows them with a flat front drawing; ticking 2 or 3 opens a comparison table grouped into sizes, material, doors, inside and price.

**Agents**
- `security-review` would have seen an empty diff, so a general-purpose agent read `git diff --cached` with its instructions: no high or medium findings. It confirmed the catalog sends only what `customer_view` already sends (no lines, margin or settings) and that every name and id is escaped.

**Decisions**
- Agent: the 5 models, their names and blurbs are a proposal. The carpenter has to approve them. A test checks every one breaks no rule and can be priced at the starting values.
- Agent: the frontend only compares the texts the server's numbers give, and marks the lowest range; it calculates nothing.
- Agent: a row that differs is labelled "שונה"; inside it only the value no other model shares is highlighted, so with two hinged and one sliding only "sliding" stands out. "Only what differs" hides the rest.
- Agent: the front drawings in the comparison share one scale, so size differences show at a glance.
- Agent: no "start planning from this model" yet. The catalog leads to the normal start form.

**Went wrong**
- Docker was missing, so the full suites could not run at first. The user installed Docker Desktop, which now installs per user in `%LOCALAPPDATA%\Programs\DockerDesktop`, not `Program Files`: look there first. Its `docker.exe` is not on the PATH of the agent's shell.
- An array was joined to a string with `+`, which printed ",,," that the browser pushed out above the table. Found only from a screenshot; the e2e test now checks for stray text beside the table.
- The global rule `td:last-child{white-space:nowrap}` made the comparison overflow on a phone. Overridden for `.compare`.
- Playwright treats `aria-disabled="true"` as disabled and waits forever on a click. Assert `toBeDisabled()` instead of clicking.
- Hidden text in a label (`.sr`, absolutely positioned) adds a space to the accessible name: "להשוואה : name".

**Checked:** 56 backend tests (coverage 97%), frontend build, all 8 browser tests (1 new) on the local app with the local database.

**Open**
- The carpenter's approval of the 5 models.
- Starting a plan from a catalog model.
- No axe-core or real screen reader run on the new page.
