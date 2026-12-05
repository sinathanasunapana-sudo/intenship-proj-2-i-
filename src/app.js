const http = require('node:http');
const { URL } = require('node:url');
const config = require('./config');
const { getDb } = require('./db');
const { getUserFromSessionToken } = require('./auth');
const { parseCookies, sendJson, serveStatic } = require('./http');
const authRoutes = require('./routes/authRoutes');
const taskRoutes = require('./routes/taskRoutes');

/**
 * Creates the TaskBuddy HTTP request handler and ensures the DB is initialized.
 */
function createApp() {
  getDb();

  return async function handleRequest(req, res) {
    try {
      const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const pathname = reqUrl.pathname;
      const method = req.method.toUpperCase();

      // Serve API routes
      if (pathname.startsWith('/api/')) {
        const cookies = parseCookies(req);
        const currentUser = getUserFromSessionToken(cookies[config.SESSION_COOKIE_NAME]);

        if (pathname === '/api/health' && method === 'GET') {
          sendJson(res, 200, { status: 'ok', app: 'TaskBuddy', owner: config.OWNER });
          return;
        }

        if (pathname === '/api/auth/register' && method === 'POST') {
          await authRoutes.register(req, res);
          return;
        }
        if (pathname === '/api/auth/login' && method === 'POST') {
          await authRoutes.login(req, res);
          return;
        }
        if (pathname === '/api/auth/logout' && method === 'POST') {
          await authRoutes.logout(req, res);
          return;
        }
        if (pathname === '/api/auth/me' && method === 'GET') {
          await authRoutes.me(req, res, currentUser);
          return;
        }
        if (pathname === '/api/auth/session' && method === 'GET') {
          sendJson(res, 200, { authenticated: Boolean(currentUser), user: currentUser || null });
          return;
        }

        // Protected endpoints below require a valid authenticated session
        if (!currentUser) {
          sendJson(res, 401, { error: 'Authentication required. Please log in.' });
          return;
        }

        if (pathname === '/api/stats' && method === 'GET') {
          await taskRoutes.getStats(req, res, currentUser);
          return;
        }

        if (pathname === '/api/tasks' && method === 'GET') {
          await taskRoutes.listTasks(req, res, currentUser, reqUrl.searchParams);
          return;
        }

        if (pathname === '/api/tasks' && method === 'POST') {
          await taskRoutes.createTask(req, res, currentUser);
          return;
        }

        const taskMatch = pathname.match(/^\/api\/tasks\/(\d+)$/);
        if (taskMatch) {
          const taskId = taskMatch[1];
          if (method === 'PATCH' || method === 'PUT') {
            await taskRoutes.updateTask(req, res, currentUser, taskId);
            return;
          }
          if (method === 'DELETE') {
            await taskRoutes.deleteTask(req, res, currentUser, taskId);
            return;
          }
        }

        sendJson(res, 404, { error: 'API endpoint not found.' });
        return;
      }

      if (method !== 'GET' && method !== 'HEAD') {
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      serveStatic(req, res, pathname);
    } catch (err) {
      const status = err.statusCode || 500;
      const message =
        status >= 500 ? 'An unexpected server error occurred.' : err.message;
      if (status >= 500) {
        console.error('[TaskBuddy Error]', err);
      }
      sendJson(res, status, { error: message });
    }
  };
}

function startServer(port = config.PORT, host = config.HOST) {
  const handler = createApp();
  const server = http.createServer(handler);
  return new Promise((resolve) => {
    server.listen(port, host, () => {
      resolve(server);
    });
  });
}

module.exports = {
  createApp,
  startServer,
};
