-- Whether an editor looked at the photo and found it fit to show everyone.
-- Separate from uploaded_by, so approving a photo from a scan does not
-- rewrite where it came from.
ALTER TABLE product_photos ADD COLUMN approved INTEGER NOT NULL DEFAULT 0;
UPDATE product_photos SET approved = 1 WHERE uploaded_by = 'admin_capture';
