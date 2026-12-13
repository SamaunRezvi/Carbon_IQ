# 10. Credit pathway

How a unit moves from a surveyed plot to a retired credit, who does each step, and what the platform checks at each one. Everything below is built and covered by tests unless the section says otherwise.

## Steps and who takes them

| Step               | Who                 | What the platform does                                                                                                                                             |
| ------------------ | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Register a project | Project holder      | Groups surveyed plots of one site. A plot can be in one project per ledger.                                                                                        |
| Record consent     | Project holder      | One record per party with a claim to the land: status, where the signed paper is kept, a SHA-256 of the agreement text and the benefit share per recipient.        |
| Propose a unit     | Project holder      | Takes the plot's point estimate and the site's bound quantile, sets the quantity to the lower bound, writes the validation report and puts its hash on the ledger. |
| Field check        | Auditor             | The auditor measures the plot and records the value, method and date.                                                                                              |
| Recalibrate a site | Auditor             | Rebuilds the site bound from the auditor's measured plots and keeps the before and after values (FR-09).                                                           |
| Verify             | Auditor             | Links the unit to the auditor's field check of the same plot.                                                                                                      |
| Issue              | Registry officer    | Needs granted consent from every party, a unit in tCO2e, and a different person from the verifier.                                                                 |
| Authorize (Art. 6) | Regulator           | Optional. Records the letter of authorization, acquiring party, authorized use, the first transfer definition and the corresponding adjustment.                    |
| Retire             | Registry or buyer   | Final. Records on whose behalf the reduction is claimed.                                                                                                           |
| Reject             | Auditor or registry | Possible while the unit is under review. A rejected unit frees its plot for a new proposal.                                                                        |

States: proposed, validated, verified, issued, authorized, retired, rejected. Allowed moves:

- proposed to validated or rejected
- validated to verified or rejected
- verified to issued or rejected
- issued to authorized or retired
- authorized to retired

The rules live in `packages/core/src/credits.ts` and are enforced twice: by the event rules when the ledger is replayed, and by database constraints on `credit_unit`.

## The validation report

Written automatically at proposal and kept with its SHA-256 hash. The hash is the payload of the `unit.validated` ledger event, so a report cannot be changed later without breaking the chain. Blocking checks:

1. The plot comes from a cited, licensed dataset.
2. The bound is at a confidence level of at least 0.9.
3. The lower bound lies between zero and the estimate.
4. The quantity equals the lower bound in force for the site, never the estimate.
5. The site's bound held for at least 90% of plots when the site was left out of the model, or an auditor recalibrated the site from measured plots.
6. No open critical alert on the plot's stations.

Recorded but not blocking: whether the unit is in tCO2e from a loaded method, and whether consent is complete. A unit whose report fails stays proposed; the project holder can run validation again after the cause is fixed, or the auditor rejects it.

## Recalibration (FR-09)

The bound at a site is `lower = point x exp(-q)`. The model's cross-site quantile `q` comes from leave-one-site-out residuals. When the auditor measures plots at the site, residuals `ln(point / measured)` give a site quantile by split-conformal rules (the `ceil((n + 1) x 0.9) / n` quantile, never below zero). With fewer than 19 measured plots that quantile is the largest residual, so the platform takes the larger of it and the cross-site quantile: a few measurements can widen the bound but never narrow it. From 19 plots the site's own quantile is used. Code: `packages/core/src/calibration.ts`.

Plots to measure are suggested by stratified random choice over tidal position and age class (FR-10). Uncertainty-guided selection is not offered yet because the per-plot model spread is not stored; in the research runs it did not beat random choice.

## Main and sandbox ledgers

Two independent hash chains with Merkle batches.

- Main: real issuance. Entries can never be changed or deleted; the database refuses it.
- Sandbox: anything made by a test identity, and any unit whose plot has a feed station. Sandbox entries can be removed only by the clear command, which sets a transaction-local flag the database guard checks, and the run is written to the audit log.

Test identities are refused on the main ledger in code (`requireLedgerAccess`).

## Article 6 records

Under the Article 6.2 guidance (decision 2/CMA.3), a participating Party authorizes mitigation outcomes for international transfer, states whether they are for use towards another Party's NDC or for other international mitigation purposes, defines the first transfer (authorization, issuance, or use or cancellation), and applies a corresponding adjustment. The platform records each of these per unit in `authorization_record` and on the ledger. It does not decide authorization; it keeps the national authority's decision with the unit's evidence.

## What is not possible yet, and why

- Issue. The model's quantity is a stand structure index, not carbon (FR-11). A unit in tCO2e needs a carbon method loaded with its citation: allometric equations, wood densities per species, the carbon fraction and the root to shoot treatment. The `conversion_method` table exists; the parameters will be loaded only after they are checked against the original publications. The plot twin already shows biomass carbon with the equations as the source paper reports them, but that figure is not loaded as a conversion method and cannot issue a unit. Until then units can be proposed, validated, verified and rejected, and issue is refused with the reason shown.
- Real accounts. Identity comes from one function, `currentActor`. Today it returns a test identity where those are switched on, and nobody elsewhere, so production is read only. Sign-in replaces the inside of that function.

## Exports (FR-27)

- Registry file: `/api/export/registry` (main ledger) returns every unit, every ledger entry with its hashes, the batch roots and the result of recomputing the chain, so anyone can check the ledger on their own.
- Audit report: the Audit report page in the auditor, registry and regulator workspaces prints cleanly or saves as PDF. Every figure is read from stored records when it is opened.
- Plot evidence in the report (section 6): for every plot behind a unit, the plot's survey facts, a chart of the measured height of each stem, and a table of every tree and sapling with its species, diameter, height, row in the published sheet and number on the field sheet, so an auditor can open the published file and find each value. Nothing in the section is drawn or modelled. Each plot links to its evidence view in the twin and to its records as CSV. Units whose plot is not in the published files are listed with a note instead.
- Stem records file: `/api/export/evidence` returns the same records as CSV, for the plots named with `?plot=` (repeatable) or, with none named, for all 4,384 stems of the published data set. It reads the committed data files, so it works without the database.
