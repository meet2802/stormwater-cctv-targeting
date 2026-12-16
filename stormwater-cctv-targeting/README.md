# Stormwater CCTV targeting

**Where the camera goes first.** An interactive prototype that matches stormwater asset records from four sources, puts three condition rating scales on one, flags data quality issues, places every pipe on a 5 × 5 risk matrix and ranks where CCTV inspections should go first within a yearly budget.

**Live page:** https://meet2802.github.io/stormwater-cctv-targeting/

![Every pipe ranked by inspection priority, with this year's filming budget marked](docs/screenshot-hero.png)

> An independent prototype built around Hornsby Shire Council's public Road & Stormwater Infrastructure Asset Management Plan 2025-2035 (the AMP). It is not a Council product and uses no Council records. Every pipe in it is made-up demo data.

## The problem

The AMP puts about 71% of stormwater pipes and culverts at condition 2 (good), yet grades that data C, uncertain. Pipe ratings come from a periscope at the pit, which only sees the first section of each pipe. No sub-catchment has been resurveyed since 2015, and the records sit in four places (the resurvey spreadsheet, PipePak, GIS and TechnologyOne) that are reconciled in line with revaluation. A rolling CCTV inspection program is a high-priority improvement in the AMP, and budgets are tight, so the practical question is where the camera should go first.

## What the prototype does

| Step | What happens |
|---|---|
| 1. Match | Joins GIS, the resurvey spreadsheet, PipePak and the TechnologyOne register on asset ID. Flags pipes missing from the register, register rows with no pipe in GIS, and duplicate rows. |
| 2. One scale | Converts every rating to the register's 1 to 5 scale (AMP Table 4.1), including the spreadsheet scale that runs the other way. Checks validity, consistency and completeness, and shows the indicative effect on the carrying amount. |
| 3. Rank | Priority = likelihood × consequence. Likelihood blends recorded condition, an age-based estimate from the register's useful life, and how old and partial the evidence is. Consequence uses pipe size, main roads, flood evacuation routes, private property and customer requests. Every pipe is also placed on a 5 × 5 risk matrix. |
| 4. Film | Takes pipes from the top of the list until the year's filming budget runs out, compares that with going catchment by catchment over a four-year Delivery Program, and sets out example re-inspection intervals for after filming. |

The default budget is 6 km a year, about 2% of the demo network, which matches the inspection rate one council described at the 2024 IPWEA asset management congress. At that rate, the ranked list films 19% of the network's risk within four years, against 8% going catchment by catchment, and reaches every pipe in the top fifth of the list in 11 years instead of 52.

![Recorded condition by how each pipe was last seen, and a pilot check of old ratings against CCTV](docs/screenshot-condition.png)

![The same pipes on a 5 × 5 risk matrix, with this year's list marked](docs/screenshot-matrix.png)

![Share of total risk filmed over ten years, ranked list against catchment by catchment](docs/screenshot-film.png)

![Indicative effect on the financial register](docs/screenshot-register.png)

## Where the method comes from

- **Two-tier, risk-based inspection.** Lundberg et al. (2026) rank pipes for CCTV first, weight pipe age most heavily, combine likelihood and consequence on a 5 × 5 matrix, then use the CCTV grades to set re-inspection intervals. This prototype follows the same shape.
- **Risk language councils already use.** NSW council risk frameworks follow the Office of Local Government guidelines, which are modelled on AS/NZS ISO 31000:2018. The matrix bands here are illustrative and would be replaced by Council's own.
- **Data and finance alignment.** The register checks follow the intent of ISO/TS 55010:2024 (aligning financial and non-financial asset functions) and AS ISO 55013:2024 (managing data assets).
- **CCTV coding.** The roll-out assumes new CCTV is coded to WSA 05-2020, version 4.1.

## Design

- Chart colours follow the UK Government Analysis Function's accessible palette: dark blue tints for evidence, orange to highlight this year's list, and a dark pink scale for risk class.
- Chart conventions follow the NSW Design System guidance on charts and graphs: titles state the measure and unit, direct labels, source notes under each chart, table views and keyboard support.
- Checked against WCAG 2.2 AA with axe-core 4.14 in light and dark mode, on desktop and phone, with no issues found.

## Repository layout

```
index.html               The page. Self-contained; GitHub Pages serves this file.
src/engine.js            Demo data generator plus the matching, scale, ranking and matrix logic.
src/index.src.html       Page template. scripts/build.py inlines the engine into index.html.
sql/                     The same logic in T-SQL, one file per step.
demo-data/               The five demo CSV files and a readme describing each field.
scripts/export.js        Regenerates the CSV files from the engine.
scripts/verify_sql.py    Runs the SQL on the CSV files (through SQLite) and checks it matches the page.
docs/                    Screenshots for this readme.
```

## Run it

- Open `index.html` in a browser, or serve the folder with `python3 -m http.server` and visit http://localhost:8000.
- After editing `src/`, rebuild the page with `python3 scripts/build.py`.
- Regenerate the demo data with `node scripts/export.js` (Node.js 18 or later).
- Check the SQL against the page with `pip install -r requirements.txt`, then `python3 scripts/verify_sql.py`. It compares every count, all 25 risk matrix cells and this year's 117-pipe list.

## Method and assumptions

- All weights are placeholders to agree with the asset planning and finance teams. The full list is in the page's "Method and assumptions" box and in `sql/03_score.sql`.
- Without a CCTV result, condition is the average of the recorded rating and an age-based estimate: 1 + 4 × age ÷ useful life, capped at 5.
- The yearly projection keeps the ranking fixed. In practice the list would re-rank after each year's results.
- Suggested confidence grades map each evidence source to the AMP's A to E scale: CCTV B or better, pit look C, PipePak D, never inspected E.
- The register impact is indicative only: gross replacement cost × the change in Table 4.1's approximate life remaining.
- The SQL is written for SQL Server 2016 or later, including Azure SQL.

## References

- Government Analysis Function. (2021, November 23). *Data visualisation: Colours*. https://analysisfunction.civilservice.gov.uk/policy-store/data-visualisation-colours-in-charts/
- Hornsby Shire Council. (2025). *Road & stormwater infrastructure asset management plan 2025-2035*.
- International Organization for Standardization. (2024). *Asset management: Guidance on the alignment of financial and non-financial functions in asset management* (ISO/TS 55010:2024).
- Lee, M., & McQueen, R. (2024, November 28). *Innovative asset management: How AI is changing the game for City of Campbelltown's pipe networks* [Conference presentation]. IPWEA International Asset Management Congress 2024. https://ipwea-amc-2024.p.asnevents.com.au/days/2024-11-28/abstract/108355
- Lundberg, R., Bergion, V., Moberg, F., Malm, A., & Lindhe, A. (2026). Risk-based prioritisation of inspections and rehabilitation of wastewater pipes. *Innovative Infrastructure Solutions, 11*(8), Article 421. https://doi.org/10.1007/s41062-026-02801-z
- NSW Government. (n.d.). *Charts and graphs*. NSW Design System. https://designsystem.nsw.gov.au/docs/content/methods/charts-and-graphs.html
- Office of Local Government. (2023). *Guidelines for risk management and internal audit for local government in NSW*. NSW Government.
- Standards Australia. (2024). *Asset management: Guidance on the management of data assets* (AS ISO 55013:2024).
- Water Services Association of Australia. (2020). *Conduit inspection reporting code of Australia* (WSA 05-2020, Version 4.1).

## Author

Meet Sharma, December 2026 (version 1.2). Released under the MIT License (see `LICENSE`).
