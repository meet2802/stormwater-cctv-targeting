/* ==========================================================================
   Stormwater CCTV targeting | Step 4: this year's CCTV list within the filming budget
   Dialect : SQL Server 2016 or later, including Azure SQL (T-SQL)
   Tables  : match the CSV files in /demo-data (demo data only)
   Author  : Meet Sharma, December 2026 (version 1.2)
   ========================================================================== */

-- Highest priority first, until the year's filming budget is used.
DECLARE @km_per_year DECIMAL(6,1) = 6.0;   -- about 2% of the demo network

WITH ranked AS (
    SELECT asset_id, subcatchment, diameter_mm, length_m,
           evidence, evidence_year, best_condition,
           likelihood_grade, consequence_grade, priority,
           SUM(length_m) OVER (ORDER BY priority DESC, asset_id
                               ROWS UNBOUNDED PRECEDING) AS running_m
    FROM #scored
)
SELECT *
FROM   ranked
WHERE  running_m <= @km_per_year * 1000
ORDER  BY priority DESC, asset_id;
