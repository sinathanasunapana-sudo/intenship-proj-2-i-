const assert = require('node:assert/strict');
const { after, before, describe, it } = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Use an isolated temporary database for tests
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'taskbuddy-test-'));
process.env.DB_PATH = path.join(tempDir, 'test.db');

const { startServer } = require('../src/app');
const { closeDb } = require('../src/db');

let server;
let baseUrl;

async function req(urlPath, { method = 'GET', body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (cookie) {
    headers['Cookie'] = cookie;
  }

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const setCookieHeader = res.headers.get('set-cookie');
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await res.json()
    : await res.text();

  return { status: res.status, data, setCookie: setCookieHeader };
}

function extractSessionCookie(setCookieHeader) {
  assert.ok(setCookieHeader, 'Expected Set-Cookie header');
  const match = setCookieHeader.match(/tb_session=[^;]+/);
  assert.ok(match, 'Expected tb_session cookie');
  return match[0];
}

describe('TaskBuddy Full-Stack Integration Tests', () => {
  before(async () => {
    server = await startServer(0, '127.0.0.1');
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    closeDb();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('returns health check with correct owner metadata', async () => {
    const res = await req('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.data.status, 'ok');
    assert.equal(res.data.app, 'TaskBuddy');
    assert.equal(res.data.owner.name, 'Sivakumar S');
    assert.equal(res.data.owner.email, 'sivakumar130207@gmail.com');
  });

  it('serves static HTML, CSS, JS, and generated visual assets', async () => {
    const paths = [
      '/',
      '/css/variables.css',
      '/css/base.css',
      '/css/layout.css',
      '/js/app.js',
      '/js/api.js',
      '/js/views/landingView.js',
      '/js/views/authView.js',
      '/js/views/dashboardView.js',
      '/assets/taskbuddy-logo.jpg',
      '/assets/hero-illustration.jpg',
      '/assets/auth-illustration.jpg',
      '/assets/owner-photo.jpg',
    ];
    for (const p of paths) {
      const res = await fetch(`${baseUrl}${p}`);
      assert.equal(res.status, 200, `Expected 200 for ${p}`);
    }
  });

  it('blocks unauthenticated access to protected endpoints', async () => {
    const meRes = await req('/api/auth/me');
    assert.equal(meRes.status, 401);

    const tasksRes = await req('/api/tasks');
    assert.equal(tasksRes.status, 401);

    const createRes = await req('/api/tasks', {
      method: 'POST',
      body: {
        title: 'Unauthorized task',
        dueDate: '2026-12-10',
        priority: 'High',
        category: 'Work',
      },
    });
    assert.equal(createRes.status, 401);
  });

  it('validates registration, creates a user, and authenticates session', async () => {
    const badRes = await req('/api/auth/register', {
      method: 'POST',
      body: { name: 'A', email: 'invalid-email', password: '123' },
    });
    assert.equal(badRes.status, 400);
    assert.ok(badRes.data.fields.name);
    assert.ok(badRes.data.fields.email);
    assert.ok(badRes.data.fields.password);

    const regRes = await req('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Alice Tester',
        email: 'alice@example.com',
        password: 'Password123',
      },
    });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.data.user.name, 'Alice Tester');
    assert.equal(regRes.data.user.email, 'alice@example.com');
    assert.equal(regRes.data.user.password_hash, undefined);

    const cookie = extractSessionCookie(regRes.setCookie);
    assert.ok(regRes.setCookie.includes('HttpOnly'));

    const dupRes = await req('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Alice Duplicate',
        email: 'alice@example.com',
        password: 'Password123',
      },
    });
    assert.equal(dupRes.status, 409);

    const meRes = await req('/api/auth/me', { cookie });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.user.email, 'alice@example.com');
  });

  it('supports login, full task CRUD, filtering, sorting, stats, multi-user isolation, and logout', async () => {
    const wrongLogin = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'alice@example.com', password: 'WrongPassword1' },
    });
    assert.equal(wrongLogin.status, 401);

    const loginRes = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'alice@example.com', password: 'Password123' },
    });
    assert.equal(loginRes.status, 200);
    const aliceCookie = extractSessionCookie(loginRes.setCookie);

    // Invalid task validation
    const badTask = await req('/api/tasks', {
      method: 'POST',
      cookie: aliceCookie,
      body: { title: '', dueDate: 'bad-date', priority: 'Urgent', category: 'Unknown' },
    });
    assert.equal(badTask.status, 400);
    assert.ok(badTask.data.fields.title);
    assert.ok(badTask.data.fields.dueDate);
    assert.ok(badTask.data.fields.priority);
    assert.ok(badTask.data.fields.category);

    // Create 3 tasks (1 overdue, 2 upcoming)
    const t1 = await req('/api/tasks', {
      method: 'POST',
      cookie: aliceCookie,
      body: {
        title: 'Submit architecture doc',
        description: 'Prepare final diagrams',
        dueDate: '2020-01-15',
        priority: 'High',
        category: 'Work',
      },
    });
    assert.equal(t1.status, 201);

    const t2 = await req('/api/tasks', {
      method: 'POST',
      cookie: aliceCookie,
      body: {
        title: 'Study SQLite indexing',
        description: 'Review query plans',
        dueDate: '2099-06-01',
        priority: 'Medium',
        category: 'Study',
      },
    });
    assert.equal(t2.status, 201);

    const t3 = await req('/api/tasks', {
      method: 'POST',
      cookie: aliceCookie,
      body: {
        title: 'Grocery shopping',
        description: 'Fruits and coffee',
        dueDate: '2099-05-01',
        priority: 'Low',
        category: 'Personal',
      },
    });
    assert.equal(t3.status, 201);

    // Mark t2 completed
    const updateRes = await req(`/api/tasks/${t2.data.task.id}`, {
      method: 'PATCH',
      cookie: aliceCookie,
      body: { completed: true, title: 'Study SQLite indexing & WAL' },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.task.completed, true);
    assert.equal(updateRes.data.task.title, 'Study SQLite indexing & WAL');
    assert.equal(updateRes.data.stats.total, 3);
    assert.equal(updateRes.data.stats.completed, 1);
    assert.equal(updateRes.data.stats.pending, 2);
    assert.equal(updateRes.data.stats.overdue, 1);
    assert.equal(updateRes.data.stats.completionPercentage, 33);

    // Search & filter checks
    const searchRes = await req('/api/tasks?search=WAL', { cookie: aliceCookie });
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.data.tasks.length, 1);
    assert.equal(searchRes.data.tasks[0].id, t2.data.task.id);

    const prioFilter = await req('/api/tasks?priority=High', { cookie: aliceCookie });
    assert.equal(prioFilter.data.tasks.length, 1);
    assert.equal(prioFilter.data.tasks[0].id, t1.data.task.id);

    const catFilter = await req('/api/tasks?category=Personal', { cookie: aliceCookie });
    assert.equal(catFilter.data.tasks.length, 1);
    assert.equal(catFilter.data.tasks[0].id, t3.data.task.id);

    const sortPriority = await req('/api/tasks?sortBy=priority&sortOrder=asc', {
      cookie: aliceCookie,
    });
    assert.deepEqual(
      sortPriority.data.tasks.map((t) => t.priority),
      ['High', 'Medium', 'Low']
    );

    // Multi-user isolation: register Bob and ensure Bob cannot see/edit/delete Alice's tasks
    const bobReg = await req('/api/auth/register', {
      method: 'POST',
      body: { name: 'Bob Isolation', email: 'bob@example.com', password: 'Password123' },
    });
    const bobCookie = extractSessionCookie(bobReg.setCookie);

    const bobList = await req('/api/tasks', { cookie: bobCookie });
    assert.equal(bobList.data.tasks.length, 0);

    const bobDeleteAlice = await req(`/api/tasks/${t1.data.task.id}`, {
      method: 'DELETE',
      cookie: bobCookie,
    });
    assert.equal(bobDeleteAlice.status, 404);

    // Alice deletes t3
    const delRes = await req(`/api/tasks/${t3.data.task.id}`, {
      method: 'DELETE',
      cookie: aliceCookie,
    });
    assert.equal(delRes.status, 200);
    assert.equal(delRes.data.stats.total, 2);

    // Logout invalidates session
    const logoutRes = await req('/api/auth/logout', { method: 'POST', cookie: aliceCookie });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await req('/api/auth/me', { cookie: aliceCookie });
    assert.equal(afterLogout.status, 401);
  });
});
