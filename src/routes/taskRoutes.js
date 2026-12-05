const config = require('../config');
const { getDb } = require('../db');
const { validateTaskInput } = require('../validation');
const { readJsonBody, sendJson } = require('../http');

const PRIORITY_RANK = { High: 1, Medium: 2, Low: 3 };

/**
 * Normalizes a SQLite task row into a clean API object with boolean completed.
 */
function formatTask(row) {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    dueDate: row.due_date,
    priority: row.priority,
    category: row.category,
    completed: Boolean(row.completed),
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Computes comprehensive dashboard and progress tracker statistics for a user.
 */
function computeStats(userId, todayStr) {
  const db = getDb();
  const rows = db
    .prepare('SELECT id, due_date, priority, category, completed FROM tasks WHERE user_id = ?')
    .all(userId);

  const total = rows.length;
  let completed = 0;
  let pending = 0;
  let overdue = 0;

  const byCategory = {};
  for (const cat of config.CATEGORIES) {
    byCategory[cat] = { total: 0, completed: 0, pending: 0 };
  }

  const byPriority = {};
  for (const prio of config.PRIORITIES) {
    byPriority[prio] = { total: 0, completed: 0, pending: 0 };
  }

  for (const task of rows) {
    const isDone = Boolean(task.completed);
    if (isDone) {
      completed += 1;
    } else {
      pending += 1;
      if (task.due_date < todayStr) {
        overdue += 1;
      }
    }

    if (byCategory[task.category]) {
      byCategory[task.category].total += 1;
      if (isDone) byCategory[task.category].completed += 1;
      else byCategory[task.category].pending += 1;
    }

    if (byPriority[task.priority]) {
      byPriority[task.priority].total += 1;
      if (isDone) byPriority[task.priority].completed += 1;
      else byPriority[task.priority].pending += 1;
    }
  }

  const completionPercentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    total,
    completed,
    pending,
    overdue,
    completionPercentage,
    byCategory,
    byPriority,
  };
}

/**
 * Lists tasks for the authenticated user with optional search, filter, and sort.
 */
async function listTasks(req, res, currentUser, query) {
  const db = getDb();
  const search = typeof query.get('search') === 'string' ? query.get('search').trim().toLowerCase() : '';
  const priority = query.get('priority') || 'All';
  const category = query.get('category') || 'All';
  const status = query.get('status') || 'All';
  const sortBy = query.get('sortBy') || 'dueDate';
  const sortOrder = query.get('sortOrder') === 'desc' ? 'desc' : 'asc';

  let tasks = db
    .prepare('SELECT * FROM tasks WHERE user_id = ?')
    .all(currentUser.id)
    .map(formatTask);

  if (priority !== 'All' && config.PRIORITIES.includes(priority)) {
    tasks = tasks.filter((t) => t.priority === priority);
  }
  if (category !== 'All' && config.CATEGORIES.includes(category)) {
    tasks = tasks.filter((t) => t.category === category);
  }
  if (status === 'completed') {
    tasks = tasks.filter((t) => t.completed);
  } else if (status === 'pending') {
    tasks = tasks.filter((t) => !t.completed);
  }
  if (search) {
    tasks = tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(search) ||
        t.description.toLowerCase().includes(search) ||
        t.category.toLowerCase().includes(search)
    );
  }

  tasks.sort((a, b) => {
    let cmp = 0;
    if (sortBy === 'priority') {
      cmp = (PRIORITY_RANK[a.priority] || 9) - (PRIORITY_RANK[b.priority] || 9);
      if (cmp === 0) cmp = a.dueDate.localeCompare(b.dueDate);
    } else if (sortBy === 'createdAt') {
      cmp = a.createdAt.localeCompare(b.createdAt);
    } else {
      cmp = a.dueDate.localeCompare(b.dueDate);
      if (cmp === 0) cmp = (PRIORITY_RANK[a.priority] || 9) - (PRIORITY_RANK[b.priority] || 9);
    }
    return sortOrder === 'desc' ? -cmp : cmp;
  });

  const todayStr = new Date().toISOString().slice(0, 10);
  const stats = computeStats(currentUser.id, todayStr);

  sendJson(res, 200, { tasks, stats });
}

/**
 * Creates a new task for the authenticated user.
 */
async function createTask(req, res, currentUser) {
  const body = await readJsonBody(req);
  const { valid, errors, data } = validateTaskInput(body, { partial: false });

  if (!valid) {
    sendJson(res, 400, { error: 'Please fix the highlighted fields.', fields: errors });
    return;
  }

  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO tasks (user_id, title, description, due_date, priority, category, completed)
       VALUES (?, ?, ?, ?, ?, ?, 0)`
    )
    .run(
      currentUser.id,
      data.title,
      data.description,
      data.dueDate,
      data.priority,
      data.category
    );

  const created = db
    .prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?')
    .get(Number(result.lastInsertRowid), currentUser.id);

  const todayStr = new Date().toISOString().slice(0, 10);
  sendJson(res, 201, {
    task: formatTask(created),
    stats: computeStats(currentUser.id, todayStr),
  });
}

/**
 * Updates an existing task owned by the authenticated user.
 */
async function updateTask(req, res, currentUser, taskId) {
  const id = Number(taskId);
  if (!Number.isInteger(id) || id <= 0) {
    sendJson(res, 400, { error: 'Invalid task ID.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?')
    .get(id, currentUser.id);

  if (!existing) {
    sendJson(res, 404, { error: 'Task not found.' });
    return;
  }

  const body = await readJsonBody(req);
  const { valid, errors, data } = validateTaskInput(body, { partial: true });

  if (!valid) {
    sendJson(res, 400, { error: 'Validation failed.', fields: errors });
    return;
  }

  const nextTitle = data.title !== undefined ? data.title : existing.title;
  const nextDescription = data.description !== undefined ? data.description : existing.description;
  const nextDueDate = data.dueDate !== undefined ? data.dueDate : existing.due_date;
  const nextPriority = data.priority !== undefined ? data.priority : existing.priority;
  const nextCategory = data.category !== undefined ? data.category : existing.category;
  const nextCompleted =
    data.completed !== undefined ? (data.completed ? 1 : 0) : existing.completed;

  let nextCompletedAt = existing.completed_at;
  if (data.completed !== undefined) {
    nextCompletedAt = data.completed ? new Date().toISOString() : null;
  }

  db.prepare(
    `UPDATE tasks
     SET title = ?,
         description = ?,
         due_date = ?,
         priority = ?,
         category = ?,
         completed = ?,
         completed_at = ?,
         updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  ).run(
    nextTitle,
    nextDescription,
    nextDueDate,
    nextPriority,
    nextCategory,
    nextCompleted,
    nextCompletedAt,
    id,
    currentUser.id
  );

  const updated = db
    .prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?')
    .get(id, currentUser.id);

  const todayStr = new Date().toISOString().slice(0, 10);
  sendJson(res, 200, {
    task: formatTask(updated),
    stats: computeStats(currentUser.id, todayStr),
  });
}

/**
 * Deletes a task owned by the authenticated user.
 */
async function deleteTask(req, res, currentUser, taskId) {
  const id = Number(taskId);
  if (!Number.isInteger(id) || id <= 0) {
    sendJson(res, 400, { error: 'Invalid task ID.' });
    return;
  }

  const db = getDb();
  const result = db
    .prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?')
    .run(id, currentUser.id);

  if (result.changes === 0) {
    sendJson(res, 404, { error: 'Task not found.' });
    return;
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  sendJson(res, 200, {
    deletedId: id,
    stats: computeStats(currentUser.id, todayStr),
  });
}

/**
 * Returns dashboard statistics for the authenticated user.
 */
async function getStats(req, res, currentUser) {
  const todayStr = new Date().toISOString().slice(0, 10);
  sendJson(res, 200, { stats: computeStats(currentUser.id, todayStr) });
}

module.exports = {
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  getStats,
};
