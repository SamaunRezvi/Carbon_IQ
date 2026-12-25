# 13. Training walkthrough

For: a trainer taking auditors, project holders and registry officers through the platform for the first time. It doubles as the script for the recorded fallback walkthrough (phase 6 of `07-roadmap-risks-resources.md`).

Each part says where to go, what to show and what to ask. The answers to the questions are on the pages themselves, so trainees learn to find them there.

## Before the session

- Open the live site on the trainer's screen and on at least one phone.
- For the plot story in Bangla, the device needs a Bangla speech voice. Without one, the captions still show.
- On the live site the dashboards are read only. To show proposing, verifying and issuing a unit, use a staging copy with test roles.

## Part 1. How to read a figure

Every figure carries a label that says how it was obtained:

| Label      | Meaning                                                       |
| ---------- | ------------------------------------------------------------- |
| Measured   | Taken in the field: species, diameter, height, soil samples.  |
| Estimated  | Worked out from measured values with a cited method.          |
| Simulated  | Produced by a model run, such as the emission simulator.      |
| Drawn      | Shown in the 3D scene for orientation, not counted or mapped. |
| Entered    | Typed in by a visitor; not checked.                           |
| Indicative | A rough figure for orientation; never creditable.             |

Ask: on the plot twin, which label do the trees' diameters carry, and which the biomass carbon?

## Part 2. The plot twin

Go to Plot twin and pick a plot from the list.

1. Show the 3D stand from the air, then on the ground. Point out that the sizes of the trees inside the plot are measured, but their positions are drawn, because the survey does not record where each stem stood. The forest beyond the plot is drawn too.
2. Play the plot story once, in English and in Bangla.
3. Open the records table and press Locate on one tree. The scene moves to that stem.
4. Scientific inspection: open one stem. Show the diagram and the checks against the paper's size classes. On plot ET3P1SP2, saplings S10 and S11 are flagged: they are 1.0 m tall, below the 1.37 m a sapling needs.
5. Carbon analysis: the biomass section gives above-ground biomass, roots and carbon per hectare, with the equations under "Method and parameters". The range shown is how far the choice of equation moves the figure, not a confidence interval.
6. Against the national forest inventory: the mean over all plantation subplots is 79.2 Mg per hectare; the Bangladesh Forest Inventory reports 74.76 for mangrove plantations. This checks scale, not individual plots.
7. Cross-section and ground block: soil layers and roots. Biomass and soil are separate pools and are never added into one plot total.
8. Stand over time and evidence view: the timeline is from the paper's growth tables; the evidence view lists what each figure rests on.

Ask: why does the page show a lower bound next to the estimate, and which one would a credit use?

## Part 3. Estimates and the lower bound

Go to Estimates.

- Each plot has a point estimate and a lower bound. A credit uses the lower bound only.
- The per-site table shows how often the bound held when that site was left out of the model. A site below 90% needs measured plots before it can be credited.

Ask: what happens to a site's bound when an auditor measures a few plots there? (A few plots can widen it, never narrow it; from 19 plots the site's own measurements set it.)

## Part 4. A credit from proposal to retirement

Use the dashboards, one role at a time. The steps and who takes them are in `10-credit-pathway.md`.

1. Project holder: register a project, record consent for every party with a claim to the land, propose a unit. The validation report is written at once and its hash goes on the ledger.
2. Auditor: record a field check of the plot, then verify the unit.
3. Registry officer: issue. This needs consent from every party, a unit in tCO2e, and a different person from the verifier.
4. Buyer or registry: retire, saying on whose behalf.
5. Open the ledger and the audit log: every step is there, chained by hash.

Ask: why can the same person not verify and issue a unit?

## Part 5. The assistant

Go to Assistant and ask, for example:

- "Is the ledger intact? Verify it."
- "Convert 10 tonnes of carbon to CO2"
- A question the data cannot answer, such as the total carbon of a plot with soil and biomass added together. The assistant says it will not give that figure, and why.

Point out that it shows its sources, computes numbers with tools, and cannot change any credit.

## Part 6. Emissions and the simulators

Go to Emissions. The brick kiln, rice paddy and factory boiler scenes are labelled Simulated; their factors are cited on the page. Then the attack simulator: it sends tampered and duplicated records and shows which were caught.

## Part 7. Reports

From an auditor's or regulator's dashboard, open Audit report. Show the evidence section and download the evidence export, for all plots or for one. On the plot twin, the evidence view has the stem export of the plot.

## After the session

Collect which questions trainees could not answer from the pages. Those point at places where the wording needs work.
