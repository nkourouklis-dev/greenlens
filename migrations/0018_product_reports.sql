-- Fixed reasons only: no user text, identity or photos. Coalesce repeats
-- until the current incident has been resolved by an editor.
CREATE TABLE product_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  barcode TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('allergen','label','photo','category','score')),
  version TEXT,
  score INTEGER CHECK (score BETWEEN 0 AND 100),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX open_report ON product_reports(barcode, reason, IFNULL(version, ''));
