CREATE TABLE `crm_clients` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`address` text NOT NULL,
	`email` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `crm_documents` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`token` text NOT NULL,
	`kind` text NOT NULL,
	`client_id` text NOT NULL,
	`customer` text NOT NULL,
	`items` text NOT NULL,
	`discount` integer NOT NULL,
	`total` integer NOT NULL,
	`notes` text NOT NULL,
	`created` text NOT NULL,
	`due` text NOT NULL,
	`source` integer,
	`request_id` text,
	`canceled` integer DEFAULT false NOT NULL,
	`job` text DEFAULT 'Sin programar' NOT NULL,
	`scheduled` text DEFAULT '' NOT NULL,
	`location` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`client_id`) REFERENCES `crm_clients`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`request_id`) REFERENCES `requests`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `crm_documents_token_unique` ON `crm_documents` (`token`);--> statement-breakpoint
CREATE UNIQUE INDEX `crm_documents_source_unique` ON `crm_documents` (`source`);--> statement-breakpoint
CREATE INDEX `crm_doc_client` ON `crm_documents` (`client_id`);--> statement-breakpoint
CREATE INDEX `crm_doc_request` ON `crm_documents` (`request_id`);--> statement-breakpoint
CREATE TABLE `crm_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`invoice` integer NOT NULL,
	`amount` integer NOT NULL,
	`method` text NOT NULL,
	`reference` text NOT NULL,
	`created` text NOT NULL,
	FOREIGN KEY (`invoice`) REFERENCES `crm_documents`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `crm_payment_invoice` ON `crm_payments` (`invoice`);
--> statement-breakpoint
-- Validate against the current balance inside the same write, including concurrent requests.
CREATE TRIGGER crm_guard_payment BEFORE INSERT ON crm_payments
WHEN NEW.amount <= 0 OR NOT EXISTS (
 SELECT 1 FROM crm_documents d WHERE d.id=NEW.invoice AND d.kind='invoice' AND d.canceled=0
 AND NEW.amount <= d.total - COALESCE((SELECT SUM(amount) FROM crm_payments WHERE invoice=d.id),0)
)
BEGIN
 SELECT RAISE(ABORT,'crm_balance');
END;
--> statement-breakpoint
CREATE TRIGGER crm_guard_conversion BEFORE INSERT ON crm_documents
WHEN NEW.source IS NOT NULL AND NOT EXISTS (
 SELECT 1 FROM crm_documents WHERE id=NEW.source AND kind='quote' AND canceled=0 AND client_id=NEW.client_id
)
BEGIN
 SELECT RAISE(ABORT,'crm_source');
END;
--> statement-breakpoint
CREATE TRIGGER crm_guard_cancel BEFORE UPDATE OF canceled ON crm_documents
WHEN NEW.canceled=1 AND (EXISTS(SELECT 1 FROM crm_payments WHERE invoice=OLD.id)
 OR EXISTS(SELECT 1 FROM crm_documents WHERE source=OLD.id))
BEGIN
 SELECT RAISE(ABORT,'crm_linked');
END;
