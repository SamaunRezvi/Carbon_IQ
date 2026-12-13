import type { KnowledgeUnit } from "./types.js";

const DOCS = "Carbon_IQ project documentation";
const base = { licence: "Project documentation", retrieved: "2026-12-04", reviewer: null } as const;

/**
 * Platform knowledge written from this repository's own documents. Figures that change with the
 * data are not written here: the assistant must read them through a tool.
 */
export const UNITS: readonly KnowledgeUnit[] = [
  {
    ...base,
    id: "K-001",
    title: "What the share withheld (haircut) means",
    text: "The share withheld, also called the haircut, is one minus the ratio of the lower bound to the point estimate. A credit uses the lower bound, so the share withheld is the part of the estimate that is held back on purpose because it is uncertain.",
    source: `${DOCS}, 05 science and data, Method`,
  },
  {
    ...base,
    id: "K-002",
    title: "How the lower bound is calibrated",
    text: "The lower bound is a one-sided 90 percent bound from split conformal prediction on the log scale. Each site is predicted by a model that has not seen that site (leave-one-site-out), and the calibration residuals come from the other sites only. A credit is the lower bound, never the point estimate.",
    source: `${DOCS}, 05 science and data, Method`,
  },
  {
    ...base,
    id: "K-003",
    title: "The target is a structure index, not carbon",
    text: "The modelled quantity is a stand structure index: the sum of diameter squared times height over measured trees, in cm2 m. It describes tree size and is not a carbon amount. Turning it into carbon needs species allometry, wood density and a stated carbon fraction, which are not applied to the modelled estimate or its lower bound. The plot twin gives a separate biomass carbon figure per plot with the source paper's equations (K-017).",
    source: `${DOCS}, 05 science and data, Limits`,
  },
  {
    ...base,
    id: "K-004",
    title: "How the ledger detects tampering",
    text: "Every ledger entry stores the hash of the entry before it, so changing any earlier entry breaks every hash after it. Batches also carry a Merkle root. Verification is a pure function over the stored rows. There is no public blockchain in version 1, so there is no external consensus.",
    source: `${DOCS}, 04 decisions, ADR-007`,
  },
  {
    ...base,
    id: "K-005",
    title: "Credit unit states",
    text: "A unit is proposed, then issued, then retired, or it is rejected. Only units measured in tCO2e can be issued, so a structure index cannot become a credit. A plot can have only one open unit at a time, which stops the same plot being credited twice.",
    source: `${DOCS}, 03 architecture, Ledger`,
  },
  {
    ...base,
    id: "K-006",
    title: "Consent before issue",
    text: "A unit cannot move to issued without a recorded consent status for the plot. The check sits in the core module that writes the ledger, so it applies to every caller.",
    source: `${DOCS}, 02 requirements, FR-18`,
  },
  {
    ...base,
    id: "K-007",
    title: "Simulated data is never credited",
    text: "Anything produced by a simulator is labelled as simulation and stored with origin set to simulation. The database refuses a credit unit that points at a simulated plot, so simulated results cannot enter a credit calculation.",
    source: `${DOCS}, 06 simulation and agent, Part A`,
  },
  {
    ...base,
    id: "K-008",
    title: "Where the plot data comes from",
    text: "The plot data is the Figshare dataset Vegetation and soil data: mangrove plantations in Bangladesh, by Uddin and Lovelock (2023), DOI 10.6084/m9.figshare.22226563. The project records it as CC BY 4.0. The files are checked against their MD5 checksums on import. The licence still has to be confirmed on the Figshare page.",
    source: `${DOCS}, 05 science and data, Data sources`,
  },
  {
    ...base,
    id: "K-009",
    title: "Subplots set aside from the import",
    text: "Three subplots (WT6P1SP1, WT6P1SP2, WT6P1SP3, Borguna East) are recorded about 100 km from the rest of their transect, most likely a longitude typo in the published sheet. The import sets them aside and reports them. It does not guess a corrected position.",
    source: `${DOCS}, 05 science and data, Limits`,
  },
  {
    ...base,
    id: "K-010",
    title: "What the coverage figure does and does not promise",
    text: "Coverage is the share of plots whose measured value was at or above the lower bound when the site was left out. The guarantee is marginal, over all plots together. It does not hold at every site, so a site can fall well below the target.",
    source: `${DOCS}, 05 science and data, Limits`,
  },
  {
    ...base,
    id: "K-011",
    title: "Satellite predictors did not help in these tests",
    text: "Sentinel-2, Sentinel-1, SRTM, Landsat history, GEDI, ALOS PALSAR and water proxies were tested as predictors. None improved the cheap baseline of stand age, tidal position and coordinates. This is a result for this dataset and method. It is not evidence that satellites cannot help elsewhere.",
    source: `${DOCS}, 05 science and data, Results`,
  },
  {
    ...base,
    id: "K-012",
    title: "What the attack simulator shows",
    text: "The attack simulator injects eight kinds of dishonest submission built from the real plot records and sends them through seven checks. It reports what was rejected, what was only flagged for a person to review, and what was missed, with the random seed. It tests only the attacks we thought of. It says nothing about unknown attacks or physical sensor tampering.",
    source: `${DOCS}, 06 simulation and agent, Part A`,
  },
  {
    ...base,
    id: "K-013",
    title: "Plantation data is not natural forest data",
    text: "The estimates come from plantation plots with a known age. They do not apply directly to natural forest or to smallholder land without planting records. There are eight plantation sites in the data.",
    source: `${DOCS}, 05 science and data, Limits`,
  },
  {
    ...base,
    id: "K-014",
    title: "What the assistant can and cannot do",
    text: "The assistant reads records and explains them. It has no tool that creates, changes, issues or retires a credit, and it cannot reach the network. Every figure it gives comes from a read-only tool result, and it cites the record or passage behind each claim. When the evidence is missing it says so.",
    source: `${DOCS}, 06 simulation and agent, Part C`,
  },
  {
    ...base,
    id: "K-015",
    title: "Converting carbon to carbon dioxide",
    text: "Carbon dioxide has a molar mass of 44 and carbon has 12, so a mass of carbon is multiplied by 44/12 (about 3.667) to give the mass of carbon dioxide it forms, and divided by 44/12 for the reverse.",
    source: "Atomic masses of carbon (12) and oxygen (16)",
    licence: "Standard chemistry",
  },
  {
    ...base,
    id: "K-016",
    title: "How soil carbon is estimated from the soil samples",
    text: "The soil cores give bulk density and loss on ignition for up to five layers per subplot, down to 1 m. Soil organic carbon is estimated from the published loss on ignition with equation 1 of Uddin, Abdul Aziz and Lovelock (2023), %OC = 0.1109 LOI squared minus 0.4383 LOI plus 0.3453, and each layer holds bulk density times its depth times %OC. A 1 m figure is given only when all five layers have an estimate. The equation was fitted on loss on ignition from 1.2% to 6.8%, and about a third of the layers lie above that. Below about 2.87% it gives less than zero, so those layers count as zero. Where it gives more carbon than the organic matter itself, the layer gets no estimate. The curve in the paper's Figure S2 has a constant of 1.0873 instead of 0.3453. The figure is given per plot only: no site or regional soil carbon is given.",
    source: `${DOCS}, 05 science and data, Soil samples in the product; Uddin, Abdul Aziz and Lovelock (2023), Global Change Biology, doi 10.1111/gcb.16674`,
    retrieved: "2026-12-13",
  },
  {
    ...base,
    id: "K-017",
    title: "How biomass carbon is estimated from the measured trees",
    text: "Each stem's above-ground biomass comes from the equations Uddin, Abdul Aziz and Lovelock (2023) used for these plots: Mahmood et al. (2019) for planted Sonneratia apetala and the Chave et al. (2005) mangrove model for every other species, with one wood density of 0.752 g cm-3 for all species. Root biomass uses Komiyama et al. (2008). Carbon is 0.50 of above-ground and 0.39 of root biomass. Trees were measured in a 10 m circle and saplings in a 3 m circle, and each is scaled to a hectare from its own circle. With these equations the published files come within 10% of the paper's plantation tree carbon. The paper gives no prediction interval for the equations; the range shown compares the equations of its Table S1 that fit the data, which is not a confidence interval. Dead wood, litter and soil are not included, and no biomass figure enters a credit. The figure is given per plot only.",
    source: `${DOCS}, 05 science and data, Biomass carbon estimate; Uddin, Abdul Aziz and Lovelock (2023), Global Change Biology, doi 10.1111/gcb.16674, section 2.3 and Supporting Table S1`,
    retrieved: "2026-12-13",
  },
  {
    ...base,
    id: "K-018",
    title: "Plot biomass against the Bangladesh Forest Inventory",
    text: "The national forest inventory reports above-ground biomass of 74.76 t per hectare for mangrove plantations in the Coastal zone and 98.37 t per hectare (sampling error 8.18%) for the Sundarbans zone, with 80.56 in the Sundarban West and 119.69 in the Sundarban East forest division. The published plot data with this platform's equations give a mean of 79.2 t per hectare over the 199 plantation subplots, 6% above the inventory, and 77.6 over the 45 natural Sundarbans subplots, 21% below the zone figure and close to the West division. The inventory measured other plots in 2016 to 2019, counted stems from 2 cm diameter and used each species' own wood density, so this checks scale, not individual plots. A plot-by-plot check needs the inventory's plot data, which the platform does not hold yet.",
    source: `${DOCS}, 05 science and data, Against the national forest inventory; GoB (2020), Tree and Forest Resources of Bangladesh: Report on the Bangladesh Forest Inventory, Forest Department, Tables 5.10 and 5.11 and Appendix 5.2.4`,
    retrieved: "2026-12-14",
  },
  {
    ...base,
    id: "K-019",
    title: "Checking the biomass equations against the forest inventory",
    text: "The three equations used for biomass were checked against the Bangladesh Forest Inventory's own documents. The Sonneratia apetala equation of Mahmood et al. (2019), ln(AGB) = -1.7608 + 2.0077 ln(D) + 0.2981 ln(H), appears in its Estimation Procedures with biomass in kg, D in cm and H in m. The Chave et al. (2005) mangrove model and the Komiyama et al. (2008) root equation appear in its analysis R script with the same coefficients, wood density in g cm-3, diameter in cm and biomass in kg. The Mahmood et al. (2019) abstract gives the same S. apetala coefficients, and Kauffman and Donato (2012), the protocol the source paper followed, prints the Chave and Komiyama equations with the same coefficients and units, gives 39% as the default carbon share of roots, and lists 0.752 g cm-3 as the site average wood density. The full texts of the three papers have not been read. The inventory makes two other choices: each species' own wood density, and 0.50 carbon in roots instead of 0.39.",
    source: `${DOCS}, 05 science and data, Biomass carbon estimate; Bangladesh Forest Inventory Estimation Procedures v4, Table 7, and analysis R script (2019); Mahmood et al. (2019) abstract; Kauffman and Donato (2012), CIFOR Working Paper 86, Tables 3 and 5 and page 26`,
    retrieved: "2026-12-14",
  },
  {
    ...base,
    id: "K-020",
    title: "Who decides Article 6 matters in Bangladesh",
    text: "A notification of the Ministry of Environment, Forest and Climate Change of 27 June 2024 formed the Designated National Authority for Article 6. Its Governing Board, chaired by the ministry's Secretary, approves Article 6 activities, including other compliance and voluntary crediting activities, and decides on issuance, authorization, transfers and corresponding adjustments. Its Technical Committee, chaired by the Director General of the Department of Environment, reviews requests and advises the Board. Its Secretariat, the Climate Change and International Convention Section of the Department of Environment, receives documents, checks them for completeness, issues the host country approval and the letter of authorization after the Board approves, keeps the registry, lists eligible verifiers and applies corresponding adjustments. The platform records these decisions with each unit; it does not make them.",
    source: `${DOCS}, 10 credit pathway, Bangladesh's Article 6 arrangements; MoEFCC notification 22.00.0000.085.24.003.24-148, 27 June 2024`,
    retrieved: "2026-12-14",
  },
  {
    ...base,
    id: "K-021",
    title: "Whether a mangrove credit can be authorized under Article 6 in Bangladesh",
    text: "Not yet. Bangladesh's Standardized Crediting Framework covers solar home systems only, with one methodology, and its approved verifiers cover the energy sector only. It admits only activities that started after 1 January 2021, with five-year crediting periods renewable twice. No forestry, mangrove or blue carbon methodology has been approved, and no positive or negative list of activity types has been published. The Governing Board may add methodologies later, including ones already approved under the CDM, the Verified Carbon Standard or the Gold Standard. A voluntary mangrove project also needs the Board's approval. This is a decision for the Governing Board, not something the platform can change.",
    source: `${DOCS}, 10 credit pathway, Bangladesh's Article 6 arrangements; Standardized Crediting Framework in Bangladesh, Program Standard, sections 3, 4.9, 5 and 8`,
    retrieved: "2026-12-14",
  },
  {
    ...base,
    id: "K-022",
    title: "Status of the Bangladesh Carbon Market Framework",
    text: "On 7 December 2026 the cabinet approved the draft Bangladesh Carbon Market Framework, placed by the Ministry of Environment, Forest and Climate Change, for taking part in Article 6 of the Paris Agreement. As reported, it keeps the DNA Governing Board, Technical Committee and Secretariat and sets out benefits, fees and benefit-sharing. Its text has not been published, so which activity types it admits, and when trading would start, is not known from the sources read. Until it is published, the rules in force are those of the 27 June 2024 notification and the Standardized Crediting Framework.",
    source: `${DOCS}, 10 credit pathway, Bangladesh's Article 6 arrangements; UNB news report, 8 December 2026, cabinet approval of the draft Bangladesh Carbon Market Framework`,
    retrieved: "2026-12-14",
  },
] as const;

export const unitById = (id: string): KnowledgeUnit | undefined => UNITS.find((u) => u.id === id);
