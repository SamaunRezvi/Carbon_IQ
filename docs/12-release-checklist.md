# 12. Release checklist

Status: in use from 2026-12-14. Phase 6 of `07-roadmap-risks-resources.md`. The git rules themselves are in `08-git-and-release.md`; this file is the list to work through before and after a release.

## Before a release

Run from a clean checkout of `main`, at the repository root unless a step says otherwise.

1. `npm ci`
2. `npm run check:style` (no long dashes, emoji, placeholder text or tool names)
3. `npm run format:check`
4. `npm run lint`
5. `npm run typecheck`
6. `npm test`
7. In `apps/web`: `DATABASE_URL="" npm run build`. The build must not need the production database.
8. Accessibility: in `apps/web`, `DATABASE_URL="" npx next start -p 3055`, then at the root `npm run check:a11y`. It must end with "No accessibility violations found." Stop the server afterwards.
9. `npm audit --omit=dev` shows no known vulnerability in runtime packages.
10. The modelling service checks run in CI (`ruff format --check`, `ruff check`, `pytest`); the CI run for the release commit must be green.
11. Scan the staged diff and the history as in `08-git-and-release.md`: one identity, no long dashes, nothing under a data or research folder tracked.

## Hosting settings

Names only; values live in the hosting provider's secret store and never in the repository.

| Variable                                   | Production                                                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                             | Set to the production database.                                                                                                |
| `CRON_SECRET`                              | Must be set by the owner before scheduled jobs are relied on.                                                                  |
| `ENABLE_TEST_ROLES`                        | Must not be `true`. The code also refuses test roles on a production deployment, whatever the value.                           |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | The Google OAuth client for sign-in, set by the owner. Without them nobody can sign in and every workspace stays read only.    |
| `ADMIN_EMAILS`                             | The owner's Google address, so the first administrator exists. Further administrators are made in the administrator workspace. |
| `AUTH_ORIGIN`                              | Optional. Set it only if the site is reached under more than one address.                                                      |
| `VERCEL_*`                                 | Set by the host.                                                                                                               |

Tests that need a database run against a local copy (`LOCAL_DB_PORT`), never against production.

## After the deployment

1. The deployment status of the release commit is "success" (`gh api repos/<owner>/<repo>/commits/<sha>/statuses`).
2. Open each page on the live site and check it loads: home, plot twin, build a plot, map, analytics, estimates, emissions, simulator, ledger, assistant, sign in, and the dashboards.
3. Plot twin: the 3D scene loads, Locate in the records table moves to a stem, and the biomass section shows the comparison with the national forest inventory.
4. Ask the assistant "Is the ledger intact? Verify it." The answer must report the chain as verified.
5. Map: tiles and credits show; the credit links are underlined.
6. On a phone: the twin, the map and one dashboard.

## Rolling back

Revert the commit (`git revert <hash>`), run the checks, push. The host deploys the reverted state. Pushed history is never rewritten.

## Versions

Releases are tagged on `main` with semantic versions (`v0.1.0` and so on) and listed in a changelog. No tag has been made yet; the first tag is the owner's decision.

## Accessibility pass, 2026-12-14

Automated check with axe-core 4.14 (WCAG 2.0, 2.1 and 2.2, levels A and AA) on 14 pages at 1400 px and 390 px. Found and fixed:

- Link and button names that did not contain their visible text: the logo, the story language buttons and the role switcher (WCAG 2.5.3).
- Low contrast: the destructive badge in the ledger (3.96 to above 4.5), the loading text over the grey 3D placeholder on the emissions page (2.29 to above 4.5) (WCAG 1.4.3).
- Map credit links not set apart from the text around them (WCAG 1.4.1).
- No way to skip the header: a "Skip to content" link now appears on the first Tab (WCAG 2.4.1).

Checked and not a fault: the Locate buttons on the twin are disabled while the 3D scene loads, and an inactive control is exempt from the contrast rule; once the scene is ready they pass.

Not covered by the automated check, still to do by hand:

- A screen reader pass (NVDA on Windows, VoiceOver on iPhone) through the twin, the estimates page and one dashboard.
- Keyboard-only use of the 3D views. The records table and the survey round give a keyboard route to every stem; the free camera moves with the arrow keys.
- The site has no dark theme, so dark mode was not checked.

## Open at this release

Items that need the owner, with the reason, are listed in `05-science-and-data.md` (verification list) and `10-credit-pathway.md` (what is not possible yet). At 2026-12-14 these include the plot data of the national forest inventory (account approval pending), the full texts of the three biomass papers (coefficients are confirmed from abstracts and second sources), sign-in credentials, a real phone and GPU test of the 3D views, and a second reviewer for the assistant evaluation.
