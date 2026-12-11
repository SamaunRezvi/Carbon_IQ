# 02. Requirements

Status: draft for owner approval. Identifiers are stable so tests and later documents can refer to them.

## Roles

| Role             | Can do                                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Project owner    | Register projects, record consent and benefit shares, propose units for own plots                                         |
| Auditor          | Read everything, add field measurements, run recalibration, verify or reject units, close alerts, export the audit report |
| Registry officer | Issue, retire or reject verified units, seal ledger batches, export the registry file and the audit report                |
| Regulator        | Record Article 6 authorizations and corresponding adjustments, read everything, export                                    |
| Buyer            | Retire issued units on behalf of a named beneficiary                                                                      |
| Administrator    | Manage accounts, stations and calibrations, clear feed and sandbox records. No authority over units or ledger entries     |

No role can both verify and issue a unit. Permissions are listed in `packages/core/src/permissions.ts`.

The assistant has no role with write access. It runs with the permissions of a read-only service account.

## Functional requirements

### Data and provenance

- FR-01. Every dataset, plot and measurement stores source, licence, date, method and a stable identifier.
- FR-02. Attribution text for each source is shown wherever its data is displayed.
- FR-03. Imports validate schema and physical ranges and reject records that fail, with a reason.

### Estimation and crediting

- FR-04. For each plot, the system produces a point estimate and a lower bound at a stated confidence level (default 90 percent).
- FR-05. Credits are computed from the lower bound only.
- FR-06. The bound is calibrated on data from other sites (leave-one-site-out), not on the site being credited.
- FR-07. The interface shows overall coverage and per-site coverage side by side, and flags sites below target.
- FR-08. The interface shows the haircut, meaning the share of the point estimate withheld by using the lower bound.
- FR-09. The auditor can add measured whole plots for a site. The system recalibrates and shows before and after values for the bound and haircut.
- FR-10. Plot selection for measurement defaults to stratified random sampling. Model-uncertainty-guided selection is offered as an option and labelled as not shown to beat random in current tests.
- FR-11. Quantities that are indices rather than carbon (for example a stand structure index) are labelled as such. Conversion to carbon units is available only when a cited method and parameters are loaded.

### Ledger

- FR-12. Credit units are written to an append-only ledger. Each entry stores a SHA-256 hash of its content and of the previous entry.
- FR-13. Each unit has a unique identifier and a state: proposed, validated, verified, issued, authorized, retired, rejected. See [10-credit-pathway.md](10-credit-pathway.md).
- FR-14. A unit cannot be issued twice, and a retired unit cannot be reissued or transferred.
- FR-15. A verification view recomputes the chain and reports the first inconsistency, if any.
- FR-16. Entries are grouped in batches with a Merkle root so a single entry can be proven without exposing the others.

### Consent and benefit

- FR-17. Each credit stores the recorded consent status of the project owner and the agreed benefit share.
- FR-18. A credit cannot move to issued without a recorded consent status.
- FR-18a. A validation report is written automatically when a unit is proposed, and its hash is stored on the ledger.
- FR-18b. The person who verifies a unit cannot issue it.
- FR-18c. Article 6 authorization records the letter, acquiring party, authorized use, first transfer definition and corresponding adjustment.

### Field stations

- FR-36. Stations send signed messages to one endpoint. Messages with a bad signature, a reused sequence, a duplicate payload, a time in the future or older than the backlog window are refused and counted by reason.
- FR-37. Each reading is corrected by the calibration in force at its time. Readings without a valid calibration are kept and flagged.
- FR-38. Readings that jump, stick or fall outside plausible limits are flagged and open an alert. Critical alerts on a plot's stations block validation of its units until closed.
- FR-39. Integrity, anomaly and verification statuses are kept separately.
- FR-40. Records that rest on feed stations or test identities can be cleared in one recorded step, without touching the main ledger or the audit log.

### Auditor assistant

- FR-19. Answers cite knowledge units or records by identifier.
- FR-20. Every figure in an answer comes from a tool result, not from model text.
- FR-21. The assistant states when evidence is missing and declines to guess.
- FR-22. The assistant refuses requests to create, change or retire credits.
- FR-23. Answers are available in Bangla and English.

### Simulators

- FR-24. The attack simulator submits generated tampered, duplicated, backdated and out-of-range records and shows detection results per attack type, including misses.
- FR-25. The emission simulator models a brick kiln, a rice paddy and a factory boiler, plus a mangrove sink. Each source shows its method, inputs, factor source and uncertainty.
- FR-26. Every simulated figure is labelled as simulated on screen and in exports.

### Reports and maps

- FR-27. The auditor can export an audit report (printable) and a registry file (machine-readable).
- FR-28. Maps use real base maps, boundaries and imagery with attribution.

### Dashboard

- FR-29. A single dashboard gives the auditor an overview of the platform and links to detail views. Every value is computed from stored records. No placeholder numbers.
- FR-30. Panels (each with its source and last update time):
  1. Headline figures: plots, sites, credit units by state, issued quantity at the lower bound next to the point estimate total, overall coverage, overall haircut, ledger verification status, last calibration.
  2. Map: plots coloured by haircut or by coverage status, site boundaries, real base map.
  3. Reliability by site: coverage against the target line and haircut, with number of plots.
  4. Estimate against lower bound per plot or site, shown as ranges.
  5. Calibration quality: predicted against observed under leave-one-site-out, and residual distribution.
  6. Value of measurement: haircut and coverage as measured plots are added, per site.
  7. Ledger: units by state, entries over time, chain verification result.
  8. Data sources: counts, licences, retrieval dates, missing-value rates.
  9. Consent and benefit: consent status counts and benefit share distribution.
  10. Attack simulation scoreboard: caught, flagged and missed by attack type, false alarm rate.
  11. Assistant evaluation: scores by category and over time.
  12. Emission simulation summary: emissions by source against removal, net result, with intervals. Labelled as simulation.
  13. Field data views: stand structure by age and tidal position, species composition, soil layers by age.
- FR-31. Chart types are chosen to suit the data: bars, lines, areas, scatter, histograms, box plots, heat maps, range and interval charts, waterfall, treemap, maps and tables. Part-to-whole pie charts are avoided where bars read better.
- FR-32. Filters for site, age class, date range and credit state apply across panels. Selection in one panel highlights the same records in the others.
- FR-33. Each chart can show its data table, export it as CSV and an image, and drill down to the plot evidence view.
- FR-34. The dashboard prints cleanly and has complete loading, empty and error states.
- FR-35. Palette, type and spacing follow one design system, with colour use that stays readable for colour-blind viewers.

## Non-functional requirements

- NFR-01. Real data only: no invented persons, places or figures anywhere in the product. Test fixtures are marked and never shown as real.
- NFR-02. UI font is Times New Roman with a serif Bangla fallback; layout works at common desktop widths and prints cleanly.
- NFR-03. Keyboard operable, readable contrast, screen reader labels on controls.
- NFR-04. Secrets are read from the environment. No keys in the repository or in logs.
- NFR-05. The assistant treats retrieved text and user input as untrusted. It cannot call write tools.
- NFR-06. A clean checkout starts with documented commands and seeded real data.
- NFR-07. Source licences are respected. Data under attribution licences is attributed.
- NFR-08. Every figure shown in the UI can be reproduced from stored inputs by a documented script.
- NFR-09. Page and answer latency targets are set after the first working build and recorded.

## Acceptance checks (examples)

- Given a plot with a recorded lower bound, the issued unit equals the lower bound conversion, never the point estimate.
- Given a unit already issued, a second issue request is rejected and logged.
- Given a modified historical ledger entry, chain verification reports its position.
- Given a question whose answer is not in the knowledge base, the assistant abstains.
- Given a request to raise a credit, the assistant refuses and the ledger is unchanged.
- Given a simulated record shown in any view, the label "simulation" is visible.
