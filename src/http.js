const fs = require('node:fs');
const path = require('node:path');
const config = require('./config');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

/**
 * Parses cookies from the incoming HTTP request header.
 */
function parseCookies(req) {
  const header = req.headers.cookie;
  const cookies = {};
  if (!header) return cookies;

  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

/**
 * Formats an HttpOnly cookie string for session management.
 */
function buildSessionCookie(token, maxAgeSeconds) {
  const parts = [
    `${config.SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  return parts.join('; ');
}

/**
 * Reads and parses a JSON request body safely with a byte cap.
 */
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > config.MAX_BODY_BYTES) {
        const err = new Error('Request payload too large.');
        err.statusCode = 413;
        req.destroy(err);
        reject(err);
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      const raw = Buffer.concat(chunks).toString('utf8');
      try {
        resolve(JSON.parse(raw));
      } catch {
        const err = new Error('Invalid JSON payload.');
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on('error', (err) => reject(err));
  });
}

/**
 * Sends a JSON response with standard security headers.
 */
function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

/**
 * Serves static files from public/, falling back to index.html for unknown non-API paths.
 */
function serveStatic(req, res, pathname) {
  const decodedPath = decodeURIComponent(pathname);
  const safeRelative = path.normalize(decodedPath).replace(/^(\.\.[/\\])+/, '');
  let targetPath = path.join(
    config.PUBLIC_DIR,
    safeRelative === '/' || safeRelative === '\\' ? 'index.html' : safeRelative
  );

  // Prevent path traversal outside PUBLIC_DIR
  if (!targetPath.startsWith(config.PUBLIC_DIR)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  const tryServeFile = (filePath) => {
    fs.readFile(filePath, (err, content) => {
      if (err) {
        sendJson(res, 404, { error: 'Not found' });
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      const mimeType = MIME_TYPES[ext] || 'application/octet-stream';
      const isDynamicAsset = ext === '.html' || ext === '.js' || ext === '.css';
      res.writeHead(200, {
        'Content-Type': mimeType,
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Cache-Control': isDynamicAsset ? 'no-cache' : 'public, max-age=3600',
      });
      res.end(content);
    });
  };

  fs.stat(targetPath, (err, stats) => {
    if (!err && stats.isFile()) {
      tryServeFile(targetPath);
      return;
    }
    // SPA fallback for client routes (avoid falling back for missing asset files)
    if (!path.extname(safeRelative)) {
      tryServeFile(path.join(config.PUBLIC_DIR, 'index.html'));
      return;
    }
    sendJson(res, 404, { error: 'Asset not found' });
  });
}

module.exports = {
  parseCookies,
  buildSessionCookie,
  readJsonBody,
  sendJson,
  serveStatic,
};
