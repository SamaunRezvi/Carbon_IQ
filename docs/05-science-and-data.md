# 05. Science and data plan

Status: draft for owner approval. All figures below were produced from public data by scripts that can be rerun. Items not yet verified are marked.

## Data sources used so far

| Source                                                                                                                                        | Content                                                                                                                                                | Licence                    | Notes                                                         |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------- | ------------------------------------------------------------- |
| Vegetation and soil data: mangrove plantations in Bangladesh (Figshare, DOI 10.6084/m9.figshare.22226563)                                     | Trees, saplings, soil bulk density and loss on ignition for 8 plantation sites (tree survey stand ages 10 to 42 years) and a Sundarbans reference site | CC BY 4.0                  | 202 plantation subplots with tree data, 45 reference subplots |
| Soil nutrient status at three depths across 57 grid points, Kushtia, Bangladesh, 2024 (Mendeley Data, frkzb57y7p)                             | Organic matter percent, nitrogen, pH, moisture at 0-20, 20-40, 40-60 cm                                                                                | CC BY 4.0                  | About 8 km by 8 km area. No bulk density                      |
| Sentinel-2, Sentinel-1, SRTM, Landsat Collection 2, GEDI L2A and L4A, ALOS PALSAR yearly mosaics, JRC Global Surface Water (via Earth Engine) | Satellite and terrain layers                                                                                                                           | Open, attribution required | Used for maps and for the tests below                         |

Sources identified but not yet used: Bangladesh Forest Information System allometric equations and wood densities (free registration), Bangladesh Forest Inventory 2019 (FAO microdata, registration), BARC land resources layers, a national forest inventory methodology paper. Their counts and contents in any compendium are unverified until downloaded.

## Method

- Target for the tests: a stand structure index per subplot, the sum of diameter squared times height over measured trees. It is an index of stand size, not carbon.
- Models: random forests on small feature sets. Light tuning, fixed seeds.
- Validation: leave-one-site-out, so every prediction is for a site the model has not seen.
- Uncertainty: one-sided split conformal bound at 90 percent. Residuals for calibration come from leave-one-site-out predictions on the other sites only.
- Haircut: one minus the ratio of the lower bound to the point estimate, in original units.
- Extra measured plots: whole plots at the new site are added with extra weight, and the bound is recalibrated on residuals from those plots when at least nine residuals exist, otherwise the cross-site bound is kept.

## Results

### Baseline with cheap covariates (age, tidal position, coordinates)

- Leave-one-site-out R squared 0.70 on the log scale. A site-mean baseline scored negative.
- One-sided 90 percent bound coverage 90.6 percent over 202 subplots.
- Coverage by site ranged from 65 to 100 percent. Three sites (Mirsharai, Nijhum Dwip, Sitakunda) were between 65 and 72 percent.
- Median haircut about 50 percent.

### Satellite and related predictors (all negative)

| Predictor family                                                                                                        | Result                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Sentinel-2 bands and indices, Sentinel-1 C-band, SRTM elevation and slope                                               | Satellite only R squared 0.07, haircut 72 percent. With age 0.66 (below 0.70)                       |
| Landsat annual dry-season NDVI history, 1985 to 2020, to estimate stand age                                             | Age error 8.3 years against 9.1 for a mean baseline. Using the estimated age gave no benefit        |
| GEDI L2A canopy height and L4A biomass density                                                                          | Footprints within 60 m for 91 of 202 subplots. Correlation with field heights 0.33 to 0.44. No gain |
| ALOS PALSAR L-band radar                                                                                                | Correlation with the index up to 0.17. Slightly worse when added                                    |
| Water and tide proxies (inundation frequency, MNDWI percentiles, JRC occurrence and recurrence, distance to open water) | No gain, slightly worse when added                                                                  |
| Averaging three subplots into plots                                                                                     | Age-based model improved to R squared 0.80. Satellite still 0.06                                    |

A check on the extraction showed values were sensible (Sentinel-2 NDVI 0.42 to 0.83 at the plots, correlation 0.93 with Landsat NDVI), so the negative results are not caused by a broken pipeline. Possible reasons are not tested: small plots against 10 m pixels, mixed mud and water pixels, age dominating stand structure in plantations, and a small number of sites.

### Value of measuring extra plots at the new site

- Larger sites (12 to 18 plots), four plots measured: coverage moved from 98.5 percent to 88.6 percent and haircut from about 52 percent to 35 percent.
- Smaller, harder sites, three plots measured: coverage rose from about 67 percent to 85 percent, haircut did not fall (about 45 to 52 percent).
- Model-uncertainty-guided and spread-based plot choice were not clearly better than random. This is not claimed as a benefit.
- Only three sites were large enough for the four and five plot comparisons.

### Soil organic matter and equivalent soil mass (mangrove soils)

- Organic matter stock to 50 cm increased with plantation age (about 187, 261 and 290 Mg per ha for 5 to 15, 16 to 30 and 31 to 42 years) and stayed below the reference site.
- Equivalent soil mass correction changed comparisons little here, because soil mass to 50 cm was similar across groups.
- The organic matter column in the plantation file does not follow the same formula as in the reference file; recomputed on the reference basis the plantation stocks fall by about 40 percent. The sign of the conclusion holds, the magnitude does not. The protocol in the source paper must be read before use.
- These are organic matter figures, not carbon. No conversion factor has been applied.

### Soil samples in the product

The two soil files are imported as published (`packages/ingest/src/soil.ts`), checked against the Figshare checksums, and stored in the `soil_sample` table, one row per subplot and layer. The layers are 0-10, 10-30, 30-50, 50-75 and 75-100 cm; each core was cut from the middle of its layer (for example 15-25 cm for the 10-30 cm layer), as the files record.

- Kept: 897 samples on 238 mapped subplots (723 plantation, 174 Sundarbans). Not every subplot has all five layers: 86 have five, 47 four, 73 three, 28 two and 4 one.
- Set aside, each with its reason in `apps/web/src/data/soil.json`: 13 rows whose sample id names a different subplot than their own transect, plot and subplot columns, 1 row whose depth columns name two layers, and 81 samples of subplots that have no plot on the map (no tree with coordinates, or one of the three misplaced subplots).
- Recovered: in the plantation file Excel stored the layer "10-30" as the date October 1930. Reading the date back as month and year gives "10-30" exactly; any other stored date is refused.
- Kept with a note: one id with a stray character, five rows whose `depth_no.` disagrees with the id, field layer and cored depth, and one row with a wrong `depth_interval`.
- Loss on ignition: the published percentage is stored as given, and the database also works it out from the two weights (`loi_from_weights`). They agree in all 174 reference samples but in only 66 of 723 plantation samples; in the rest the published figure is about 1.5 to 1.9 times the weight-based one. The paper does not explain the difference. The published figure is the one used for carbon (see below).
- Bulk density is stored in g cm-3. The files give no unit; the values (0.45 to 2.09) only fit g cm-3.

### Soil organic carbon estimate

Source: Uddin, Abdul Aziz and Lovelock (2023), Importance of mangrove plantations for climate change mitigation in Bangladesh, Global Change Biology 29: 3331-3346, doi 10.1111/gcb.16674 (CC BY 4.0), sections 2.2 and 2.3, and its Supporting Information (Appendix S1). Read on 2026-12-13.

- Sampling, as the paper describes it: uncompressed cores taken near the centre of each subplot with a 1 m open-faced gouge auger, a subsample from the middle of each of the five layers, oven dried at 60 C to constant mass, ground and sieved at 2 mm. Bulk density is dry mass over sample volume. Loss on ignition at 550 C (Dean 1974).
- Organic carbon: equation 1 of the paper, %OC = 0.1109 LOI^2 - 0.4383 LOI + 0.3453 (R2 0.72), fitted to 100 samples from these plots that were also run on an elemental analyser at the University of Hawaii at Hilo.
- Stock per layer: bulk density times the layer's depth interval times %OC, in Mg C ha-1; summed over the five layers to 1 m, as in the paper. The product gives a 1 m figure only when all five layers have an estimate (85 subplots); otherwise it gives the sum of the layers it has and their depth.
- Which loss on ignition: through equation 1, the published figure gives the paper's Table 1 soil carbon for the East coast (121.8 against 123.2 Mg C ha-1, layer means over all kept samples) and comes close for the Sundarbans reference (330.1 over all samples, 297.9 over the 15 complete cores, against 305.7). The figure from the weights gives plantation stocks of 4 to 19 Mg C ha-1, under a fifth of the paper's. So the published figure is used.
- Not reproduced: Central (67.6 against 99.3) and West (128.2 against 166.9) come out lower than the paper. The reason is not known; the regional grouping or the way the paper averaged plots may differ.
- Equation constant: the caption of Supporting Figure S2 gives the constant as 1.0873, not 0.3453, and the curve drawn in that figure matches 1.0873 (about 0.65% carbon at 2% loss on ignition). With 1.0873 every region comes out 50 to 60% above the paper's Table 1. The printed 0.3453 is used because it reproduces the paper's own stocks; the difference (0.74 percentage points of carbon in every layer) is stated on the page.
- Fitted range: the samples behind the equation run from 1.2% to 6.8% loss on ignition. 275 of the 897 kept samples lie above that (103 of the 174 reference samples). The paper applies the equation to them too, and so does the product; each such layer is marked "beyond fit".
- Below about 2.87% the printed equation gives less than zero (84 samples). Those layers count as zero, which is low: the lab measured about 0.5 to 1% carbon at that level.
- Where the equation gives more carbon than the organic matter lost on ignition (2 samples, above about 12.7%), the layer gets no estimate.
- The estimate is labelled Estimated, per plot only. No site or regional soil carbon figure is published by the product, and no soil carbon enters a credit.
- The Supporting Information also lists the allometric equations the paper used for trees; they are now used for biomass carbon (next section).

### Biomass carbon estimate

Source: the same paper, section 2.3 and Supporting Table S1. The equations are taken as the paper reports them; they have not yet been checked against the original publications.

- Above-ground biomass per stem in kg: Mahmood et al. (2019) for planted Sonneratia apetala, ln(AGB) = -1.7608 + 2.0077 ln(D) + 0.2981 ln(H), fitted for D 3 to 43 cm and H 3 to 26 m; the Chave et al. (2005) mangrove model for every other species, AGB = rho exp(-1.349 + 1.980 ln(D) + 0.207 ln(D)^2 - 0.0281 ln(D)^3). D is diameter at breast height in cm, H height in m.
- Root biomass per stem: Komiyama et al. (2008), BGB = 0.199 rho^0.899 D^2.22.
- Wood density: one site average, rho = 0.752 g cm-3, for every species, as in the paper (Kauffman and Donato 2012).
- Carbon: 0.50 of above-ground and 0.39 of root biomass (Kauffman and Donato 2012).
- Area: trees (diameter 10 cm and up) were measured in a 10 m radius circle and saplings in a 3 m radius circle; each is scaled to a hectare from its own circle.
- Check against the paper's Table 1 (Mg C ha-1, mean over subplots): plantation trees 35.9, 42.2 and 71.9 for the East, Central and West coasts against 33.4, 41.9 and 68.8; saplings 15.7, 10.6 and 9.1 against 17.9, 10.9 and 8. Sundarbans reference trees 37.7 against 42.2, saplings 20.7 against 21.2. A test keeps the plantation figures within 10% (trees) and 15% (saplings) of the paper, and the reference saplings within 15%.
- The reference sapling sheet names its columns `plot_id` and `height`, the plantation sheet `id` and `ht`. Until 2026-12-13 the import read only the second naming and dropped all 573 reference saplings; it now reads both. 13 of them are recorded under the id NT42SP3, which matches no plot (probably NT4P2SP3); they are set aside rather than assigned to a guessed plot, so NT4P2SP3 shows no saplings.
- Range: the paper gives no prediction interval for the equations. The product shows the spread across the equations of Table S1 that fit the data (Chave mangrove, Komiyama, Chave with height, and Mahmood for S. apetala), labelled as such and not as a confidence interval. The Sundarbans multi-species equation is left out because it needs each species' wood density.
- S. apetala stems outside the fitted range are still worked out with the equation and are counted on the page.
- Second source: the Bangladesh Forest Inventory (Forest Department and FAO) uses the same three equations with the same units (D in cm, rho in g cm-3, biomass in kg): Estimation Procedures v4, Table 7 (S. apetala: biomass in kg, R2 0.9744, 61 trees, DBH 4 to 45 cm), and its 2019 analysis R script for the Chave mangrove and Komiyama root equations. Its own S. apetala carbon equation, ln(CAGB) = -2.5035 + 2.0042 ln(D) + 0.3188 ln(H), gives about half of the biomass equation, in line with the 0.50 used here. The inventory gives DBH 4 to 45 cm for S. apetala where the paper's Table S1 gives 3 to 43; the page keeps the paper's range. The inventory differs in two choices: each species' own wood density, and 0.50 carbon in roots. The original papers are behind publisher logins and their full texts have not been read; the Komiyama (2005) and Chave height equations used only for the spread are not in the inventory documents.
- Third source and abstracts (read 2026-12-14): the Mahmood et al. (2019) abstract gives the S. apetala equation with the same coefficients, D in cm and H in m (it does not state the biomass unit). The Chave et al. (2005) abstract (PubMed 15971085) says its models were tested on mangrove forests among other types and include one with wood density and diameter only; it gives no coefficients. No abstract of Komiyama et al. (2008) could be read. Kauffman and Donato (2012), CIFOR Working Paper 86, the protocol the paper followed, prints the Chave mangrove equation with the same coefficients (Table 3, page 22) and the Komiyama root equation 0.199 rho^0.899 D^2.22 (page 26), both with biomass in kg, D in cm and rho in g cm-3. It gives 39% as a defensible default carbon concentration for roots (page 26) and says biomass is commonly converted to carbon by 0.46 to 0.5 (page 21), which covers the paper's 0.50. The paper's 0.752 g cm-3 is the "site average" in its Table 5 (page 25), which also lists species values, among them S. apetala 0.559, Avicennia officinalis 0.670, Excoecaria agallocha 0.450 and Heritiera fomes 1.074 (from Simpson 1996 and the World Agroforestry Centre 2011). A plain mean of the 14 listed values is 0.711, and Sonneratia alba is printed as 0.078, so how 0.752 was averaged is not clear. The Mahmood (2019) abstract also gives its Sundarbans multi-species model, ln(TAGB) = -6.7189 + 2.1634 ln(D) + 0.3752 ln(H) + 0.6895 ln(W), with W the wood density in kg m-3.
- Not included: dead wood, litter and soil (soil is the section above). The biomass figure does not feed the structure index estimate, its lower bound or any credit.

### Against the national forest inventory (plot twin mode 4)

Source: GoB (2020), Tree and Forest Resources of Bangladesh: Report on the Bangladesh Forest Inventory, Forest Department, Ministry of Environment, Forest and Climate Change, ISBN 978-984-34-7255-7. Figures are quoted as printed, with table and page.

- Above-ground biomass, t ha-1: Mangrove Plantation in the Coastal zone 74.76 (Table 5.11, p. 118); Sundarbans zone 98.37, sampling error plus or minus 8.18% (Table 5.10, p. 118); Sundarban West Forest Division 80.56 and Sundarban East Forest Division 119.69 (Appendix 5.2.4, p. 141).
- The plot data with this page's equations give a mean of 79.2 over all 199 plantation subplots and 77.6 over the 45 Sundarbans reference subplots (trees and saplings). A test recomputes both from the data and keeps the plantation mean within 10% of the inventory's mangrove plantation figure.
- The plantation mean is 6% above the inventory figure. The reference mean is 21% below the Sundarbans zone figure and close to the Sundarban West division.
- Not comparable plot by plot: the inventory measured other plots in 2016 to 2019, counted stems from 2 cm diameter, used each species' own wood density, and estimated root carbon at 0.50. No standard error is shown for the data set means, because subplots are nested in plots and a simple standard error would understate the spread.
- For the zone level, the inventory also reports carbon in above-ground biomass of 21.79 (Coastal) and 49.28 (Sundarbans) t C ha-1 and in roots of 4.15 and 33.03 (Table 5.14, p. 125). The Coastal zone covers all land in the zone, not only plantations, so it is not used for the comparison.

### Checked against trees that were cut and weighed (plot twin mode 4)

Source: Rahman, M. S. (2021), Sundarbans tree inventory data and allometry scripts, Zenodo, doi:10.5281/zenodo.5544398, CC BY 4.0. Its harvested trees come from Mahmood et al. (2019), Wetlands Ecology and Management 27: 553-569. The files sit in the git-excluded sources folder; the figures below were worked out once from them and are pinned in `lib/species-allometry.ts`.

- 326 Sundarbans trees of nine genera were cut and weighed (diameter 2.1 to 78 cm). Summed over all of them, the twin's equations (Chave 2005 mangrove model at 0.752 g cm-3, Mahmood for S. apetala) give 24.9% more above-ground biomass than was weighed. For the 20 S. apetala trees the twin's equation is 4.0% above.
- The record fits one equation per genus on 249 of the trees and keeps 77 aside. On those 77 the species equations are 3.3% above the weighed biomass.
- With the species equations in place of the twin's (the twin's equation kept for genera the record lacks, 0.7% of plantation and 4.1% of reference biomass), the plantation subplots average 78.3 t ha-1 instead of 79.2 and the reference subplots 70.1 instead of 77.6. A test recomputes both from the plot data.
- Plantations: 78% of their biomass is S. apetala, so the plantation figure, and the credits built on it, hardly change with the equation.
- Sundarbans reference: the gap to the inventory's zone figure grows with species equations, so it does not come from the twin's equations. The record's 140 Sundarbans inventory plots average 124.2 t ha-1 with the species equations (trees from 11.3 m and 5 m radius circles). The reference plots hold 32% of their biomass in S. apetala, while the inventory plots are led by Excoecaria, Heritiera and Ceriops in stem count, which points to younger stands near the shore. That is a likely reason, not a tested one.
- The twin keeps its equations, as decided on 2026-12-14, so its figures stay comparable with the source paper. The check shows they run high for most species other than S. apetala.

### Carbon against stand age (plot twin mode 6)

Source: the same paper, Supporting Tables S2 and S3, taken as printed.

- Biomass carbon (Mg C ha-1) against stand age x in years, y = a exp(bx): East 26.32 and 0.0233 (R2 0.42, p 0.00014), Central 22.23 and 0.0319 (R2 0.79, p 0.000029), West 11.47 and 0.0589 (R2 0.79, p 0.00015).
- Soil organic carbon to 1 m against stand age, y = a + bx: East 102.4 and 0.9991 (R2 0.04, p 0.47), Central 71.5 and 1.1086 (R2 0.16, p 0.13), West 115.5 and 1.682 (R2 0.14, p 0.24). None of the soil slopes is significant.
- The curves come from a chronosequence: plots of different ages, each surveyed once in 2020. They describe a coast, not a plot, and say nothing certain about how one plot will grow.
- Ages shown: 5 to 42 years. The surveyed plantations are 10 to 42 years old; the paper caps its own projections at the 40 year level.
- Band: the standard deviation of log(observed / curve) over the coast's surveyed plots (plot means of the subplots, two degrees of freedom taken), times 1.645 either side of the curve. It is a product choice, not from the paper, and assumes the scatter is the same at every age.
- Refit check: fitting log(biomass) on age over the published plot means gives West 14.57 and 0.0530 (25 plots), East 23.03 and 0.0289 (20 plots), Central 21.47 and 0.0323 (24 plots), close to but not equal to the paper. A test checks that at least 80% of each coast's plots fall inside the band.
- The soil points on the chart use the soil estimate above, which does not reproduce the paper's Central and West soil figures; they sit below the paper's line on those coasts.

### Carbon forecast and credit later on (forecast page)

- Each plot that may be offered starts from the carbon of its measured trees and saplings, as tonnes of CO2e per hectare. It is scaled by how much the regional biomass curve above rises between the plot's age now and its age 5, 10 and 20 years later. Ages are held between 5 and 42 years, the range the curve was fitted on.
- The prototype credit at each horizon is those tonnes less the share the site's lower bound withholds today, the same rule a unit is proposed with.
- Only sites where the lower bound held for enough plots are listed. Soil carbon is left out because its link with age is not significant.
- Assumptions: the stand is not cut, burnt, eroded or lost to a storm; the withheld share stays as it is; no deduction for leakage or a buffer pool. It is labelled Indicative. A credit for growth is never issued in advance: the plot has to be measured again, checked by an auditor and issued by the registry.
- A landowner can choose one plot on the dashboard and see the same figures for that plot. The assistant reads the site figures through a read-only forecast lookup.

### Plots measured again (re-measure check)

- When an auditor measures a plot again, the new stand index is compared with the plot's first survey.
- Lower than the first survey is flagged as possible cutting or loss and goes to a person.
- The expectation scales the first survey along the regional biomass curve to the new date. The curve was fitted on biomass carbon and is used here only to scale the stand index, so the expectation is indicative. The cautious expectation takes off the site's withheld share. A plot below it is also flagged.
- Both are rules, not a trained model, and neither uses a threshold chosen by hand. A flag asks a person to look; it does not say the plot was cut.

### Field plan to open held-back sites

- Sites where the lower bound held for fewer than the target share of plots, with the site left out, are not offered. For each, the value-of-measurement simulation above is read as a plan: for each number of plots, that many are drawn by stratified random choice 40 times, the site's bound is recalibrated from them with the auditor's recalibration rule, and it is checked on the plots not drawn.
- A site counts as open at the first number where the bound holds for the target share and still does one plot later, so a lucky draw does not open it. One stratified draw of that size is listed as the plots to measure.
- With the published survey: Sitakunda opens after 6 plots, Mirsharai after 9, Borguna West after 12. Nijhum Dwip does not open within its 17 surveyed plots, so new plots have to be surveyed there first.
- Opening has a price: the bound fitted on the site's own plots withholds more at the hardest sites (Sitakunda about 46 to 65 percent, Mirsharai about 44 to 69 percent). Choosing plots by model uncertainty was not better than random in the research runs, so it is not used.

### Storm exposure

- Source: IBTrACS version 4, North Indian basin (Knapp et al. 2010; NOAA NCEI), downloaded 24 December 2026. Wind radii by quadrant come from the US agency (JTWC) fixes, which start in 2001 in this basin.
- Each track is followed in quarter-hour steps between fixes, with position and radii interpolated. A site counts as reached when its centre (the mean of its surveyed plots) lay inside the 34 knot or 64 knot radius for that direction. No distance is chosen by hand.
- 2001 to 2026: gale-force winds reached each site 10 to 14 times, about once every 2 to 2.6 years. Hurricane-force winds reached Borguna East, Borguna West and the Sundarbans reference in Sidr (2007) and Gorakghata and Moheshkhali in Mora (2017).
- Wind is not damage: forest loss depends on surge, stand and shore. No buffer share is set from this yet, and mangrove loss from satellite maps is not measured yet.

### Microalgae calculator

- Carbon dioxide taken up = dry biomass times its carbon share times 44/12. Every number is entered by the user; the platform holds no microalgae data and makes no credits from it.
- The shortcut of 1.88 kg CO2 per kg of dry biomass is shown for comparison. It matches the elemental formula CO0.48H1.83N0.11P0.01 when all its carbon counts, but its source paper has not been confirmed.

### Kushtia agricultural soil

- Organic matter 1.2 to 2.7 percent. Correlation of organic matter with moisture in the top layer was about -0.06, so moisture does not predict organic matter in this data.
- No bulk density, so no stock or equivalent soil mass can be computed.

## Limits

- The target is a stand index, not carbon. The plot twin shows a separate biomass carbon figure per plot with the source paper's equations, but it does not feed the estimate or credits. A creditable conversion still needs the equations checked against their original publications and species wood densities (Bangladesh Forest Information System, registration required).
- Plantation data (known age) is not the same as natural forest or smallholder farms without records.
- Eight plantation sites, one reference site, one agricultural area of limited extent.
- Coverage guarantees are marginal. They do not hold at every site.
- Three subplots (WT6P1SP1 to SP3, Borguna East) are recorded about 100 km from the rest of their transect, most likely a longitude typo in the published sheet. The import sets them aside and reports them instead of guessing a correction. The earlier research results used all 202 plantation subplots. The product code now reruns the method on the remaining 199 and reproduces them closely: bound held for 89.5% of plots against a 90% target (90.6% on 202), median share withheld 48.2% (50% on 202), with the same weak sites (Mirsharai and Sitakunda, where the bound held for under 75% of plots).
- Results describe this dataset and method. They are not evidence that satellites cannot help elsewhere.

## Verification list before any external claim

1. Read the source paper for the loss-on-ignition protocol and plot sizes. Done on 2026-12-13 (see the soil and biomass sections).
2. Obtain allometric equations and wood densities and compute biomass and carbon with cited parameters. Partly done: biomass carbon is computed with the paper's equations as it reports them. Checked on 2026-12-14 against the Bangladesh Forest Inventory documents (see the biomass section). Coefficients and units of all three equations now agree across the inventory documents, the Mahmood abstract and Kauffman and Donato (2012) (see the biomass section). Decided by the owner on 2026-12-14: keep the paper's site average of 0.752 g cm-3 for every species, so the figures stay comparable with the paper's Table 1; the species values of Kauffman and Donato (Table 5) are recorded above but not used. Still open: the full texts of the three papers.
3. Obtain Bangladesh Forest Inventory 2019 plots for a larger and independent check. The inventory documents are in hand; the plot data need an approved account on the Bangladesh Forest Information System, which is pending. Done meanwhile: a check of the equations against 326 weighed Sundarbans trees from an open record (see the section on weighed trees).
4. Check emission factors for the emission simulator against the IPCC guidelines and Bangladesh specific sources. Done for the factors in use, see the emission simulator part of the simulation document. A Bangladesh calorific value for kiln coal was not used: the reports disagree (6,135 and 7,192 kcal/kg) and do not say whether the values are gross or net.
5. Read the full text of the draft national carbon market framework and the national designated authority documents. Partly done on 2026-12-14: the DNA notification, the Article 6 Readiness Roadmap and the Standardized Crediting Framework Program Standard were read (see `10-credit-pathway.md`). The framework text itself is not published on the Department of Environment's site.
6. Literature check before any statement of novelty. Related work found so far: conformal prediction for soil organic carbon from remote sensing (Kakhani et al. 2024), smallholder soil carbon accounting comparisons, satellite limits on heterogeneous smallholder plots, knowledge-graph augmented greenwashing detection with abstention, and carbon accounting assistants.

## Reproducibility

Scripts and outputs live in a local research folder that is not part of the repository. Each figure above comes from a script with a fixed seed. When modelling code is written for the product, it will be rebuilt in the repository from the method described here, and the figures will be reproduced from it.

The product figures are produced with `packages/ingest` (`npm run export:plots -w @carbon-iq/ingest -- <data folder> apps/web/src/data/plots.json apps/web/src/data/trees.json apps/web/src/data/soil.json`) and then `python -m carbon_iq_model.report apps/web/src/data/plots.json apps/web/src/data/estimates.json` in `services/model`. The plot, tree, soil and estimate files are committed so the web app builds without the raw data. The tree file keeps, for every tree and sapling, its row in the published sheet (header row 1) and its number on the field sheet, so each value in the product can be traced back to the file. The database seed (`npm run seed -w @carbon-iq/db`) loads the survey from these files and then the soil samples onto the same plots.
