UPDATE settings
SET value = json_set(value, '$.homeSlots', 9),
    updated_at = unixepoch() * 1000
WHERE key = 'site_settings'
  AND CASE WHEN json_valid(value) THEN json_extract(value, '$.homeSlots') = 6 ELSE 0 END;
