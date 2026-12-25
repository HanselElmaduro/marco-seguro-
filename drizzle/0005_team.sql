ALTER TABLE crm_accounts ADD COLUMN disabled INTEGER NOT NULL DEFAULT 0 CHECK (disabled IN (0,1) AND (id <> 'owner' OR disabled = 0));
--> statement-breakpoint
CREATE TABLE crm_team_invites (
  email TEXT PRIMARY KEY NOT NULL,
  proof TEXT UNIQUE NOT NULL,
  sent_at INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TRIGGER crm_employee_accepted AFTER INSERT ON crm_accounts
WHEN NEW.role = 'Ventas'
BEGIN
  DELETE FROM crm_team_invites WHERE email=NEW.username;
END;
--> statement-breakpoint
CREATE TRIGGER crm_employee_suspended AFTER UPDATE OF disabled ON crm_accounts
WHEN NEW.disabled = 1
BEGIN
  DELETE FROM crm_sessions WHERE account=NEW.id;
END;
--> statement-breakpoint
CREATE TRIGGER crm_new_owner AFTER UPDATE OF username ON crm_accounts
WHEN NEW.id='owner' AND NEW.username<>OLD.username
BEGIN
  DELETE FROM crm_team_invites;
END;
