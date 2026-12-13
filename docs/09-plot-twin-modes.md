# 09. Plot twin: seven viewing modes

Status: requirement note from the owner, partly built. Built so far: aerial, ground and top views, a ground block that cuts the plot out with its soil layers on the walls (mode 1), walk and fly through the plot and the forest round it, a measuring staff and diameter tape on the selected tree, a narrated plot story in English and Bangla, a build-your-own-plot page (`/twin/build`) and a soil layers panel for each surveyed plot with a 3D soil core and a soil organic carbon estimate (mode 5), the biomass carbon overlay and panel (mode 4), a stand over time panel with the source paper's regional age curves (mode 6), the evidence view with each stem traced to its row in the published files (mode 7), and a cross-section of each plot with its soil layers and drawn roots (mode 5). Still open: redrawing the stand in 3D at other ages, waiting on data listed under Open points.

## Purpose

An auditor should be able to sit at a computer, enter a surveyed mangrove plot in Bangladesh, inspect its trees, see how they were measured, and understand how the carbon assessment of that plot was made.

The twin (`/twin`, see `06-simulation-and-agent.md`) started with two viewpoints, a drone view and a standing view. This note sets out seven modes that share one plot, one selection and one camera.

## Rules for every mode

- Every figure and object is labelled as measured, estimated, simulated or drawn. Nothing drawn is allowed to look measured.
- Changing mode keeps the plot, the selected tree and the camera position where that makes sense.
- Each mode carries a one-line caption of what it shows and what it does not show.
- Keyboard use, readable contrast and a lighter setting for weak devices, as elsewhere on the site.

## Target look (owner's concept mockups)

The owner supplied three concept mockups of the look wanted: a light desktop layout, a dark desktop layout and a mobile layout. Local copies are in `assets/reference-images/` (`target-look-*.png`). They are not stored in the repository because their origin and licence are not known. They are concept images, not output of the current code.

What they show:

- A photographic mangrove scene: dense canopy, clear water with reflections, mud with breathing roots, a dashed plot boundary with corner stakes and marker dots, a ring around the selected tree and a tag with its species, diameter and height.
- A left navigation with the platform areas, a plot picker with the survey date, and an English and Bangla switch.
- Layer toggles (plot boundary, tree labels, canopy model, estimated biomass), a tool rail (select, orbit, pan, zoom), view buttons (orbit, ground, top, or aerial, field walk, structure in 3D, cross-section, layers, timeline), a scale bar and a compass.
- A side panel with the plot facts, the lower bound and the conservative share, and cards for field records, species inventory, methodology, and source and provenance.
- In the dark version, a tree details card with a leaf photograph, species and local name, diameter, height, structure value, a measured status, the source, and buttons to view the record and to locate the tree in the plot.
- A mobile version with the scene on top, the plot evidence below and a bottom tab bar.

What to keep from them:

- The honest labels in the mockups ("Illustrative scene", "Conceptual visualization, not spatial survey data").
- The plot totals shown (116,936, 57,100, 48.8 percent kept and 51.2 percent withheld) match the site. The tree values in the callouts differ between mockups and are not from the survey, so real values must come from the data.

The gap to close: the mockups are still images. A live scene in the browser has to be built from real-time models, light and effects. Getting close needs photographic-quality tree and root models, better water and lighting, and possibly scans or photogrammetry from a real Bangladeshi plot. How far to go, and with what assets, is not decided and is to be discussed.

## The modes

### 1. Drone exploration

The whole plot seen from above. Rotate, zoom and pan to see how far the trees spread and where the plot ends.

- Exists in a first form: the overview view, plot boundary tape and clear strip around the plot.
- Pan is built: every view can move about the forest round the plot.
- Built (December 2026): the Ground block layer. It cuts the twin down to a square block round the plot, about 6 m beyond the plot rope on every side, on a plain background, and its walls show the soil under the drawn ground. On each wall the plot's soil core runs to 1 m, drawn 6 times deeper than it is (as in the cross-section), each layer at its depth and shaded by its measured bulk density on the soil column's scale; layers without a kept sample, and plots without a core, are pale and hatched. Where an edge runs below the water line the water shows in section. The surroundings, and trees from other plots that reach over the edge, are off while the block is on, and the block is off in the evidence view. The ground surface, the water and the edges are drawn; only the layer shading is measured.
- Reference image 1: an isometric terrain block with layers cut away at the edge.

### 2. Field walk

First-person walking inside the forest, so the auditor feels they have come to the plot for the survey.

- Built: walking at an eye height of 1.6 m that follows the ground, by keys, drag and an on-screen pad, stopped by stems and by deep water, with the ranging pole and the paint bands at 1.37 m in view. Walking reaches the forest round the plot as well, up to 240 m (see Moving about the whole forest below), not only the plot and a margin.
- Built (December 2026): the survey round. In the Walk view a panel goes through the plot's plants in the order of the published sheet, trees first and then saplings. Next and back walk the visitor on foot to each stem, stepping round other stems, and stop 1.3 m from the bark facing the tape at 1.37 m, with the staff standing beside the stem. The panel gives the species, the diameter and height, the file, row and field number, how far it is to the bark, and whether the visitor is inside the drawn plot rope. Choosing a plant in the records table while walking walks to it instead of flying. The stems' positions are drawn, so the distances are within the drawn plot, not the field.
- Reference image 2: a photograph of a person walking between mangrove roots.

### 3. Scientific inspection

Clicking a tree shows its species, stem diameter, height, survey record and measurement source. A measurement ruler stands beside the tree.

- Built: a hover line with species, diameter and height, a paint band at 1.37 m, and a tree details card with the record's source. Selecting a tree stands a staff beside it, marked in red and white metres up to its measured height, and puts a tape round the stem at 1.37 m, each tagged with the recorded value.
- Record and source: done on 2026-12-13. The import keeps each stem's row in its sheet and its number on the field sheet, and the tree details card names the file, the row and the field number (for example `plantations_trees_raw_data.xlsx`, row 1030, field no. 1 for tree 1 of WT5P1SP1). The row is the one an auditor sees when opening the published file, with the header as row 1.
- Ruler: a vertical scale up the stem to the measured height, and a tape at 1.37 m that reads the diameter.
- Built (December 2026): an Inspection section in the tree details. A diagram draws the stem side on at its recorded height, to scale, with its diameter band and the 1.37 m line where the twin draws breast height. Checks set the stem against the size classes the source paper gives (section 2.3): trees have a diameter at breast height of 10 cm or more; saplings are under 10 cm and taller than 1.37 m. "How it was measured" gives only what the paper states (trees in a 10 m radius plot, saplings in a 3 m radius plot, January to June 2020, following Kauffman and Donato 2012) and says what it leaves out. Across the published data only two stems fall outside the classes: saplings 10 and 11 of ET3P1SP2, recorded 1 m tall. They are kept as published and marked in the records table and the tree details.
- Checked (December 2026): neither the paper nor the data set states at what height breast height was taken or how height was measured. The page therefore says "at breast height" where it describes the survey. The protocol the paper followed, Kauffman and Donato (2012), CIFOR Working Paper 86, measures diameter at 1.37 m above the ground (pages 12 and 21) and above the highest stilt root for Rhizophora; read on 2026-12-14 from a copy the owner provided. The twin draws the band and the tape at 1.37 m (`apps/web/src/lib/breast-height.ts`); before that date it drew them at an uncited 1.3 m.
- Reference image 3: the diagram of diameter at breast height and height by angle.

### 4. Carbon analysis

A scientific colour overlay by estimated biomass where a valid model exists, with the plot estimate and lower bound side by side.

- Exists: the plot estimate, lower bound and share withheld.
- Built: the Biomass carbon colour layer colours each crown by the stem's estimated biomass carbon (above and below ground) on the Viridis scale, with the largest stem of the plot in kg C on the legend. It replaced the structure index colour.
- Built: tree details give the stem's above-ground biomass, root biomass, carbon and the equation used, and flag an S. apetala stem outside its equation's fitted range.
- Built: a Biomass and carbon panel under the twin gives trees and saplings per hectare (above ground, roots, carbon), carbon by species with the equation used, the spread across the equations of the paper's Table S1, the method with every parameter, the check against the paper's Table 1, and the limits. The plot estimate and lower bound stay beside it in Plot evidence, labelled as the structure index.
- Method: the equations the source paper used for these plots (science and data plan, Biomass carbon estimate), labelled Estimated, or Indicative on a plot the visitor built. No prediction interval is published for them, so none is shown.
- Built (December 2026): Stand structure, in the Biomass and carbon panel, after reference image 4. Tiles give stems per hectare, basal area, mean tree diameter and mean tree height. A table splits them by class (measured, per hectare, mean diameter and height, tallest, basal area), each class scaled from its own circle. Two charts count the stems measured by height (1 m bins) and by diameter at breast height (2 cm bins), trees and saplings side by side, with a table view and CSV for each. All are worked out directly from the measured stems; basal area is pi D squared over 4 per stem, added up. A button turns on the biomass carbon colour and brings the 3D stand into view from the drone.
- The colour scale must be colour-blind safe. The Viridis crown colour and the chart colours (Okabe-Ito blue and orange) are; the chart pair was checked with a colour-vision validator.
- Reference image 4: a dashboard of height and diameter histograms and totals beside a colour-coded 3D stand.

### 5. Underground ecosystem

Above-ground biomass, below-ground biomass and soil carbon shown as layers.

- Real part: bulk density and loss on ignition per layer, imported for 238 mapped subplots (plantation and reference). The number of layers differs by subplot, from one to five; see the soil section of the science and data plan.
- Built: a Soil layers panel under the twin. A column drawn to depth scale shades each layer by its measured bulk density (one scale for every plot) and hatches the part the core was cut from; layers without a kept sample are dashed. A table gives bulk density, the published loss on ignition and the figure worked out from the two weights, marks where they differ, and lists the rows of the plot that were set aside at import.
- Built: soil organic carbon per layer and to 1 m, estimated with equation 1 of the source paper from the published loss on ignition and labelled Estimated. Layers beyond the equation's fitted range, layers counted as zero and layers without an estimate are marked, and a "Limits of this estimate" list on the page states each limit (science and data plan, Soil organic carbon estimate).
- Built: the core in 3D, in the open-faced gouge auger the paper describes, depth to scale and width widened, shaded by bulk density on the same scale as the column, with the cut parts hatched and missing layers outlined. It is drawn only when the view changes.
- Drawn part: roots, below-ground biomass and any layer without a measurement. These are conceptual and labelled illustrative.
- Built: a Cross-section panel under the twin of every surveyed plot. Above ground, the measured stems stand at their measured height and diameter, to scale in metres; their positions are drawn, as the survey records none (trees spread across the 10 m circle they were measured in, saplings across the 3 m circle, the same for every visit). Below ground, the soil layers of the plot's core run to 1 m, drawn 6 times deeper than they are so the layers can be read, each shaded by its bulk density on the soil column's scale; layers without a kept sample are pale. Roots are drawn from each stem (cable roots, sinkers, and breathing roots for keora and baen) and are not measured. Three figures sit above it and are not added up: above-ground carbon and root carbon from the biomass panel, and soil organic carbon to 1 m from the soil panel. A legend under the view gives each layer's bulk density and carbon. No water level is recorded for the plots, so none is drawn.
- Reference image 5: a cross-section with crowns, water line, roots and cracked ground.

### 6. Temporal simulation

A time slider that shows how the stand may change, using a validated growth model. Historical measurement and future simulation stay separate.

- What we hold: stand ages from 10 to 42 years across sites, and a model of the structure index from age and tidal position. We hold no tree-level growth model and no repeat measurement of the same plot.
- So the honest first version is a plot-level projection from that cross-site age model, with its interval, plus an illustrative redraw of the stand at the chosen age, all labelled as simulation.
- Nothing is called validated until a published, validated mangrove growth model is loaded or repeat measurements exist.
- On the slider, the survey date is the only measured point. Everything after it is simulation and looks different.
- Reference image 6: four stages (after planting, 3, 10 and 30 years) with a height scale.
- Built (December 2026): the "Stand over time" panel under the twin of every plantation subplot. The source paper's Supporting Tables S2 and S3 give, per coast, biomass carbon against stand age (y = a exp(bx)) and soil organic carbon against stand age (y = a + bx), fitted on plots of different ages surveyed once. A slider runs from 5 to 42 years, the ages the curves were fitted on, and shows the calendar year and the planting year worked back from the survey. At each age the panel reads biomass carbon off the curve with a band where 90% of the region's plots would lie, and soil carbon off the line with a note that the paper finds no significant age effect. Two charts show the curves, solid up to the survey and dashed after it, the region's surveyed plots as plot means and the subplot's own survey as a diamond. The survey is labelled Estimated (worked out from the measured stems and cores) and everything else Simulated. Nothing is called validated and nothing feeds the estimate or credits.
- The band is worked out in the product, not taken from the paper: the spread of the region's surveyed plots around the paper's curve on a log scale, assumed to hold at every age. Refitting the curves on the published plot data gives coefficients close to the paper's but not equal (for example West 14.57 and 0.0530 against 11.47 and 0.0589), so the paper's curve is used and the refit is not shown.
- Not built: the illustrative redraw of the stand at the chosen age. No tree-level growth model (height and diameter against age per species) is cited, so the 3D view stays at the survey.
- Reference plots in the Sundarbans have no planting age, so their twin shows a short note instead of the panel.

### 7. Evidence verification

Decoration is switched off. Only measured objects, data labels, model inputs and source records are shown. This is the most important mode for the auditor.

- Sky, ferns, the forest band, fallen wood and photographic textures are hidden.
- Tree positions inside the plot are not in the survey, so stems are shown at drawn positions and flagged as such, with the table of records beside the scene.
- Each object links to its record. The view can be printed or exported with its record identifiers as part of the audit report (FR-27).
- Reference image 7: a height-coloured point cloud with no decoration.
- Built (December 2026): an Evidence view switch beside the layers. It turns off the photographed sky, the haze, the ground, the water, the drawn crowns, the paint bands, the drawn surroundings and the trees of other plots, and draws the scene without colour grading on a plain dark background with a metre grid. Each tree and sapling of the plot is a plain cylinder from the ground to its recorded height, as wide as its recorded diameter (at least 8 cm, so saplings a centimetre across can be seen), coloured by height on the viridis scale without its darkest stop, with a ball on top to click. The tags, the plot outline, the selected stem's staff and tape and the scale bar stay. The badge and the caption say that species, diameter and height are measured and that positions and the plot outline are drawn.
- No point cloud is shown: the survey has none, and drawing one would invent data.
- Every stem links to its record: clicking it opens the tree details with its file, row and field number, and the records table has a Source row column.
- Exports: the view can be saved as a PNG with a caption strip (plot, survey date, what is measured and what is drawn, the data set link and file names, the height scale and the save date), and the plot's records can be saved as CSV with the file, sheet row and field number of every stem. The printable audit report (FR-27) carries the same evidence for every plot behind a unit, in its section 6 (see the credit pathway document), and links to the twin with `?view=evidence`, which opens a plot straight in the evidence view. The 3D image is not in the report: it is drawn in the browser and saved from the twin.
- Building the record trail found an import fault: the Sundarbans reference saplings were dropped because their sheet names its columns differently. Fixed; see the biomass section of the science document.

## Proposed order

1. Modes 3 and 7, because they carry the audit value.
2. Modes 1 and 2, which refine what exists.
3. Mode 4 with the structure index overlay, then biomass once a method is verified. Built with the source paper's equations.
4. Mode 5. Built: soil layers, the core in 3D and the cross-section.
5. Mode 6, last and with the limits above. Built with the paper's regional age curves; the 3D redraw at other ages is still open.

This order is a proposal for the owner to confirm.

## Open points

- Allometry for mode 4: the source paper's equations are in use; checking them against their original publications, and species wood densities, is still open.
- Soil data per plot (mode 5): imported, checked and turned into a soil carbon estimate. Open: why Central and West do not reproduce the paper's figures, and why the plantation weights disagree with the published loss on ignition.
- Mode 6: a cited tree-level growth model for keora and baen in Bangladesh, or repeat measurement of the same plots, before the stand is redrawn at other ages or the curves are called validated.
- The seven reference images were supplied by the owner. Their licences are not known, so they are not stored in the repository. Local copies are in `assets/reference-images/`.

## Built so far (December 2026)

- **Surroundings from maps of each site.** Every surveyed plot has a GPS position, so the twin reads the ground around it from maps of that place: ESA WorldCover 2021 land cover (10 m), a Sentinel-2 true-colour image from the 2020-21 dry season and the Copernicus GLO-30 surface model. Open water, mudflats, mangroves, fields and villages sit where the maps put them, the far ground carries the satellite colour, and north in the scene is real north with the sun in the southern sky. Inside the plot the ground keeps the level of its recorded tidal position, since a 10 m map cell is coarser than the plot. The trees standing on the map's mangrove and woodland are drawn, with young trees and bushes beneath them. Where the map shows villages and homestead groves, coconut palms stand. In the forest round the plot five or six tong ghor are drawn, huts on stilts from which guards and forest staff watch the stand: bamboo machans with a slatted platform and a thatched roof, and timber watchtowers with a plank cabin, a railed balcony and a tin roof. Village houses are no longer drawn. The map gives where villages are; each palm and hut is drawn. `scripts/fetch-site-maps.mjs` rebuilds the maps (`apps/web/public/twin/sites/`, sources and image dates in `apps/web/src/data/site-maps.json`). A built plot is shown at the position of the surveyed plot it starts from. Without a map, a plot falls back to the drawn setting below.
- **Tidal position decides where on the map a plot is shown (`apps/web/src/lib/twin/placement.ts`).** A seaside plot stands beside open water (a river or the sea, not a creek), a middle plot deep inside the forest, and a landward plot at the forest edge facing fields or villages, at least 150 m from open water; with no fields or villages near, at the forest edge furthest from open water. When the 2021 map at the plot's GPS point already fits, the plot is shown there. Otherwise it is shown at the nearest place that fits, within 2.5 km, and the page gives the distance and the reason. Built plots follow the same rule.
- **A look for each site (`apps/web/src/lib/twin/look.ts`).** What the maps cannot show, such as the cover on the mud between the trees, the spacing of the stand, the colour of the mud and the water, tidal channels, animals, boats and hills on the horizon, is set per site after descriptions of the place. Every mapped site has a look of its own and no two places share one (a test checks this); the two Barguna sites are one stretch of coast and share theirs. Each look carries a note that the page shows under the scene. A site without a look is drawn as before. At every site the tidal position changes the flats the same way: seaside plots stand on low, wet mud flooded by every tide, with less grass, more pools and channels and the youngest, closest planting; landward plots on higher ground with more grass, fewer pools and channels, the oldest planting thinned out and more undergrowth; middle plots between the two.
  - **Barguna (Borguna East and West).** The West plots lie in the Tengragiri Wildlife Sanctuary (Fatrar Ban, Taltali), the East plots on the planted coast towards Kuakata. All the plots are plantations, and about four in five of the trees measured there are keora (Sonneratia apetala): 443 of 544. Drawn: keora at wide spacing with little undergrowth, uri grass (Porteresia coarctata) and algae greening the mud, pools left by the ebb, nipa palms (golpata) on the banks of mapped creeks and rivers, grey-brown silty water and paler keora leaves. Plots that the 2021 map shows in open water, where the shore has eroded since the 2020 survey, are joined to the nearest land by a strip of mud. The tidal position changes the flats: seaside plots stand on low, wet mud flooded by every tide, with little grass, many pools and the youngest, closest planting; landward plots on higher ground under closed grass, with few pools, the oldest planting thinned out and more undergrowth; middle plots between the two. The mapped mangrove round the plot takes the level of the plot's tidal position. Sources: Tengragiri Wildlife Sanctuary (Wikipedia); the Patuakhali district portal on Fatrar Ban (keora, gewa, golpata); the new record of Porteresia coarctata on the Andharmanik River, Patuakhali (Journal of the Asiatic Society of Bangladesh, Science, on Bangladesh Journals Online); UNDP coastal afforestation reports on keora and baen planting in Barguna; Daily Star and Prothom Alo reports on erosion at Tengragiri.
  - **Hatiya.** Keora planted on risen chars of the Meghna estuary (about nine in ten trees measured there are keora), short grass on the flats, a small herd of water buffalo, as herds are kept on the coastal chars round Hatiya (Sandwip, Companiganj, Subarnachar), and brown water heavy with Meghna silt. Source: Prothom Alo English, "Coastal buffalo farms at risk of disappearing". The buffalo at Hatiya itself are an inference from the neighbouring chars.
  - **Nijhum Dwip.** The national park: keora planted from 1972 on mud and sand flats, with gewa and baen beneath (keora 60%, gewa 20%, baen 17% of the trees measured), sandier mud, small creeks and herds of spotted deer (chital). Sources: Nijhum Dwip National Park (Wikipedia); BSS on Nijhum Dwip.
  - **Mirsharai.** Wide grey mudflats cut by tidal channels, young keora planted on them, many pools, and the Mirsharai hills low on the eastern horizon. On the 2021 map, 40% of the ground within 600 m of the plots is bare flats. Source: The Business Standard, "Afforestation project taken even before new land rises in Bay" (keora, baen, kakra and gewa planted on new land at Mirsharai and Sitakunda).
  - **Sitakunda.** Guliakhali: green grass instead of sand, a dense web of thin canals that fill at high tide, keora forest on both sides, and the Sitakunda hills (Chandranath) on the eastern horizon. Sources: Guliakhali Beach (Wikipedia); The Business Standard, "Ctg's Guliakhali sea beach now a protected tourist area" (keora forest on one side, the sea on the other).
  - **Moheshkhali.** The country's only hilly island: baen (Avicennia, every tree measured there) with grey-green crowns, grey mud, salt pans drawn on the open flats beyond the forest where the map shows grass, bare ground or wetland, and the island's hills on the horizon. Sources: Moheshkhali Island (Wikipedia); The Financial Express on the betel leaf gardens of the Moheshkhali hills; The Business Standard on the mangroves of Sonadia.
  - **Gorakghata.** The town and landing on the Moheshkhali channel: young baen with some keora (baen 76% of the trees measured), country boats with nipa-thatch roofs moored along the mapped channel, and the Moheshkhali hills behind the town.
  - **Sundarbans Delta.** The reference stands of natural mangrove (sundri, gewa and keora). They are not drawn as the Sundarbans: a closed forest with dense young growth beneath, no grass on the shaded mud, a dense web of creeks with nipa palms on their banks, and dark water.
  - Hills are drawn as ridgelines at 600 m, sized to the angle a range of that height and distance makes above the horizon, and faded into the haze. Their outline is drawn, not taken from a terrain model. Animals, boats, channels and salt pans are drawn; none was counted or mapped.
- **More trees on all the land.** Trees grow on the mapped mangrove and woodland, with young trees under them, and on the land beyond the forest: fruit and timber trees round the homesteads, lines of trees along the field bunds and clumps on the grassland, kept clear of the palms and huts. How many are drawn is set in one place, `apps/web/src/lib/twin/density.ts`: `TREE_DENSITY` (now 2, twice as many stems as each site's spacing gives) and `TREE_COUNTS`, the most each layer may draw on desktops and on phones. To draw more, raise both, then check the twin still runs smoothly on a phone.
- **Grass and leaves.** Grass on the flats and the scanned grass tufts are a deeper olive green, as tidal grass is in the dry season, not a bright spring green. Leaf and frond cards keep their coverage at a distance, so far crowns stay full instead of thinning to dots, and shaded foliage stays green instead of turning sky blue. Forest crowns are deep, rounded domes whose leaf sprays face every way between the sky and the side, so a crown looks whole from the ground, from the side and from straight above, and a spray seen edge-on fades out instead of showing as a thin streak.
- **Moving about the whole forest.** Every view can leave the plot: in Aerial and Ground a right-drag, two fingers or the arrow keys slide the view along the ground; in Top a drag moves over the forest like a map; Walk and Fly go anywhere in the drawn forest, up to 240 m from the plot. Reset view brings the camera back to the plot.
- **Full screen on every phone.** Where the browser cannot put the scene into full screen (iPhone Safari allows it only for video), the scene fills the window above the page instead, and the same button or Escape leaves.
- **Runs smoothly and sharply on every device.** The twin watches its own frame rate: on a slow device it lowers its resolution until frames come smoothly, and raises it again when there is time to spare. It never goes below one pixel per screen point, because a phone's dense screen shows anything less as a blur; phones keep up by drawing fewer trees and leaf sprays instead. Every device gets the full-size sky photo, sharp leaf sprays, 4x edge smoothing and the same shadow detail, and the haze starts at 130 m so the forest beyond the plot stays clear. On phones the plot picker wraps, the story bar keeps clear of the zoom buttons and the view bar fits the screen.
- **Smooth water and banks.** Channels and pools are drawn by the ground shader as still water, not by the open water surface, which seen edge-on in a narrow channel reads as a pale path. Mud lying within a few centimetres of the water line is steepened into a clean bank, so shores do not wander across the ground's triangles or shift with the tide. The water's reflection is drawn at twice the resolution on larger screens. Where water meets mud it clears over its last few centimetres, reading the depth below from the ground heights, so the mud shows through the shallows and the edge dissolves instead of cutting a hard line. Distant water has gentler light and dark bands.
- **Drawn setting by tidal position (fallback).** A plot recorded as seaside is drawn at the forest edge, with bare mud and then open water beyond it. Middle is drawn inside the forest with a tidal creek behind. Landward is drawn on higher, drier ground with an embankment and fields behind.
- **Walk and fly.** On foot at eye height, stopped by stems and by deep water; flying anywhere above the ground. Keys and drag on desktop, an on-screen pad on touch screens.
- **Plot story.** Six camera shots with captions from the plot's own records, read aloud by the browser's speech voices in English or Bangla. Bangla needs a Bangla voice on the device; without one, captions only.
- **Build your own plot.** A visitor enters site, tidal position, stand age and plants. The page shows the structure index of the entered trees and an indicative lower bound read off surveyed stands at the same site, labelled "Indicative, not creditable". Nothing is stored on a server; the entries stay in the browser.
