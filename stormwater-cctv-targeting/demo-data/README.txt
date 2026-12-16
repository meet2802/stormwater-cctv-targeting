Stormwater CCTV targeting prototype: demo data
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
