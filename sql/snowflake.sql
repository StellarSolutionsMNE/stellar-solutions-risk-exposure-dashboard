-- Snowsight worksheet. Assumes the same tables and rows as the local demo.
-- Example parameters are literals so the statement can be read on its own.
SELECT a.account_id, a.account_name, s.observed_on AS snapshot_date,
       s.risk_score, s.exposure_eur
FROM risk_demo.exposure_snapshots AS s
JOIN risk_demo.accounts AS a ON a.account_id = s.account_id
WHERE s.observed_on <= DATE '2026-12-06'
QUALIFY ROW_NUMBER() OVER (
    PARTITION BY s.account_id
    ORDER BY s.observed_on DESC, s.snapshot_id DESC
) = 1 AND s.risk_score >= 70
ORDER BY s.risk_score DESC, a.account_id;
