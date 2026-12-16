/* ==========================================================================
   Stormwater CCTV targeting | Step 3: score and grade every pipe (likelihood x consequence)
   Dialect : SQL Server 2016 or later, including Azure SQL (T-SQL)
   Tables  : match the CSV files in /demo-data (demo data only)
   Author  : Meet Sharma, December 2026 (version 1.2)
   ========================================================================== */

-- Priority = likelihood x consequence, each 0 to 1, scaled to 0-100.
DECLARE @mix  DECIMAL(3,2) = 0.50;  -- 0 = fill data gaps first, 1 = worst condition first
DECLARE @year INT = 2026;
DROP TABLE IF EXISTS #scored;

WITH a AS (
    SELECT f.*,
           -- age-based estimate from the register's useful life (1 new, 5 at end of life)
           CASE WHEN install_year IS NULL OR useful_life_yrs IS NULL OR useful_life_yrs = 0 THEN NULL
                ELSE 1 + 4 * CASE WHEN @year - install_year >= useful_life_yrs THEN 1.0
                                  WHEN @year - install_year <= 0 THEN 0.0
                                  ELSE (@year - install_year) * 1.0 / useful_life_yrs END
           END AS age_condition
    FROM #flagged f
), s AS (
    SELECT a.*,
           -- CCTV as recorded; otherwise blend the recorded rating with the age estimate
           COALESCE((CASE WHEN evidence = 'CCTV'     THEN best_condition
                          WHEN best_condition IS NULL THEN age_condition
                          WHEN age_condition  IS NULL THEN best_condition
                          ELSE (best_condition + age_condition) / 2.0 END - 1) / 4.0, 0.5)
                                                     AS condition_score,
           -- how old and partial is what we know?
           CASE evidence
                WHEN 'CCTV'     THEN 0.05 + 0.02 * (@year - evidence_year)
                WHEN 'Pit look' THEN 0.25 + (@year - evidence_year) / 35.0
                WHEN 'PipePak'  THEN 0.25 + (@year - evidence_year) / 35.0
                ELSE CASE WHEN install_year IS NULL THEN 1.0
                          ELSE 0.20 + (@year - install_year) / 50.0 END
           END
           + 0.25 * check_scale + 0.15 * sources_disagree
           + CASE WHEN match_status = 'Not in register' THEN 0.05 ELSE 0 END
           + CASE WHEN install_year_gis IS NULL THEN 0.05 ELSE 0 END AS uncertainty_raw,
           -- what is at stake if it fails?
           CASE WHEN diameter_mm <= 300  THEN 0.15
                WHEN diameter_mm <= 450  THEN 0.30
                WHEN diameter_mm <= 750  THEN 0.50
                WHEN diameter_mm <= 1050 THEN 0.70
                ELSE 0.90 END
           + CASE WHEN main_road   = 'Y' THEN 0.25 ELSE 0 END
           + CASE WHEN flood_route = 'Y' THEN 0.25 ELSE 0 END
           + CASE WHEN location = 'Private property' THEN 0.10 ELSE 0 END
           + 0.05 * CASE WHEN requests_5yr > 3 THEN 3 ELSE requests_5yr END AS consequence_raw
    FROM a
), g AS (
    SELECT s.*,
           @mix * condition_score
           + (1 - @mix) * CASE WHEN uncertainty_raw > 1 THEN 1 ELSE uncertainty_raw END AS likelihood,
           CASE WHEN consequence_raw > 1 THEN 1 ELSE consequence_raw END AS consequence
    FROM s
)
SELECT g.*,
       ROUND(100 * likelihood * consequence, 4) AS priority,
       CASE WHEN ROUND(likelihood, 6)  >= 0.8 THEN 5 WHEN ROUND(likelihood, 6)  >= 0.6 THEN 4
            WHEN ROUND(likelihood, 6)  >= 0.4 THEN 3 WHEN ROUND(likelihood, 6)  >= 0.2 THEN 2
            ELSE 1 END AS likelihood_grade,
       CASE WHEN ROUND(consequence, 6) >= 0.8 THEN 5 WHEN ROUND(consequence, 6) >= 0.6 THEN 4
            WHEN ROUND(consequence, 6) >= 0.4 THEN 3 WHEN ROUND(consequence, 6) >= 0.2 THEN 2
            ELSE 1 END AS consequence_grade
INTO   #scored
FROM   g;
