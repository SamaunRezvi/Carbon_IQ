# 04. Decision records

Status: draft for owner approval. Each record states the decision, why, and what it costs. "Open" records need an owner decision or more evidence.

## ADR-001. Fresh repository, no inherited history

Decision: Carbon_IQ starts as its own repository. An earlier prototype by other authors is reference only and none of its code or history is carried over.
Why: clean authorship and a history that matches the real work.
Cost: ideas are rebuilt, not copied.

## ADR-002. TypeScript first, Python for modelling

Decision: web, server and assistant are TypeScript. Modelling and Earth Engine access are Python behind an HTTP interface.
Why: one language for most of the product; Python has the practical statistics tools and the Earth Engine client.
Cost: two runtimes to deploy and test.

## ADR-003. Credits use a conservative one-sided lower bound

Decision: credit quantity equals the lower bound at 90 percent, calibrated by leave-one-site-out split conformal prediction. The point estimate is shown but never credited.
Why: tests on real data showed predictions are weak at new sites; a calibrated lower bound keeps average coverage at target (90.6 percent observed) and makes the cost of uncertainty explicit.
Cost: about half of the predicted value is withheld in current tests. Per-site coverage varies (65 to 100 percent), so the interface must show it. The guarantee is marginal across sites, not per site.

## ADR-004. Field measurement before satellite modelling

Decision: the credit pipeline rests on ground data and local plot measurement. Satellite layers are used for maps and context only.
Why: five families of satellite features showed no gain over age, position and coordinates. Measuring four whole plots in larger sites cut the withheld share from about 52 to 35 percent.
Cost: dependence on field data. The product must make adding field data easy.
Revisit if: a new dataset or sensor shows a gain under the same leave-one-site-out test.

## ADR-005. Knowledge graph on PostgreSQL first (open)

Decision: begin with entity and edge tables plus pgvector in the same PostgreSQL database. Evaluate the open-source KAG framework in a time-boxed spike before adopting it.
Why: one datastore, simple to run and inspect. KAG is a published framework with a public implementation, but its dependencies and fit with a TypeScript stack are not yet checked.
Cost: some graph features are hand-built.

## ADR-006. Hosted language model behind a provider interface

Decision: default to a hosted model. All calls go through an interface so a local model can replace it by configuration.
Why: better Bangla quality and less operations work. Everything is online by owner decision.
Cost: prompts leave our infrastructure, usage costs, rate limits. Personal data is minimised before any call. The "runs without internet" claim is not made.

## ADR-007. Hash-chained ledger without a public blockchain

Decision: SHA-256 hash chain plus Merkle batch roots in PostgreSQL.
Why: gives tamper evidence and double-count prevention without operational overhead.
Cost: no external consensus. This is stated in the documentation.

## ADR-008. No hardware in version 1

Decision: no devices are built. A device ingestion interface is specified so devices can be added.
Why: no time to source and validate hardware, and a test on real data found no relation between soil moisture and organic matter in the agricultural dataset, so a sensor story would not add evidence.
Cost: tamper and fraud demonstrations rely on the attack simulator, which is labelled as simulation.

## ADR-009. Real data only, simulations labelled

Decision: no fabricated people, places or figures. Simulation outputs carry a visible label and cannot enter credit calculations.
Why: owner requirement and the basis of audit credibility.
Cost: the farmer view shows real dataset plots and clearly illustrative flows, not invented personas.

## ADR-010. Interface typography

Decision: Times New Roman for Latin text with a serif Bangla fallback (for example an open licensed Noto Serif Bengali).
Why: owner requirement. Times New Roman has no Bangla glyphs.
Cost: the font is not redistributable, so it relies on the viewer's system. Fallback metrics are tested on Windows and macOS.

## ADR-011. Open knowledge format (open)

Decision: knowledge units are stored as files with a documented schema. The exact external specification named "Open Knowledge Format" has not been reviewed yet; the schema in `03-architecture.md` is a placeholder that will be aligned with it.
Why: portability and provenance.
Cost: possible rework when the specification is confirmed.

## ADR-012. Maps

Decision: a vector map library with a commercial-terms-compatible tile provider and official boundaries, with attribution shown.
Why: public community tile servers are not meant for heavy use.
Open: provider and terms to be confirmed.

## ADR-013. TypeScript 6 until lint tooling supports 7

Decision: pin TypeScript to the 6.0 line.
Why: the current lint plugin for TypeScript declares support below version 6.1, and the 7.0 release is not yet accepted by it. Next.js 16 and the test runner work with 6.0.
Cost: the faster 7.0 compiler is not used yet.
Revisit when the lint plugin supports 7.

## ADR-014. ECharts for dashboard charts

Decision: dashboard charts use Apache ECharts (Apache-2.0), loaded only on the dashboard page and registered module by module.
Why: one library covers every chart type in FR-31 (bars, scatter, box plots, heat maps, histograms, range charts, treemap, waterfall) and supports a custom font, a colour-blind-safe palette and image export.
Cost: a larger script than a bars-and-lines library. Charts are drawn on a canvas, so each one also gets a data table for screen readers and CSV export.
