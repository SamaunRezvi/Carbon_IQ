# 01. Product brief

Status: draft for owner approval.

## One line

Carbon_IQ is an auditor-first platform that turns carbon claims in Bangladesh into evidence-backed, conservative credits, and lets an auditor trace every number back to its source.

## The problem

Carbon credits are only worth what buyers believe about them. Verification is the weak point:

- Field verification is slow and expensive, so smallholders and coastal communities rarely reach the market.
- Estimates are often presented as exact. Buyers and regulators cannot see how uncertain a figure is.
- The same reduction can be sold twice, and records can be altered after the fact.
- Much of the verification software is owned abroad and cannot be inspected by Bangladeshi regulators.

Bangladesh pre-launched a draft national carbon market framework at COP30 (November 2025). The full text has not been reviewed for this plan. Press coverage lists blue carbon, afforestation and rice cultivation changes among eligible activities, and raises concerns about local consent and local benefit.

## What we found by testing real data

We tested the core idea on published Bangladesh field data (mangrove plantations and Sundarbans reference plots, 247 surveyed subplots across 9 sites, plus 57 agricultural soil points in Kushtia). Details are in `05-science-and-data.md`. Three results shape the product:

1. Satellite features (optical, C-band and L-band radar, Landsat history, GEDI canopy height, water and tide proxies) did not improve prediction of stand structure at an unseen site beyond what stand age, tidal position and coordinates already gave.
2. A one-sided 90 percent lower bound calibrated across sites held on average (90.6 percent coverage) but failed at some sites (65 to 72 percent), and it withheld about half of the predicted value.
3. Measuring a few whole plots at the new site reduced the withheld share (about 52 percent to 35 percent in the larger sites) and restored coverage in the harder ones.

So the product does not claim satellite accuracy. It claims honest uncertainty, a conservative crediting rule, and a workflow where small amounts of targeted field measurement have the most value.

## Users

- Auditor (primary): checks a credit, sees the evidence chain, asks questions, exports a report.
- Project owner or farmer (secondary, read-mostly): sees how a credit was computed and what share they receive, in Bangla or English.
- Registry officer (secondary, read-only): receives a verified export.

## What the product does

1. Holds plots, measurements and datasets with provenance (source, licence, date).
2. Estimates a quantity per plot with a calibrated uncertainty interval.
3. Computes credits from the lower bound of that interval, and shows per-site reliability next to the average.
4. Lets the auditor add measured plots at a site and see the bound recalibrate.
5. Records credits in an append-only, hash-chained ledger with unique unit identifiers and a retirement state, which blocks double counting.
6. Records consent and benefit-share terms next to each credit.
7. Provides an auditor assistant that answers questions with citations, computes numbers through tools, says when it does not know, and cannot change any credit.
8. Provides an attack simulator that submits tampered or duplicated records and reports what was caught and what was missed.
9. Provides a 3D emission and removal simulator for three emission sources (brick kiln, rice paddy, factory boiler) and a mangrove sink, clearly labelled as a simulation.
10. Exports an audit report and a registry file.
11. Gives an overview dashboard with many chart types covering reliability, credits, ledger, data, consent, simulations and assistant evaluation.

## Principles

- Real data only. No fabricated people, places or numbers. Simulations are allowed and always labelled.
- Conservative by default. Credits use the lower bound, never the point estimate.
- Every number has provenance.
- State limits plainly: what is measured, what is estimated, what is simulated.
- The assistant can read and explain; it cannot write to the ledger.

## Out of scope for version 1

- Direct air capture, sorbent chemistry and photobioreactor hardware.
- IoT hardware. A device ingestion interface is reserved, no devices are built.
- Real payments and wallets. Benefit shares are recorded and displayed, not paid.
- A public blockchain. The ledger is a verifiable hash chain in our own database.
- Any claim that satellite data alone determines carbon stock.
- Corporate net-zero planning tools.

## Success measures

- The auditor can trace any displayed credit to raw records, method, interval and ledger entry in a few clicks.
- Assistant evaluation on a fixed question set (see `06-simulation-and-agent.md`): groundedness, numeric exactness, correct refusal, correct abstention.
- Attack simulator scoreboard published with misses included.
- Per-site coverage of the lower bound reported, with sites below target visible.
- The platform runs end to end online from a clean start.

## Constraints and assumptions

- Target: a national, production-grade system for Bangladesh, run by a government body. The product is named C6·71 ("Evidence for Bangladesh's Carbon Future").
- Everything runs online. A hosted language model is acceptable; the provider must be swappable.
- TypeScript is the main language. Python is used for modelling and Earth Engine access.
- UI font is Times New Roman, with a serif Bangla fallback, since the font has no Bangla glyphs.
- Maps use real tile and boundary data with attribution.
