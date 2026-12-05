const config = require('../config');
const { getDb } = require('../db');
const {
  hashPassword,
  verifyPassword,
  createSession,
  deleteSession,
} = require('../auth');
const { validateRegistration, validateLogin } = require('../validation');
const { readJsonBody, sendJson, parseCookies, buildSessionCookie } = require('../http');

/**
 * Registers a new user account and starts an authenticated session.
 */
async function register(req, res) {
  const body = await readJsonBody(req);
  const { valid, errors, data } = validateRegistration(body);

  if (!valid) {
    sendJson(res, 400, { error: 'Validation failed.', fields: errors });
    return;
  }

  const db = getDb();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(data.email);
  if (existing) {
    sendJson(res, 409, {
      error: 'An account with this email already exists.',
      fields: { email: 'This email is already registered.' },
    });
    return;
  }

  const passwordHash = hashPassword(data.password);
  const result = db
    .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run(data.name, data.email, passwordHash);

  const userId = Number(result.lastInsertRowid);
  const user = db
    .prepare('SELECT id, name, email, created_at FROM users WHERE id = ?')
    .get(userId);

  const session = createSession(userId);
  const maxAgeSec = Math.floor(config.SESSION_TTL_MS / 1000);

  sendJson(
    res,
    201,
    { user },
    { 'Set-Cookie': buildSessionCookie(session.token, maxAgeSec) }
  );
}

/**
 * Authenticates an existing user and issues an HttpOnly session cookie.
 */
async function login(req, res) {
  const body = await readJsonBody(req);
  const { valid, errors, data } = validateLogin(body);

  if (!valid) {
    sendJson(res, 400, { error: 'Please provide your email and password.', fields: errors });
    return;
  }

  const db = getDb();
  const userRow = db
    .prepare('SELECT id, name, email, password_hash, created_at FROM users WHERE email = ?')
    .get(data.email);

  if (!userRow || !verifyPassword(data.password, userRow.password_hash)) {
    sendJson(res, 401, { error: 'Invalid email or password.' });
    return;
  }

  const session = createSession(userRow.id);
  const maxAgeSec = Math.floor(config.SESSION_TTL_MS / 1000);

  sendJson(
    res,
    200,
    {
      user: {
        id: userRow.id,
        name: userRow.name,
        email: userRow.email,
        created_at: userRow.created_at,
      },
    },
    { 'Set-Cookie': buildSessionCookie(session.token, maxAgeSec) }
  );
}

/**
 * Logs out the current session and clears the session cookie.
 */
async function logout(req, res) {
  const cookies = parseCookies(req);
  const token = cookies[config.SESSION_COOKIE_NAME];
  if (token) {
    deleteSession(token);
  }
  sendJson(
    res,
    200,
    { ok: true },
    { 'Set-Cookie': buildSessionCookie('', 0) }
  );
}

/**
 * Returns the currently authenticated user or 401 if unauthenticated.
 */
async function me(req, res, currentUser) {
  if (!currentUser) {
    sendJson(res, 401, { error: 'Authentication required.' });
    return;
  }
  sendJson(res, 200, { user: currentUser });
}

module.exports = {
  register,
  login,
  logout,
  me,
};
