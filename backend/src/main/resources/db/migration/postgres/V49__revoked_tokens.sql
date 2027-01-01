-- Sessions signed out before they expired (SHA-256 of the token, never the token). Rows go once the token has expired.
CREATE TABLE revoked_tokens (
    token_hash TEXT        PRIMARY KEY,
    expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_revoked_tokens_expiry ON revoked_tokens(expires_at);
