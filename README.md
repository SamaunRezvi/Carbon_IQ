![C6-BD animated banner: survey, audit, issue, sale and retirement linked in a hash chain](docs/readme-hero.svg)

<div align="center">

# C6·BD (Carbon_IQ)

[![Live site](https://img.shields.io/badge/Live_site-14604A?style=for-the-badge&logoColor=white)](https://carbon-iq-fawn.vercel.app)
[![Full system demonstration](https://img.shields.io/badge/Full_system_demonstration-YouTube-C4302B?style=for-the-badge&logo=youtube&logoColor=white)](https://youtu.be/z9uvdEEFaOA)
[![YouTube video](https://img.shields.io/badge/Demo_video-YouTube-C4302B?style=for-the-badge&logo=youtube&logoColor=white)](https://www.youtube.com/watch?v=_L7ugKWw088)
[![Facebook video](https://img.shields.io/badge/Demo_video-Facebook-1877F2?style=for-the-badge&logo=facebook&logoColor=white)](https://www.facebook.com/share/v/1K1rQoLBnA/)
[![Run it](https://img.shields.io/badge/Run_it-0F172A?style=for-the-badge)](#run-it)
[![Documents](https://img.shields.io/badge/Documents-0F172A?style=for-the-badge)](#documents)
[![Selling loop](https://img.shields.io/badge/Selling_loop-A88A4A?style=for-the-badge&logoColor=0F172A)](#from-survey-to-sale)
[![Licence](https://img.shields.io/badge/Licence-MIT-0F172A?style=for-the-badge)](#licence)

## Credits that stand on the lower bound

**REAL FIELD SURVEYS** · **ESTIMATE WITH A LOWER BOUND** · **3D PLOT TWIN** · **HASH-CHAINED LEDGER** · **BANGLA AND ENGLISH**

[![Next.js, React, TypeScript, PostgreSQL, Three.js, Vercel](https://skillicons.dev/icons?i=nextjs,react,ts,postgres,threejs,vercel&theme=dark)](https://skillicons.dev)

</div>

An auditor-first platform for evidence-backed, conservative carbon credits in Bangladesh. Every credit can be traced from the displayed figure to its raw records, method, uncertainty interval and ledger entry.

Status: working platform. Survey data, estimates with bounds, the plot twin, the map, the attack simulator, the emission simulator (cited factors, Tier 1, 95% intervals), the assistant, the credit workflow with its ledgers, station readings, the role workspaces and the analytics page (ledger, consent, benefit shares and stations read from the database) run on the live site. Issuing carbon units waits for a cited carbon method (see the credit pathway). The emission simulator draws the brick kiln, the rice paddy and the factory boiler in 3D. The published soil samples (bulk density and loss on ignition per layer) are in the database, and each surveyed plot's twin shows its soil layers, the core in 3D and a soil organic carbon estimate from the source paper's equation, and colours its trees by biomass carbon worked out with the paper's allometric equations. A stand age slider shows biomass and soil carbon on the paper's regional age curves, with the survey as the only measured point. An evidence view turns the decoration off, draws only the measured stems and traces each one to its row in the published files, with the view and the records downloadable. Sign-in comes last.

## Full system demonstration

A 16 minute 37 second walk through the whole platform, in 24 chapters with English subtitles: the six role workspaces, the 3D plot twin, emission and carbon calculations, the credit lifecycle, trading, the assistant, the architecture and the current limits. It was recorded on a local copy with demo accounts and sample sales. Units are prototype credits, not approved carbon credits.

- YouTube: https://youtu.be/z9uvdEEFaOA

## Demo video

A 2 minute 50 second overview of the platform: the problem, the lower-bound method, the 3D plot twin, the path from survey to sale, the ledger and the assistant. Screens show demonstration data, and units are prototype credits, not approved carbon credits.

- YouTube: https://www.youtube.com/watch?v=_L7ugKWw088
- Facebook: https://www.facebook.com/share/v/1K1rQoLBnA/

## From survey to sale

```mermaid
sequenceDiagram
    participant Landowner
    participant Auditor
    participant Registry
    participant Buyer
    participant Ledger

    Landowner->>Ledger: Send a surveyed plot and the price asked
    Auditor->>Ledger: Measure in the field and approve the unit
    Registry->>Ledger: Issue the unit with every party's consent
    Buyer->>Landowner: Take the price or offer one
    Landowner-->>Buyer: Accept, counter or refuse
    Buyer->>Landowner: Pay outside the platform
    Landowner->>Ledger: Confirm the money, the unit is retired and the plot is Sold
```

## Run it

Needs Node 22 or later.

```sh
npm install
npm run local-db -w @carbon-iq/db        # local PostgreSQL in .local-db, leave it running
```

In a second terminal, with `DATABASE_URL=postgresql://postgres@127.0.0.1:5433/postgres`:

```sh
npm run build -w @carbon-iq/core && npm run build -w @carbon-iq/db
npm run migrate -w @carbon-iq/db
npm run seed -w @carbon-iq/db
ENABLE_TEST_ROLES=true npm run dev -w @carbon-iq/web
```

Checks: `npm run check:style`, `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. Tests use an in-memory PostgreSQL and never touch a real database.

Environment variables (names only; values live in Vercel or a local `.env.local` that is never committed):

- `DATABASE_URL`: PostgreSQL connection.
- `ENABLE_TEST_ROLES`: "true" to switch on test identities. Ignored on production.
- `CRON_SECRET`: protects the scheduled feed job.
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`: the Google OAuth client used for sign-in. Without them the sign-in page says sign-in is not switched on.
- `ADMIN_EMAILS`: comma-separated Google addresses that become administrators when they sign in.
- `RESEND_API_KEY` and `MAIL_FROM`: optional. With both set, the site emails the link that confirms an address and the link that chooses a new password. Without them nothing is sent, the pages say so, and an administrator hands out a temporary password instead.
- `LLM_API_KEY` and `LLM_MODEL`: optional. With both set, the assistant uses a language model to write its replies from the read-only lookups and the site guide. Without it the assistant keeps answering with the rule engine alone. Set it only in the Vercel environment settings or in `apps/web/.env.local`, never in the repository. `LLM_MODEL` is the model name from the provider, `LLM_FALLBACK_MODEL` (optional) is tried when the first model is busy or fails. Each of the three may hold several values separated by commas: with several keys, a key that reaches its limit (status 429) rests for a minute and the next free key answers, a refused key rests for an hour, and every call starts from a different key so the load spreads. At most six key and model pairs are tried for one reply. and `ASSISTANT_DAILY_LIMIT` (default 30) is the number of model replies one person may have per day.
- `LLM_EMBED_MODEL`: optional, an embedding model name from the same provider as `LLM_API_KEY`. With it set, the assistant also finds the written passages nearest in meaning to a question, in any language the model reads, and gives them to the answer model with the keyword matches. The passage vectors are worked out once per server instance and kept in memory. Without it only keyword search is used, which reads English words only. The similarity floor in `apps/web/src/lib/semantic.ts` has not been tuned on live vectors.
- `AUTH_ORIGIN`: optional, the site address to build the Google return address from when the site is reached under more than one address.

## Documents

1. [Product brief](docs/01-product-brief.md)
2. [Requirements](docs/02-requirements.md)
3. [Architecture](docs/03-architecture.md)
4. [Decision records](docs/04-decisions.md)
5. [Science and data plan](docs/05-science-and-data.md)
6. [Simulators, auditor assistant and evaluation](docs/06-simulation-and-agent.md)
7. [Roadmap, risks and resources](docs/07-roadmap-risks-resources.md)
8. [Git and release process](docs/08-git-and-release.md)
9. [Plot twin modes](docs/09-plot-twin-modes.md)
10. [Credit pathway](docs/10-credit-pathway.md)
11. [Station readings and devices](docs/11-readings-and-devices.md)

## Data sources

Published Bangladesh datasets and open satellite data are used with attribution. See the science and data plan for the list and licences.

## Licence

The code is released under the MIT licence, see [LICENSE](LICENSE). Open-source dependencies and the open datasets keep their own licences, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The datasets are not covered by the MIT licence.
