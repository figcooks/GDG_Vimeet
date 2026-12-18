-- Revoke even if a later edit restores the original role or tenure.
CREATE TRIGGER membership_sessions AFTER UPDATE OF role, team, tenure, active, userId ON memberships
BEGIN
  DELETE FROM sessions WHERE membership=OLD.id;
END;

CREATE TRIGGER account_sessions AFTER UPDATE OF active, hash ON users
BEGIN
  DELETE FROM sessions WHERE userId=OLD.id;
END;

CREATE TRIGGER tenure_sessions AFTER UPDATE OF start, end, active ON tenures
BEGIN
  DELETE FROM sessions WHERE tenure=OLD.id;
END;

PRAGMA user_version=2;
