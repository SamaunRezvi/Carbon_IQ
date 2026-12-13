# 07. Roadmap, risks and resources

Status: draft for owner approval. No calendar dates yet. Phases are ordered by dependency.

## Phases

| Phase                       | Outcome                                                                                                                                 | Exit check                                         |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| 0. Research and feasibility | Real data tests, decisions recorded                                                                                                     | Done as described in `05-science-and-data.md`      |
| 1. Foundations              | Repository, CI, environments, data import with provenance, database schema                                                              | Clean checkout runs; imports validated             |
| 2. Core                     | Estimation service, conservative bounds, per-site reliability view, recalibration with added plots, ledger, consent and benefit records | Acceptance checks for FR-04 to FR-18 pass          |
| 3. Assistant and evaluation | Knowledge base, graph, agent, evaluation harness with first scores                                                                      | Evaluation report committed with results           |
| 4. Attack simulator         | Generators, detectors, scoreboard                                                                                                       | Scoreboard reproducible from a seed                |
| 5. Emission simulator (3D)  | Three sources and the mangrove sink, built one at a time                                                                                | Each source has cited factors and labelled outputs |
| 6. Polish and tuning        | Release checks, training walkthrough, fallback recording, accessibility pass                                                            | Full run from clean start                          |

Phases 3 and 4 can overlap once phase 2 is stable. Phase 5 starts after phase 3 because it depends on the same records.

Phase 6 so far (2026-12-14): the accessibility pass and the release checklist are in `12-release-checklist.md`, and the training walkthrough, which is also the script for the recorded fallback, is in `13-training-walkthrough.md`. The recording itself is still to be made.

## Risks

| Risk                                        | Effect                        | Response                                                                                  |
| ------------------------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------- |
| Bound coverage fails at some sites          | Over-crediting at those sites | Show per-site coverage; recalibrate with measured plots; keep the lower bound rule        |
| Large haircut makes credits look small      | Weak first impression         | State the reason with data; show the effect of measuring a few plots                      |
| No carbon conversion parameters yet         | Index shown instead of carbon | Register for forest database access; label indices clearly                                |
| Loss-on-ignition inconsistency              | Soil results uncertain        | Protocol read; published figure used with the paper's equation, limits shown on the page  |
| Language model errors or cost               | Wrong or missing answers      | Verification node, abstention, evaluation harness, spending limit, swappable provider     |
| Bangla quality of the model                 | Poor Bangla answers           | Test early; keep English fallback                                                         |
| Map tile terms or keys                      | Maps fail in use              | Confirm provider terms; cache fallback tiles under licence                                |
| Network failure for a user                  | Service unusable              | Recorded walkthrough; staging copy                                                        |
| Compiled libraries blocked on some machines | Local setup failures          | Prefer widely available packages; document the pinned environment                         |
| Claims outrun evidence                      | Loss of trust                 | Verification list in `05-science-and-data.md`; literature check before novelty statements |
| Scope growth                                | Late, thin features           | Order of phases; one owner decision to add scope                                          |

## Resources

People (to be filled by the owner): project manager, engineering, data and modelling, design and 3D, reviewer for the evaluation set.

Accounts and services:

- Source hosting: private repository.
- Earth Engine: noncommercial registration in place (Community tier). Valid until mid 2028; re-verification may be asked.
- Language model provider: account and monthly limit to be decided.
- Map tile provider: account to be decided after terms check.
- Hosting: web, container and database providers to be decided.
- Forest database registrations (Bangladesh Forest Information System, FAO microdata): owner action.

Data and licences:

- Attribution text for each source is kept with the data and shown in the product.

## Open decisions for the owner

1. Team roles and who works on which phase.
2. Whether a designer or 3D artist is available for the emission simulator.
3. Language model provider and spending limit.
4. Hosting providers.
5. Registration for the forest databases.
6. Adoption of the open-source knowledge framework after its spike (ADR-005).
7. Confirmation of the knowledge format specification (ADR-011).
