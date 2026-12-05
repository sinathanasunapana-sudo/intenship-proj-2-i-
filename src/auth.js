const crypto = require('node:crypto');
const config = require('./config');
const { getDb } = require('./db');

const SCRYPT_KEYLEN = 64;
const SCRYPT_COST = 16384;

/**
 * Hashes a plaintext password using scrypt with a unique random 16-byte salt.
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, { N: SCRYPT_COST });
  return `${salt}:${derived.toString('hex')}`;
}

/**
 * Verifies a plaintext password against a stored `salt:hash` string in constant time.
 */
function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' || !storedHash.includes(':')) {
    return false;
  }
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;

  const expectedBuffer = Buffer.from(keyHex, 'hex');
  const actualBuffer = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, { N: SCRYPT_COST });

  if (expectedBuffer.length !== actualBuffer.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
}

/**
 * Generates a cryptographically strong session token and its SHA-256 storage hash.
 */
function hashSessionToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Creates a persisted session in SQLite and returns the raw cookie token + expiry timestamp.
 */
function createSession(userId) {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = Date.now() + config.SESSION_TTL_MS;

  // Opportunistically purge expired sessions
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());

  db.prepare(
    'INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)'
  ).run(userId, tokenHash, expiresAt);

  return { token: rawToken, expiresAt };
}

/**
 * Looks up an active, non-expired session and returns the associated user record.
 */
function getUserFromSessionToken(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') return null;

  const db = getDb();
  const tokenHash = hashSessionToken(rawToken);

  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash);

  if (!row) return null;

  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    created_at: row.created_at,
  };
}

/**
 * Invalidates a session token in SQLite.
 */
function deleteSession(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') return;
  const db = getDb();
  const tokenHash = hashSessionToken(rawToken);
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
}

module.exports = {
  hashPassword,
  verifyPassword,
  createSession,
  getUserFromSessionToken,
  deleteSession,
};
