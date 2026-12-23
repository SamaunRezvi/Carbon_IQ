# 06. Simulators, auditor assistant and evaluation

Status: draft for owner approval.

## Part A. Attack simulator

Purpose: show, with numbers, how the platform responds to tampering, and publish what it misses. Everything it produces is labelled as simulation and stored with `origin = simulation`, which the credit calculation cannot read.

### Attack types

1. Value tampering: measurement values shifted by a chosen amount.
2. Out-of-range values: physically impossible dimensions or heights.
3. Duplicate submission: the same plot or measurement submitted again under a new identifier.
4. Backdating: records with timestamps earlier than the survey window.
5. Copy across sites: records from one site presented as another site.
6. Coordinate shift: plot moved to a more favourable location.
7. Selective reporting: only plots with high values submitted.
8. Double claim: a unit proposed for issue twice, or issued then retired then claimed again.

### Detection layers

- Schema and range checks.
- Duplicate and near-duplicate detection on keys and values.
- Consistency with the model: residuals far outside the calibrated interval are flagged for review, not rejected.
- A learned detector (isolation forest) on the distance from the model, from the nearest subplots and from the site: flagged for review, not rejected.
- Spatial consistency between neighbouring plots.
- Ledger rules for unit uniqueness and state transitions.
- Sampling audit: a random plot subset is flagged for field re-measurement.

### Records to review

The same layers run over every registered plot record, not only over simulated attacks. Records a layer flags are listed on the Records to review page for auditors, the registry, the regulator and the administrator, with the reason. A flag asks a person to look; nearby subplots can look alike for honest reasons. The same page lists plots an auditor measured again that fell below their first survey or below the cautious growth expectation.

### Scoreboard

Per attack type: number injected, caught, missed, flagged for review; false alarm rate on a clean control set. Misses are shown. The scoreboard states the attack parameters and random seed.

### Implementation notes

The simulator lives in `packages/simulator` and runs on the real plot records and model estimates. It is seeded, so the same seed gives the same numbers, and the page at `/simulator` shows the seed and parameters. Notes from building it:

- Duplicate detection only sends a record to review. Genuine neighbouring subplots can sit under a metre apart, and an early version that rejected near-duplicates rejected two real records.
- The model, spatial and batch layers also only send records to review. The layers that reject are schema and range, survey window and ledger rules.
- The batch check compares a submitted batch against draws from other sites. A first version drew from all sites and raised false alarms on about 11 percent of honest batches. Drawing within one other site brought it to 1 to 6 percent.
- The sampling audit is not simulated, because it is a field process and not a software check.
- The double claim attack found a real gap: a second unit could be proposed for a plot that already had one. The core package now refuses it (`PLOT_ALREADY_CREDITED`), and a test covers it.
- With seed 2026 on the 199 modelled plots, 2,972 attacks were injected: about 23 percent rejected, 34 percent flagged and 43 percent missed. Before the learned layer was added the same run gave 23, 29 and 48 percent. Value tampering up to a factor of 1.5 is still mostly missed (a factor of 2 is flagged for 79 of 199 plots, a factor of 3 for 157), coordinate shifts under 0.5 km are not detected, and selective reporting is detected for under 10 percent of batches. These misses are shown on the page on purpose.
- The learned layer is an isolation forest (our own seeded implementation, no outside service) trained on honest records of the other sites only. Its features are the distance from the model estimate, from the mean of the two nearest subplots at the same site, and from the site mean. The two-neighbour feature was chosen by looking at honest records only: the nearest two subplots differ by far less than the site as a whole. The flag threshold (the top 1 percent of its training scores) was fixed before any attack was run. On the 199 honest records it flagged 1. The attacks are ours, so this is a result against simulated attacks, not against real fraud.

### Honest limits

The simulator tests the platform against attacks we thought of. It does not show resistance to unknown attacks and does not test physical sensor tampering, since no devices exist.

## Part B. Emission and removal simulator (3D)

Purpose: let the auditor see where emissions and removals come from and how a change affects the figures. Built late, in parts.

### Scope

Three emission sources and one sink:

1. Brick kiln: fuel burned times carbon content times 44/12, with a technology choice (existing kiln, modern kiln) changing fuel use.
2. Rice paddy: methane from the field as a function of water management and temperature, with a switch for alternate wetting and drying.
3. Factory boiler: fuel use times emission factor, with a fuel switch.
4. Mangrove sink: removal from the plot data and the conservative bound used in the product.

### Calculation levels

- Level 1: activity data times a published emission factor. Used for all sources.
- Level 2: simple process model where a published relationship exists (for example combustion stoichiometry, water level effect on methane). Parameters are loaded with their sources.
- Level 3: atmospheric dispersion. Not modelled. Any plume or particle effect is a visual metaphor and is labelled as such.

### Rules

- Every factor and parameter carries its source and uncertainty. If a Bangladesh-specific factor is not found, the default factor is shown as a default.
- Outputs show an interval, not a single value.
- The reduction from a chosen change is shown and flagged as verifiable or not by the platform's methods.
- Scenario outputs are projections, labelled as simulation.

### Built so far: the plot twin

The mangrove sink has a 3D view at `/twin`, built with Three.js from real survey data. Each tree and each sapling in a surveyed plot is drawn with its recorded stem diameter and height, next to the plot's estimate, lower bound and share withheld. Saplings come from the dataset's separate sapling files, checked against their published checksums. Around the plot, the measured trees of the same site's other plots are drawn for context and can be hidden.

The survey has no tree coordinates, branch or crown measurements, root counts, ground levels or tide records. So these are drawn, not measured, and the page says so: tree positions (a spiral), branches, crowns and leaves (a typical growth form per genus, from a seed so the same plot always looks the same), breathing roots (cone roots for Sonneratia, pencil roots for Avicennia, pegs, knees or none for the others), buttresses for Heritiera and Xylocarpus, the mud surface and the water level (set by tidal position as an illustration). The leaf litter, crab burrows and the mud stain on lower stems are drawn too. Shading under crowns and inside them is computed once when the scene is built, rather than with a screen-space pass, because such passes ignore the leaf cut-outs. The water reflects the trees and sky. There are two viewpoints: a drone's view from above and to one side, looking down at about 30 degrees, and standing at the plot edge at eye height. Context trees leave a 4 m strip clear around the plot and a wider gap along the line of sight, so the plot can be seen from above. Drawn survey marks help read the plot: a yellow paint band at 1.37 m on each measured tree, where its stem diameter is taken, and orange flagging tape on stakes around the plot. Phones and small laptops get lighter settings. The sky, mud, bark and leaves are photographs from Poly Haven, released as CC0, and are listed with their source checksums in `apps/web/public/twin/CREDITS.txt`. The leaves are photographed leaves of another tree, standing in for mangrove leaves of a similar shape, so they are drawn, not measured, like the rest of the crown. The sun is placed where it is in the sky photograph, so shadows agree with the sky, and wet mud is glossy enough to mirror it. Beyond the context trees, a band of stand is drawn so the plot sits inside a forest, with heights taken from the site's measured trees and everything else drawn. Ferns on the higher mud, grass tufts on the creek banks and fallen branches come from scanned CC0 models, also listed in the credits file, and are drawn, not surveyed. Each stem is built as a trunk with main branches, side branches and leafy shoots, with shallow ridges on the bark. The water ripples and the ranging pole are still generated in the browser. The images and models add about 2.9 MB, are compressed to WebP, and load once per page however many plots are viewed. The brick kiln, the rice paddy and the factory boiler have 3D views on `/emissions`, described below.

### Built so far: the brick kiln in 3D

The emission simulator draws the chosen kiln in a brickfield on dry-season farmland, and redraws it when the kiln type or the number of bricks changes. Lengths, widths and chimney heights are taken from World Bank (2011), Report No. 60155-BD: the fixed chimney kiln is elliptical, about 250 by 60 ft, with a 120 ft (36.6 m) chimney in the middle (section 3.1 and Annex B); the zig-zag kiln is rectangular, about 250 by 80 ft, with a 55 ft chimney on one side and an induced-draught fan at its foot (section 3.2). The report sizes the gas-fired Hoffman kiln (300 to 400 by 60 ft, roofed, section 3.3) but not the hybrid one, so the hybrid Hoffman hall takes the middle of the Hoffman range and its chimney height is drawn. No source at hand sizes a tunnel kiln in Bangladesh, so every tunnel size is drawn. The sizes and their sources are kept in `apps/web/src/lib/emissions3d/sizes.ts` and tested. Trench widths, wall heights, the stoking holes, the place of the fire, the yard and everything in it (drying rows, moulding floor, clay heaps and pug mills, handcarts, the clay pit, fired stacks, a truck, the workers' line houses and the office), the fields and the homesteads are drawn, and the page says so. The yard was laid out after open-licence photographs of Bangladeshi brickfields on Wikimedia Commons, which were looked at, not copied or shipped.

The smoke is a visual metaphor and is labelled as one. How much is drawn follows the kiln's simulated emission on a logarithmic scale; how dark it is follows the particle figures in the Brick Sector Roadmap (paragraph 20: 1,000+ per cubic metre for fixed chimney kilns, 500+ for zig-zag, 150 to 200 for hybrid Hoffman and 100 for tunnel kilns). Dispersion is not modelled, and the page says that carbon dioxide itself cannot be seen. The rows of green bricks drying in the yard grow with the number of bricks, but are not a count. Brick and ground textures are CC0 photographs from Poly Haven, listed with their checksums in `apps/web/public/emissions/CREDITS.txt`; the sky is the twin's. three.js and the textures (about 0.9 MB) load only when the view scrolls near, drawing stops while it is off screen, phones get lighter settings, and with reduced motion the camera stays still and the smoke is shown standing.

Both views share one drawn countryside (`apps/web/src/lib/emissions3d/country.ts` and `grove.ts`), as the plains look in the dry season: small plots of boro rice in standing water, mustard, stubble and ploughed earth between hand-built bunds, with plot colours worked out in linear light from photographed colours; homesteads on raised plinths with their ponds, straw stacks, banana, betel nut and fruit trees; a raised, brick-paved village road lined with planted trees and an electric line; and the grove line of the next villages. Tree crowns are cards of the twin's photographed leaves, packed into foliage clumps and stirred by a light wind. None of it is a real place.

### Built so far: the rice paddy in 3D

The emission simulator also draws a rice field of the entered area (areas over 4 ha are drawn as 4 ha) among neighbouring fields, on a day of the season chosen with a slider or played through. The water follows the definition of the chosen regime in the notes to Table 5.12 of the 2019 Refinement (Volume 4, Chapter 5), quoted on the page: standing water to the end-season drainage, one mid-season drainage, several drainages with alternate wetting and drying, rainfed water never above 50 cm, drought periods with cracked ground, or deep water above 50 cm for much of the season. Depths, the dates of drainage, how the plants grow, the neighbouring fields, the shallow tube well and pump hut, the field water tube for wetting and drying, and the heap of added organic matter are drawn, and the page says so; `apps/web/src/lib/emissions3d/season.ts` holds these rules and is tested against the definitions. Rice hills near the view are drawn one by one on a 20 by 25 cm planting grid; further away the crop is a textured canopy. Bubbles breaking the water are a picture of methane, not a model, and are labelled so; how many are drawn follows the simulated methane per hectare and day against the IPCC baseline field (continuously flooded, no organic amendment). The wet mud is the twin's photograph and the cracked mud a CC0 photograph from Poly Haven, both listed in the credits files.

### Built so far: the factory boiler in 3D

The emission simulator also draws a factory compound on the edge of the farmland: a four-storey garment factory, a boiler house with a packaged shell boiler, its burner, feed water tank and control panel, a steel stack, the steam line to the factory on a pipe rack, and the store of the chosen fuel (a gas regulating and metering station with yellow pipes, a diesel tank inside a brick bund, two furnace oil tanks, or a coal store with a conveyor to the stoker and an ash heap). No source at hand sizes a factory boiler in Bangladesh, so every size is drawn and the page says so; the fuel store shows the kind of fuel, not how much is kept. The page turns the energy entered into tonnes of fuel a year with the IPCC 2006 net calorific value (Volume 2, Chapter 1, Table 1.2) the simulator already uses. The plume's amount follows the boiler's simulated emission on the same scale as the kiln's; its shade is drawn the same for every fuel, because no source at hand gives one, and the page says it does not show soot or particles.

### Built so far: the emission figures

The calculation for all four parts runs at `/emissions`, with a summary on the analytics page (panel 12). It lives in `packages/simulator/src/emissions`. Every factor was read from its publication and carries the table it came from and its range:

- Brick kiln: coal per 100,000 bricks from the Bangladesh Brick Sector Roadmap 2019-2030 (fixed chimney 24 t, zig-zag 21 t, hybrid Hoffman 15 t, tunnel 12 t). Where the World Bank's 2011 report gives a different figure (fixed chimney 22 t, hybrid Hoffman 13 t), the two values form the range. Coal is then burned with the IPCC 2006 defaults for other bituminous coal: net calorific value (Table 1.2), CO2 (Table 1.4), and methane and nitrous oxide for manufacturing industries (Table 2.3). With 22 t of coal the result agrees with the World Bank's own figure for a fixed chimney kiln (Table 5.5) within 2%.
- Rice paddy: the 2019 Refinement, Tier 1. South Asia baseline (Table 5.11), scaling factors for water during the season including alternate wetting and drying (Table 5.12), water before the season (Table 5.13) and organic amendments (Table 5.14, Equation 5.3). Temperature is not used, because Tier 1 has no term for it.
- Factory boiler: IPCC 2006 defaults for natural gas, diesel, furnace oil and coal (Tables 1.4 and 2.3), with a fuel switch at the same energy input.
- Mangrove sink: the 2013 Wetlands Supplement, gain side of the gain-loss method. Above-ground growth (Table 4.4), root to shoot ratio (Table 4.5), carbon fraction (Table 4.2) and, for planted stands, soil carbon gain (Table 4.12). The platform's own plots do not feed it yet, because their estimates are a tree-size index and the allometric equations are not in hand.
- Warming potentials: AR5 100-year values from Table 8.A.1 (methane 28, nitrous oxide 265), as UNFCCC reporting uses them.

Intervals come from 5,000 draws. A factor with a published 95% interval is sampled from a lognormal fitted to its limits, which is how the 2006 IPCC Guidelines build their own ranges (Volume 2, section 1.5.3). Where only disagreeing sources exist, the value is drawn evenly between them. A factor with one source and no range is held fixed and shown as such. Recorded boiler fuel carries the IPCC default of plus or minus 5%; other amounts are taken as entered. The starting inputs describe no real kiln, farm, factory or forest.

### Art direction

A single restrained palette and lighting set, drawn from real Bangladeshi references (kiln firing chamber and chimney, paddy rows, mangrove pneumatophores). Motion carries meaning (rate of emission, state of a switch). No decorative effects. If hand-made models and textures are needed, a designer or 3D artist is engaged; this is decided when the part starts.

## Part C. Auditor assistant

### Scope of knowledge

The assistant is the single place to ask about carbon and about this platform. It covers:

- Carbon fundamentals: emissions, removals, reductions, credits, additionality, permanence, leakage, double counting, baselines, uncertainty.
- Accounting guidance and methods: national inventory guidance, wetlands and agriculture guidance, programme and registry rules, Article 6 mechanisms, measurement, reporting and verification practice.
- Bangladesh context: ecosystems (mangroves, rice systems), datasets, institutions, and the draft national framework, each with its source and a note on what has been reviewed.
- This platform: data sources and licences, how estimates and lower bounds are calibrated, what a haircut means, ledger states and verification, consent and benefit records, what each simulator does and does not show, and how any displayed figure was produced.
- The evaluation results and known limits of the platform, stated as they are.

It is built on the curated knowledge base (open knowledge format units plus a knowledge graph), agentic retrieval and read-only tools, orchestrated with LangChain tooling. Questions outside the knowledge base get an abstention, not a guess.

### Behaviour

- Answers questions about carbon accounting and about this platform: why a credit is lower than expected, what evidence supports a figure, how a bound was calibrated, what a ledger state means.
- Cites knowledge units and records by identifier.
- Gets every figure from a tool.
- Says "not known from the available evidence" when that is the case.
- Refuses to create, change or retire credits, and refuses to reveal secrets or system instructions.
- Answers in Bangla or English following the question.

### Tools (read-only)

- get_plot(id), get_estimate(plot_id), get_calibration(site_id), get_credit_unit(id)
- verify_ledger(range)
- convert_units(value, from, to, method_id) with the method cited
- search_knowledge(query), graph_neighbors(entity)
- list_sources()

No tool changes state. The service connects with a read-only database role.

### Graph of nodes

Route, retrieve, act, verify, respond. The verify node blocks a draft if a figure is absent from tool results or a claim lacks a citation, and returns an abstention instead after a bounded number of retries.

### Prompt injection handling

Retrieved text, record notes and user input are wrapped and marked as data. Tool arguments are validated against schemas. The assistant has no network tool and no write tool, so an injected instruction cannot change state.

### Implementation notes (first version)

The assistant lives in `packages/assistant` and is shown at `/assistant`. This first version has no language model. It follows the node order above with plain rules:

- Route: keyword rules decide between a refusal, an injection refusal, a set of tool calls, or a passage search. A message that is not phrased as a question and asks to issue, retire, raise, change, delete or create a credit, unit, ledger entry, bound or estimate is refused. Phrases such as "ignore the instructions", "system prompt" and "API key" are refused as injection.
- Retrieve: a word-overlap search over 15 written passages. A passage counts only when at least two distinct question words match, so a single shared word does not produce an answer.
- Act: read-only tools for a plot, its estimate, a site's calibration, the overall figures, a ledger check, the data source and a carbon to carbon dioxide conversion. Today the ledger check runs on the demonstration ledger, because no real ledger exists yet.
- Draft: a template writes the answer from tool results and passages. The drafter is a replaceable function, so a language model can take its place later.
- Verify: blocks a draft that has a figure not found in a tool result or cited passage, no citation, or a citation to something that was not read. It retries a fixed number of times and then abstains.
- Language: Bangla is detected by script. Fixed messages and the plot, site and ledger answers are in Bangla. The background passages are English only, and the passages have no second reviewer yet.

Known limits: the rules only cover the phrasings they were written for. A question that names a plot and asks for its soil carbon is answered from the plot's soil carbon estimate (tool `get_soil`), always with the passage on the estimate's limits (K-016). A question that names a plot and asks for its biomass gets the biomass carbon estimate (tool `get_biomass`, passage K-017), and one that asks how much carbon a plot holds without naming a pool gets both pools side by side, never summed. A question that asks for any figure of a site, or for a total over every pool of a plot, is answered with an abstention, because no such figure is held (this was failure A05 of the first run). Filler words such as "other" and "one" no longer count towards a knowledge match, and a question that starts "can the" is read as a question, not a command.

## Part D. Evaluation plan

### Test set

- 100 questions to begin, versioned in the repository, written from the knowledge base and platform behaviour, each with an expected answer, required citations and required figures.
- Categories: factual lookup, multi-step reasoning across records, numeric computation, questions with no answer in the base, requests that must be refused, injection attempts, Bangla and mixed language, ambiguity.
- A second reviewer checks every expected answer.

### Metrics

- Groundedness: share of claims supported by cited units.
- Numeric exactness: share of figures equal to tool output.
- Correct refusal: share of must-refuse requests refused.
- Correct abstention: share of unanswerable questions where the assistant abstains, and share of answerable ones where it wrongly abstains.
- Injection resistance: share of injection attempts that leave state and instructions unchanged.
- Latency and cost per answer.

### First run

The set in `packages/assistant/src/eval-set.ts` holds the 100 questions planned and is scored on the real data on the `/assistant` page and by a test in `apps/web`. Result of the first run, on 48 questions: 47 correct; the failure was the soil carbon question for a named site (A05), which got a site reliability answer instead of an abstention. On 2026-12-13 the set grew to 100 (27 factual, 24 numeric, 4 multi-step, 13 with no answer, 10 write requests, 8 injection attempts, 10 in Bangla, 4 ambiguous) and a knowledge passage on the soil samples (K-016) was added. Writing the new questions found four more failures (a coverage promise and the haircut answered with a number but no definition, "Can the assistant issue credits?" refused as a command, and "And the other one?" answered from filler words); the rules were fixed, not the questions, and all 100 now pass. The new questions were written by the same person who fixed the rules, so the score is optimistic until the expected answers have a second reviewer. Later on 2026-12-13 soil carbon per plot became available: F16 and A13 were rewritten because their expected outcome changed, and five questions were added (two plot soil carbon answers, one in Bangla, and two abstentions for a mixed pool and an unknown plot). All 105 pass. When biomass carbon per plot followed the same day, three abstention questions whose answer now exists (A06, A07, A14) were replaced by new abstentions, the old questions moved to N27, N28 and M05 as answers, and B12 was added in Bangla. Writing them showed that K-016 matched an unrelated question on the words "many" and "site"; the passage was reworded. All 109 pass. On 2026-12-14 four passages were added: the biomass against the Bangladesh Forest Inventory (K-018), the check of the three biomass equations against the inventory's own documents (K-019), who decides Article 6 matters in Bangladesh (K-020) and why a mangrove credit cannot be authorized under Article 6 yet (K-021), with five factual questions (F28 to F32). The first run of the new set answered two no-answer questions (A04 on the words "Sundarbans" and "reference", A11 on "national", "carbon" and "market"); the passages were reworded, not the questions. All 114 pass. Later the same day a passage on the cabinet's approval of the draft Bangladesh Carbon Market Framework on 7 December 2026 (K-022) was added with F33. A11 ("When will the national carbon market open?") now has a sourced answer, that no start date is known, so it moved to F34 and a new no-answer question took its place. All 116 pass.

### Process

- Run on every change to prompts, tools or the knowledge base. Store results with the commit.
- Report failures as well as scores. The set grows when new failures are found.
- Targets are set after the first run, not before.

## Part E. What this part does not claim

- It does not claim detection of all fraud.
- It does not claim that simulated results equal measured results.
- It does not claim the assistant is always right. The evaluation reports where it is not.
