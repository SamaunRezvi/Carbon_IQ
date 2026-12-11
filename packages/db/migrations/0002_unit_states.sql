-- Credit units now pass through validation, field verification and, for international
-- transfer, national authorization. New enum values must be committed before they are used,
-- so they are added on their own.

ALTER TYPE unit_state ADD VALUE IF NOT EXISTS 'validated' AFTER 'proposed';
ALTER TYPE unit_state ADD VALUE IF NOT EXISTS 'verified' AFTER 'validated';
ALTER TYPE unit_state ADD VALUE IF NOT EXISTS 'authorized' AFTER 'issued';
