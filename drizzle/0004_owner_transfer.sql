-- Only one pending handoff. Both secrets are stored as digests.
CREATE TABLE crm_owner_transfer (
  id TEXT PRIMARY KEY NOT NULL CHECK (id = 'owner') REFERENCES crm_accounts(id) ON DELETE CASCADE,
  invitation TEXT NOT NULL UNIQUE,
  expires INTEGER NOT NULL,
  email TEXT,
  proof TEXT,
  valid_until INTEGER,
  sent_at INTEGER NOT NULL DEFAULT 0,
  sends INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
-- Consume the link and revoke the previous credentials in the same transaction.
CREATE TRIGGER crm_owner_changed AFTER UPDATE OF username, password ON crm_accounts
WHEN NEW.id = 'owner'
BEGIN
  DELETE FROM crm_owner_transfer WHERE id = NEW.id;
  DELETE FROM crm_sessions WHERE account = NEW.id;
END;
