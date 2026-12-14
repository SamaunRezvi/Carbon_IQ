-- A link must stay on this site: one slash, then a path. "//host" would leave it.
ALTER TABLE notification DROP CONSTRAINT notification_link_check;
ALTER TABLE notification ADD CONSTRAINT notification_link_check
  CHECK (link ~ '^/([A-Za-z0-9_.-][A-Za-z0-9/_.-]*)?$' AND length(link) <= 200);
