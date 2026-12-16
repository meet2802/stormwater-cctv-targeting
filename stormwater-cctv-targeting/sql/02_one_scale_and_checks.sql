/* ==========================================================================
   Stormwater CCTV targeting | Step 2: put every rating on one scale and run the checks
   Dialect : SQL Server 2016 or later, including Azure SQL (T-SQL)
   Tables  : match the CSV files in /demo-data (demo data only)
   Author  : Meet Sharma, December 2026 (version 1.2)
   ========================================================================== */

-- Every rating on the register scale (1 = excellent, 5 = very poor).
-- AMP Table 4.1. The spreadsheet runs the other way: 5 = excellent.
DROP TABLE IF EXISTS #std;

SELECT m.*,
       CASE WHEN sheet_condition IS NULL THEN NULL
            WHEN sheet_condition = 5 THEN 1
            WHEN sheet_condition = 4 THEN 2
            WHEN sheet_condition = 3 THEN 3
            WHEN sheet_condition = 2 THEN 4
            ELSE 5 END AS sheet_std,
       CASE WHEN pipepak_condition IS NULL THEN NULL
            WHEN pipepak_condition >= 8 THEN 1
            WHEN pipepak_condition >= 5 THEN 2
            WHEN pipepak_condition >= 3 THEN 3
            WHEN pipepak_condition = 2  THEN 4
            ELSE 5 END AS pipepak_std
INTO   #std
FROM   #matched m;

DROP TABLE IF EXISTS #flagged;

WITH f AS (
    SELECT s.*,
           -- poor on the spreadsheet but good in PipePak: probably the wrong scale
           CASE WHEN cctv_condition IS NULL AND sheet_std >= 4 AND pipepak_std <= 2
                THEN 1 ELSE 0 END AS check_scale
    FROM #std s
)
SELECT f.*,
       COALESCE(cctv_condition, sheet_std, pipepak_std, register_condition) AS best_condition,
       CASE WHEN cctv_condition IS NOT NULL THEN 'CCTV'
            WHEN sheet_std      IS NOT NULL THEN 'Pit look'
            WHEN pipepak_std    IS NOT NULL THEN 'PipePak'
            ELSE 'Never inspected' END                     AS evidence,
       COALESCE(cctv_year, sheet_year, pipepak_year)       AS evidence_year,
       CASE WHEN check_scale = 0 AND ABS(sheet_std - pipepak_std) >= 2
            THEN 1 ELSE 0 END                              AS sources_disagree,
       CASE WHEN register_condition <> COALESCE(cctv_condition, sheet_std, pipepak_std)
            THEN 1 ELSE 0 END                              AS register_out_of_step
INTO   #flagged
FROM   f;
