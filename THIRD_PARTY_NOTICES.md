# Third-party notices

The platform code in this repository is released under the MIT licence (see `LICENSE`). It
builds on the open-source packages and open datasets below, which keep their own licences.
This file is not legal advice.

## Code dependencies (web application)

Versions are those installed at the time of writing. The full tree, with exact versions, is in
`package-lock.json`, and every package's licence text ships inside its own folder in
`node_modules`.

| Package                                                           | Licence      |
| ----------------------------------------------------------------- | ------------ |
| next                                                              | MIT          |
| react, react-dom                                                  | MIT          |
| three                                                             | MIT          |
| echarts                                                           | Apache-2.0   |
| maplibre-gl                                                       | BSD-3-Clause |
| pg                                                                | MIT          |
| tailwindcss, @tailwindcss/postcss, tailwind-merge, tw-animate-css | MIT          |
| radix-ui, shadcn, clsx                                            | MIT          |
| class-variance-authority                                          | Apache-2.0   |
| lucide-react                                                      | ISC          |
| @electric-sql/pglite (local test database)                        | Apache-2.0   |

Apache-2.0 packages are used unmodified. Their licence text and any NOTICE file stay with the
package in `node_modules` and in the built output where the package requires it.

## Data

These datasets are not covered by the MIT licence of the code. They are used under their own
terms, with attribution. The list, with links and licences, is kept in
`docs/05-science-and-data.md`.

| Dataset                                                                                                           | Licence                    |
| ----------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Vegetation and soil data: mangrove plantations in Bangladesh (Figshare, DOI 10.6084/m9.figshare.22226563)         | CC BY 4.0                  |
| Soil nutrient status at three depths across 57 grid points, Kushtia, Bangladesh, 2024 (Mendeley Data, frkzb57y7p) | CC BY 4.0                  |
| Open satellite and terrain layers                                                                                 | Open, attribution required |

The biomass and soil carbon equations shown in the application are taken from the published
papers named next to each result. The papers themselves are not redistributed here.

## Fonts and imagery

The interface uses Times New Roman and Noto Serif Bengali. Noto Serif Bengali is licensed
under the SIL Open Font License 1.1. Map tiles and any imagery carry their own attribution
where they are shown.
