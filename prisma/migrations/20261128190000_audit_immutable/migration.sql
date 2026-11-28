-- Audit rows are append-only. Application code has no update or delete path,
-- and the database rejects those statements as well.
CREATE TRIGGER `audit_log_block_update`
BEFORE UPDATE ON `AuditLog`
FOR EACH ROW
SIGNAL SQLSTATE '45000'
SET MESSAGE_TEXT = 'Audit logs are immutable';

CREATE TRIGGER `audit_log_block_delete`
BEFORE DELETE ON `AuditLog`
FOR EACH ROW
SIGNAL SQLSTATE '45000'
SET MESSAGE_TEXT = 'Audit logs are immutable';
