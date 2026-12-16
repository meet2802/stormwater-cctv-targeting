/* ==========================================================================
   Stormwater CCTV targeting | Step 1: match the four sources on asset ID
   Dialect : SQL Server 2016 or later, including Azure SQL (T-SQL)
   Tables  : match the CSV files in /demo-data (demo data only)
   Author  : Meet Sharma, December 2026 (version 1.2)
   ========================================================================== */

-- One row per pipe, with the latest record from each source.
DROP TABLE IF EXISTS #matched;

WITH reg AS (   -- register, duplicate rows kept once
    SELECT *, ROW_NUMBER() OVER (PARTITION BY asset_id ORDER BY asset_id) AS rn
    FROM t1_register
), sh AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY asset_id ORDER BY survey_date DESC) AS rn
    FROM resurvey_sheet
), pp AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY asset_id ORDER BY inspection_year DESC) AS rn
    FROM pipepak
), cc AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY asset_id ORDER BY inspection_date DESC) AS rn
    FROM cctv_results
)
SELECT  g.asset_id, g.subcatchment, g.diameter_mm, g.length_m, g.location,
        g.main_road, g.flood_route, g.requests_5yr,
        g.install_year                              AS install_year_gis,
        COALESCE(g.install_year, r.install_year)    AS install_year,
        r.useful_life_yrs,
        r.condition_1to5                            AS register_condition,
        r.gross_replacement_cost,
        s.condition_0to5                            AS sheet_condition,
        YEAR(s.survey_date)                         AS sheet_year,
        p.condition_0to10                           AS pipepak_condition,
        p.inspection_year                           AS pipepak_year,
        c.condition_1to5                            AS cctv_condition,
        YEAR(c.inspection_date)                     AS cctv_year,
        CASE WHEN r.asset_id IS NULL THEN 'Not in register'
             ELSE 'Matched' END                     AS match_status
INTO    #matched
FROM    gis_pipes g
LEFT JOIN reg r ON r.asset_id = g.asset_id AND r.rn = 1
LEFT JOIN sh  s ON s.asset_id = g.asset_id AND s.rn = 1
LEFT JOIN pp  p ON p.asset_id = g.asset_id AND p.rn = 1
LEFT JOIN cc  c ON c.asset_id = g.asset_id AND c.rn = 1;

-- Register rows with no pipe in GIS
SELECT r.asset_id
FROM   t1_register r
LEFT JOIN gis_pipes g ON g.asset_id = r.asset_id
WHERE  g.asset_id IS NULL;

-- Duplicate register rows
SELECT asset_id, COUNT(*) AS copies
FROM   t1_register
GROUP  BY asset_id
HAVING COUNT(*) > 1;
