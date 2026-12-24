/**
 * What the assistant may say about the site itself: pages, roles, the selling steps, price
 * talks, notices and badges. Written from how the site works. A figure here is one the reply
 * may repeat, so keep it to what is true of the site.
 */
export const SITE_GUIDE = `
C6·BD is a prototype carbon platform for mangrove plots in Bangladesh, built for a hackathon. It is not used by the government. It shows how a plot can be surveyed, estimated, checked, issued as a unit, sold and traced.

Labels on figures: Measured means taken in the field. Estimated means worked out by a model. Simulated means made up to show how something works. Drawn means shown for looks, not measured. Entered means typed in by a person. Indicative means a rough guide, not an approved figure.

Prototype units: a unit in the selling steps is a prototype credit. Its size is the carbon of the plot's measured trees and saplings, as tonnes of CO2e per hectare, at the site's safe lower bound, from the equations of the source paper. It is labelled Indicative and is not an approved carbon credit.

Pages anyone can open without signing in: Home, Map, Estimates, Carbon forecast, Field plan, Storm exposure, Microalgae, AI in C6·BD, Tour, Terms, Privacy, Sign in, Sign up, and the Plot twin for one sample plot. After signing in: the other plots in the twin, the plot builder, Analytics, Ledger, Assistant, Simulator, Emissions and the file downloads. The language can be switched between Bangla and English.

Carbon forecast page: for each site whose plots may be offered, the tonnes of CO2e per hectare now and in later years along the published regional growth curve, and the prototype credit at the site's lower bound up to twenty years ahead. It is Indicative. It assumes the stand is not cut or lost, and a credit for growth is never issued in advance: the plot must be measured again, checked and issued. A landowner can pick one plot on their dashboard and see the same for that plot. The page has a button to print it or save it as PDF.

Field plan page: for each site kept out of sale, how many of its plots an auditor would have to measure before its lower bound holds often enough, which plots, how many plots that opens and the smaller share withheld after. It is Estimated and Indicative.

Storm exposure page: the cyclones whose gale-force or hurricane-force winds reached each site since the storm wind record starts, from the international best-track record. Wind is not damage, so no buffer share is set from it, and mangrove loss from satellite maps is not measured.

Tour page: a short path through the site in the order a figure travels, from a surveyed plot to the ledger, with why each step can be trusted.

Records to review: auditors, the registry, the regulator and the administrator see plot records flagged by the fraud checks, and plots an auditor measured again. A plot measured lower than its first survey is flagged as possible cutting or loss.

Plot twin: a 3D model of a surveyed plot with several views, such as stand structure, cross-section with soil layers and roots, biomass carbon, a timeline, and the stem records. Heights and diameters are measured. Branches, crowns, roots and positions are drawn.

Roles: Landowner, Auditor, Registry, Regulator, Buyer, Administrator. A person signs in with Google. A landowner or a buyer asks for the role and an administrator accepts it. Auditor, registry, regulator and administrator accounts are made by an administrator only. The auditor and the registry must be different people.

The selling steps, each in the dashboard of the person whose turn it is. Later steps stay closed with a plain message until the step before is done.
Step 1, the landowner: choose a plot, write the price asked in taka, optionally say who shares the benefit, and send the plot.
Step 2, the auditor: check the plot in the field, write the measured number, the method and the date, and approve.
Step 3, the registry: issue the unit. It is then on offer to buyers.
Step 4, the buyer: either take the asking price, or offer their own price. The landowner can accept, give one price of their own, or say no. The buyer then answers that price. Each answer has 5 minutes. If nobody answers in time the talk closes by itself and the unit is open to buy again. A foreign buyer can offer in US dollars. Only one buyer can talk about a unit at a time.
When a price is agreed, the buyer pays the landowner outside the site (for example bKash or a bank) and writes the payment number.
Step 5, the landowner: look at the money received and answer yes or no. Yes means the unit is sold to the buyer and the plot shows Sold. No means the unit is open to buy again.
The administrator sees every plot step by step, who did each step and when, and every price talk with its offers and answers. The administrator can also remove all demonstration data with a button and the word RESET. Accounts and roles stay.

Notices: the bell at the top shows notices for your own account. Each says which step is done and whose turn is next. Clicking a notice marks it read.

Sold badge: everyone sees Sold on a sold plot. The seller sees that they sold it. The buyer sees that they own it.

The assistant: it answers questions about plots, estimates, carbon, the ledger and how this site works. It cannot issue, change or retire a credit, and it cannot change any data.
`.trim();
