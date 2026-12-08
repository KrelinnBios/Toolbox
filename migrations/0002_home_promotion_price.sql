DELETE FROM payment_events
WHERE application_id IN (SELECT id FROM applications WHERE placement = 'category');

DELETE FROM audit_logs
WHERE EXISTS (
  SELECT 1 FROM applications AS old
  WHERE old.placement = 'category'
    AND (
      instr(audit_logs.detail, old.order_no) > 0
      OR (
        audit_logs.target = old.name
        AND NOT EXISTS (
          SELECT 1 FROM applications AS kept WHERE kept.placement <> 'category' AND kept.name = old.name
        )
      )
    )
);

DELETE FROM applications WHERE placement = 'category';

UPDATE settings
SET value = json_set(json_remove(value, '$.categoryMonthly'), '$.homeMonthly', 4.99),
    updated_at = unixepoch() * 1000
WHERE key = 'site_settings'
  AND CASE WHEN json_valid(value) THEN json_type(value) = 'object' ELSE 0 END;
