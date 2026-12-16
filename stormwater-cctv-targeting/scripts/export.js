/* Regenerate the demo CSV files from the engine (demo data only). Usage: node scripts/export.js */
const fs = require('fs');
const path = require('path');
const E = require(path.join(__dirname, '..', 'src', 'engine.js'));
const src = E.generate();
const out = path.join(__dirname, '..', 'demo-data');
fs.mkdirSync(out, { recursive: true });
const csv = (rows, cols) => [cols.join(',')].concat(rows.map(r => cols.map(c => {
  const v = r[c] == null ? '' : String(r[c]);
  return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
}).join(','))).join('\n') + '\n';
const spec = {
  gis_pipes: ['asset_id', 'catchment', 'subcatchment', 'asset_type', 'material', 'diameter_mm', 'length_m', 'location', 'install_year', 'main_road', 'flood_route', 'requests_5yr'],
  resurvey_sheet: ['asset_id', 'survey_date', 'survey_method', 'condition_0to5'],
  pipepak: ['asset_id', 'inspection_year', 'condition_0to10'],
  t1_register: ['asset_id', 'install_year', 'useful_life_yrs', 'condition_1to5', 'gross_replacement_cost', 'last_revaluation'],
  cctv_results: ['asset_id', 'inspection_date', 'condition_1to5', 'main_defect']
};
const key = { gis_pipes: 'gis', resurvey_sheet: 'sheet', pipepak: 'pipepak', t1_register: 't1', cctv_results: 'cctv' };
for (const [name, cols] of Object.entries(spec)) {
  fs.writeFileSync(path.join(out, `${name}.csv`), csv(src[key[name]], cols));
  console.log(name, src[key[name]].length, 'rows');
}
fs.writeFileSync(path.join(out, "README.txt"), `Stormwater CCTV targeting prototype: demo data
Prepared by Meet Sharma, December 2026

DEMO DATA ONLY. Every record in these files is made up. No Council data was used.
The demo network is sized like the one described in Hornsby Shire Council's
Road & Stormwater Infrastructure AMP 2025-2035 (over 300 km of pipes and box culverts)
and shaped to resemble the condition profile in its Figure 4.2.1.

Files (join on asset_id)
- gis_pipes.csv        GIS technical register: one row per pipe (6,000 pipes, about 309 km).
                       install_year is blank where unknown. requests_5yr = customer requests near the pipe.
- resurvey_sheet.csv   Resurvey spreadsheet, 2005 to 2015, road reserve only, pit inspection by periscope.
                       condition_0to5: 5 = excellent, 0 or 1 = very poor (runs the opposite way to the financial scale).
- pipepak.csv          Historic PipePak records, 1995 to 1999. condition_0to10: 8 to 10 = excellent, 0 or 1 = very poor.
- t1_register.csv      TechnologyOne financial register extract, last revalued 2022.
                       condition_1to5: 1 = excellent, 5 = very poor. Includes some deliberate issues:
                       pipes missing, register rows with no GIS match, duplicate rows, install years that disagree.
- cctv_results.csv     CCTV pilot results, 2024 to 2025. condition_1to5: 1 = excellent, 5 = very poor.

Scale conversion (AMP Table 4.1)
Condition   Financial  Spreadsheet  PipePak
Excellent   1          5            8, 9, 10
Good        2          4            5, 6, 7
Fair        3          3            3, 4
Poor        4          2            2
Very poor   5          0 or 1       0 or 1
`);
