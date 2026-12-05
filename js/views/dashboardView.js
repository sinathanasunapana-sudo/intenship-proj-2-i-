import { api, ApiError } from '../api.js';
import { CATEGORIES, OWNER, PRIORITIES, state } from '../state.js';
import {
  renderCategoryTracker,
  renderCompletionDonut,
  renderPriorityTracker,
} from '../charts.js';
import {
  closeModal,
  confirmDialog,
  escapeHtml,
  formatDueDate,
  getTodayIso,
  icons,
  openModal,
  showToast,
} from '../ui.js';

let searchDebounceTimer = null;

function isTaskOverdue(task, todayIso) {
  return !task.completed && task.dueDate < todayIso;
}

function priorityBadgeClass(priority) {
  if (priority === 'High') return 'badge-high';
  if (priority === 'Medium') return 'badge-medium';
  return 'badge-low';
}

function buildTaskModalHtml(task = null, presetCategory = 'Work') {
  const isEdit = Boolean(task);
  const defaultDate = task?.dueDate || getTodayIso();
  const activePriority = task?.priority || 'Medium';
  const activeCategory = task?.category || presetCategory;

  return `
    <form id="task-modal-form" class="auth-form" novalidate>
      <div class="form-group">
        <label class="form-label" for="task-title">Task Title *</label>
        <input
          id="task-title"
          name="title"
          type="text"
          class="form-input"
          maxlength="120"
          placeholder="e.g., Finalize quarterly sprint presentation"
          value="${escapeHtml(task?.title || '')}"
          required
        />
        <div class="field-error" data-error-for="title"></div>
      </div>

      <div class="form-group">
        <label class="form-label" for="task-description">Description</label>
        <textarea
          id="task-description"
          name="description"
          class="form-textarea"
          maxlength="1000"
          placeholder="Optional notes, deliverables, or checklist details..."
        >${escapeHtml(task?.description || '')}</textarea>
        <div class="field-error" data-error-for="description"></div>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label class="form-label" for="task-due-date">Due Date *</label>
          <input
            id="task-due-date"
            name="dueDate"
            type="date"
            class="form-input"
            value="${escapeHtml(defaultDate)}"
            required
          />
          <div class="field-error" data-error-for="dueDate"></div>
        </div>

        <div class="form-group">
          <label class="form-label" for="task-priority">Priority *</label>
          <select id="task-priority" name="priority" class="form-select">
            ${PRIORITIES.map(
              (p) =>
                `<option value="${p}" ${activePriority === p ? 'selected' : ''}>${p}</option>`
            ).join('')}
          </select>
          <div class="field-error" data-error-for="priority"></div>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label" for="task-category">Category *</label>
        <select id="task-category" name="category" class="form-select">
          ${CATEGORIES.map(
            (c) =>
              `<option value="${c}" ${activeCategory === c ? 'selected' : ''}>${c}</option>`
          ).join('')}
        </select>
        <div class="field-error" data-error-for="category"></div>
      </div>

      <div class="modal-footer">
        <button type="button" class="btn btn-ghost" id="task-cancel-btn">Cancel</button>
        <button type="submit" class="btn btn-primary" id="task-save-btn">
          ${isEdit ? 'Save Changes' : 'Add Task'}
        </button>
      </div>
    </form>
  `;
}

export async function renderDashboardView(container, navigate, { focusSection = null } = {}) {
  const todayFormatted = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  container.innerHTML = `
    <div class="dashboard-page view-enter">
      <div class="container">
        <!-- Welcome Banner -->
        <section class="welcome-banner">
          <div>
            <h1 class="welcome-title">
              Welcome back, <span>${escapeHtml(state.user.name)}</span>!
            </h1>
            <p class="welcome-meta">${escapeHtml(todayFormatted)} &bull; Stay focused and keep your streak alive.</p>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:10px;">
            <button type="button" class="btn btn-primary" id="open-add-task-btn">
              ${icons.plus}
              <span>Add New Task</span>
            </button>
          </div>
        </section>

        <!-- KPI Stats Cards -->
        <section class="kpi-grid" id="kpi-grid"></section>

        <!-- Main Workspace Grid -->
        <div class="workspace-grid">
          <!-- Left: Task Management -->
          <section class="panel-card" id="tasks-section">
            <div class="panel-header">
              <h2 class="panel-title">
                ${icons.layers}
                <span>Your Tasks</span>
              </h2>
              <button type="button" class="btn btn-sm btn-ghost hidden" id="reset-filters-btn">
                Reset Filters
              </button>
            </div>

            <!-- Category Quick Tabs -->
            <div class="category-tabs" id="category-tabs"></div>

            <!-- Search, Filter, Sort Toolbar -->
            <div class="filter-toolbar">
              <input
                type="search"
                id="task-search-input"
                class="form-input search-field"
                placeholder="Search tasks by title, description..."
                value="${escapeHtml(state.filters.search)}"
                aria-label="Search tasks"
              />
              <select id="filter-priority" class="form-select" aria-label="Filter by priority">
                <option value="All">All Priorities</option>
                ${PRIORITIES.map(
                  (p) =>
                    `<option value="${p}" ${state.filters.priority === p ? 'selected' : ''}>${p}</option>`
                ).join('')}
              </select>
              <select id="filter-status" class="form-select" aria-label="Filter by status">
                <option value="All" ${state.filters.status === 'All' ? 'selected' : ''}>All Status</option>
                <option value="pending" ${state.filters.status === 'pending' ? 'selected' : ''}>Pending</option>
                <option value="completed" ${state.filters.status === 'completed' ? 'selected' : ''}>Completed</option>
              </select>
              <select id="sort-by" class="form-select" aria-label="Sort tasks by">
                <option value="dueDate" ${state.filters.sortBy === 'dueDate' ? 'selected' : ''}>Sort: Due Date</option>
                <option value="priority" ${state.filters.sortBy === 'priority' ? 'selected' : ''}>Sort: Priority</option>
                <option value="createdAt" ${state.filters.sortBy === 'createdAt' ? 'selected' : ''}>Sort: Created</option>
              </select>
              <button type="button" class="btn btn-ghost btn-sm" id="sort-order-btn" title="Toggle sort direction">
                ${state.filters.sortOrder === 'asc' ? 'Asc ↑' : 'Desc ↓'}
              </button>
            </div>

            <!-- Task List -->
            <div class="task-list" id="task-list">
              <div style="display:flex; justify-content:center; padding: 36px;">
                <span class="spinner"></span>
              </div>
            </div>
          </section>

          <!-- Right: Progress Tracker & Analytics -->
          <aside class="tracker-stack" id="progress-section">
            <section class="panel-card">
              <div class="panel-header">
                <h2 class="panel-title">
                  ${icons.chart}
                  <span>Progress Tracker</span>
                </h2>
              </div>
              <div id="donut-chart-slot"></div>
            </section>

            <section class="panel-card" id="categories-section">
              <div class="panel-header">
                <h2 class="panel-title">Categories Progress</h2>
                <button type="button" class="btn btn-sm btn-primary" id="quick-add-btn">
                  ${icons.plus}
                  <span>Quick Add</span>
                </button>
              </div>
              <div id="category-tracker-slot"></div>
            </section>

            <section class="panel-card">
              <div class="panel-header">
                <h2 class="panel-title">Priority Breakdown</h2>
              </div>
              <div id="priority-tracker-slot"></div>
            </section>
          </aside>
        </div>
      </div>

      <!-- Footer -->
      <footer class="site-footer" style="margin-top: 48px;">
        <div class="container footer-inner">
          <div style="display:flex; align-items:center; gap:10px;">
            <img src="/assets/taskbuddy-logo.jpg" alt="TaskBuddy Logo" class="brand-logo" style="width:28px;height:28px;" />
            <span><strong style="color:var(--white);">TaskBuddy</strong> Workspace</span>
          </div>
          <div>
            Owner: <span class="footer-owner">${escapeHtml(OWNER.name)}</span>
            &bull;
            <a href="mailto:${escapeHtml(OWNER.email)}" style="color: var(--text-light);">${escapeHtml(OWNER.email)}</a>
            &bull;
            <a href="#/contact" id="footer-contact-link" style="color: var(--yellow-400); font-weight:600;">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  `;

  const renderKpis = () => {
    const s = state.stats;
    const kpiGrid = container.querySelector('#kpi-grid');
    kpiGrid.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Total Tasks</span>
          <span class="kpi-icon">${icons.layers}</span>
        </div>
        <div class="kpi-value">${s.total}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Completed</span>
          <span class="kpi-icon">${icons.check}</span>
        </div>
        <div class="kpi-value">${s.completed}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Pending</span>
          <span class="kpi-icon">${icons.clock}</span>
        </div>
        <div class="kpi-value">${s.pending}</div>
      </div>
      <div class="kpi-card ${s.overdue > 0 ? 'kpi-overdue' : ''}">
        <div class="kpi-top">
          <span class="kpi-label">Overdue</span>
          <span class="kpi-icon">${icons.alert}</span>
        </div>
        <div class="kpi-value">${s.overdue}</div>
      </div>
      <div class="kpi-card kpi-highlight">
        <div class="kpi-top">
          <span class="kpi-label">Completion Rate</span>
          <span class="kpi-icon">${icons.chart}</span>
        </div>
        <div class="kpi-value">${s.completionPercentage}%</div>
        <div class="mini-progress-track">
          <div class="mini-progress-fill" style="width: ${s.completionPercentage}%;"></div>
        </div>
      </div>
    `;
  };

  const renderCategoryTabs = () => {
    const tabsEl = container.querySelector('#category-tabs');
    const byCategory = state.stats.byCategory || {};
    const allCount = state.stats.total || 0;

    const tabs = [
      { key: 'All', count: allCount },
      ...CATEGORIES.map((c) => ({ key: c, count: byCategory[c]?.total || 0 })),
    ];

    tabsEl.innerHTML = tabs
      .map(
        (t) => `
      <button
        type="button"
        class="category-tab ${state.filters.category === t.key ? 'active' : ''}"
        data-cat-tab="${t.key}"
      >
        <span>${escapeHtml(t.key)}</span>
        <span class="category-count">${t.count}</span>
      </button>
    `
      )
      .join('');

    tabsEl.querySelectorAll('[data-cat-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filters.category = btn.getAttribute('data-cat-tab');
        refreshTasks();
      });
    });
  };

  const renderTrackers = () => {
    container.querySelector('#donut-chart-slot').innerHTML = renderCompletionDonut(state.stats);
    container.querySelector('#category-tracker-slot').innerHTML = renderCategoryTracker(state.stats);
    container.querySelector('#priority-tracker-slot').innerHTML = renderPriorityTracker(state.stats);
  };

  const renderTaskList = () => {
    const listEl = container.querySelector('#task-list');
    const resetBtn = container.querySelector('#reset-filters-btn');
    const hasFilters =
      state.filters.search !== '' ||
      state.filters.priority !== 'All' ||
      state.filters.category !== 'All' ||
      state.filters.status !== 'All';
    resetBtn.classList.toggle('hidden', !hasFilters);

    const todayIso = getTodayIso();

    if (state.tasks.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <h4>${hasFilters ? 'No matching tasks found' : 'Your task list is clear'}</h4>
          <p style="margin-bottom: 16px;">
            ${
              hasFilters
                ? 'Try adjusting your search query or filters.'
                : 'Add your first task to start tracking progress and deadlines.'
            }
          </p>
          <button type="button" class="btn btn-primary btn-sm" id="empty-action-btn">
            ${hasFilters ? 'Clear Filters' : `${icons.plus} <span>Create First Task</span>`}
          </button>
        </div>
      `;
      listEl.querySelector('#empty-action-btn').addEventListener('click', () => {
        if (hasFilters) {
          resetAllFilters();
        } else {
          openTaskModal(null);
        }
      });
      return;
    }

    listEl.innerHTML = state.tasks
      .map((task) => {
        const overdue = isTaskOverdue(task, todayIso);
        return `
          <article class="task-item ${task.completed ? 'is-completed' : ''}" data-task-id="${task.id}">
            <div class="task-item-left">
              <button
                type="button"
                class="task-check-btn ${task.completed ? 'checked' : ''}"
                data-action="toggle"
                data-id="${task.id}"
                aria-label="${task.completed ? 'Mark task as pending' : 'Mark task as completed'}"
                title="${task.completed ? 'Mark as pending' : 'Mark as completed'}"
              >
                ${task.completed ? icons.check : ''}
              </button>

              <div class="task-body">
                <h3 class="task-title">${escapeHtml(task.title)}</h3>
                ${
                  task.description
                    ? `<p class="task-desc">${escapeHtml(task.description)}</p>`
                    : ''
                }
                <div class="task-meta">
                  <span class="badge ${priorityBadgeClass(task.priority)}">${escapeHtml(task.priority)}</span>
                  <span class="badge badge-yellow">${escapeHtml(task.category)}</span>
                  ${overdue ? `<span class="badge badge-overdue">Overdue</span>` : ''}
                  ${task.completed ? `<span class="badge badge-done">Completed</span>` : ''}
                  <span class="task-due">
                    ${icons.calendar}
                    <span>Due ${escapeHtml(formatDueDate(task.dueDate))}</span>
                  </span>
                </div>
              </div>
            </div>

            <div class="task-actions">
              <button
                type="button"
                class="task-action-btn"
                data-action="edit"
                data-id="${task.id}"
                aria-label="Edit task"
                title="Edit task"
              >
                ${icons.edit}
              </button>
              <button
                type="button"
                class="task-action-btn delete"
                data-action="delete"
                data-id="${task.id}"
                aria-label="Delete task"
                title="Delete task"
              >
                ${icons.trash}
              </button>
            </div>
          </article>
        `;
      })
      .join('');

    listEl.querySelectorAll('[data-action="toggle"]').forEach((btn) => {
      btn.addEventListener('click', () => handleToggleComplete(Number(btn.dataset.id)));
    });
    listEl.querySelectorAll('[data-action="edit"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.id);
        const task = state.tasks.find((t) => t.id === id);
        if (task) openTaskModal(task);
      });
    });
    listEl.querySelectorAll('[data-action="delete"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.id);
        const task = state.tasks.find((t) => t.id === id);
        if (task) handleDeleteTask(task);
      });
    });
  };

  const renderAllDashboardParts = () => {
    renderKpis();
    renderCategoryTabs();
    renderTaskList();
    renderTrackers();
  };

  async function refreshTasks() {
    try {
      const data = await api.tasks.list(state.filters);
      state.tasks = data.tasks;
      state.stats = data.stats;
      renderAllDashboardParts();
    } catch (err) {
      if (err.status === 401) {
        state.user = null;
        showToast('Your session expired. Please sign in again.', 'error');
        navigate('#/login');
        return;
      }
      showToast(err.message || 'Failed to load tasks.', 'error');
    }
  }

  function resetAllFilters() {
    state.filters.search = '';
    state.filters.priority = 'All';
    state.filters.category = 'All';
    state.filters.status = 'All';
    container.querySelector('#task-search-input').value = '';
    container.querySelector('#filter-priority').value = 'All';
    container.querySelector('#filter-status').value = 'All';
    refreshTasks();
  }

  async function handleToggleComplete(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;

    const nextCompleted = !task.completed;
    try {
      const res = await api.tasks.update(taskId, { completed: nextCompleted });
      state.stats = res.stats;
      showToast(
        nextCompleted ? 'Task marked as completed!' : 'Task moved back to pending.',
        'success'
      );
      await refreshTasks();
    } catch (err) {
      showToast(err.message || 'Could not update task.', 'error');
    }
  }

  function handleDeleteTask(task) {
    confirmDialog({
      title: 'Delete Task',
      message: `Are you sure you want to delete "${task.title}"? This action cannot be undone.`,
      confirmText: 'Delete Task',
      onConfirm: async () => {
        try {
          await api.tasks.remove(task.id);
          showToast('Task deleted.', 'success');
          await refreshTasks();
        } catch (err) {
          showToast(err.message || 'Failed to delete task.', 'error');
          throw err;
        }
      },
    });
  }

  function openTaskModal(task = null) {
    const isEdit = Boolean(task);
    const presetCat = state.filters.category !== 'All' ? state.filters.category : 'Work';

    openModal(isEdit ? 'Edit Task' : 'Create New Task', buildTaskModalHtml(task, presetCat), (root) => {
      const form = root.querySelector('#task-modal-form');
      const saveBtn = root.querySelector('#task-save-btn');
      root.querySelector('#task-cancel-btn').addEventListener('click', closeModal);
      form.title.focus();

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        form.querySelectorAll('.field-error').forEach((el) => (el.textContent = ''));
        form.querySelectorAll('.form-input, .form-select, .form-textarea').forEach((el) =>
          el.classList.remove('input-error')
        );

        const payload = {
          title: form.title.value.trim(),
          description: form.description.value.trim(),
          dueDate: form.dueDate.value,
          priority: form.priority.value,
          category: form.category.value,
        };

        const errors = {};
        if (!payload.title) {
          errors.title = 'Task title is required.';
        }
        if (!payload.dueDate) {
          errors.dueDate = 'Please select a due date.';
        }

        if (Object.keys(errors).length > 0) {
          Object.entries(errors).forEach(([field, msg]) => {
            const errEl = form.querySelector(`[data-error-for="${field}"]`);
            const inputEl = form.querySelector(`[name="${field}"]`);
            if (errEl) errEl.textContent = msg;
            if (inputEl) inputEl.classList.add('input-error');
          });
          return;
        }

        saveBtn.disabled = true;
        saveBtn.innerHTML = `<span class="spinner spinner-dark" style="width:16px;height:16px;"></span> Saving...`;

        try {
          if (isEdit) {
            await api.tasks.update(task.id, payload);
            showToast('Task updated successfully!', 'success');
          } else {
            await api.tasks.create(payload);
            showToast('Task added to your workspace!', 'success');
          }
          closeModal();
          await refreshTasks();
        } catch (err) {
          if (err instanceof ApiError && err.fields) {
            Object.entries(err.fields).forEach(([field, msg]) => {
              const errEl = form.querySelector(`[data-error-for="${field}"]`);
              const inputEl = form.querySelector(`[name="${field}"]`);
              if (errEl) errEl.textContent = msg;
              if (inputEl) inputEl.classList.add('input-error');
            });
          }
          showToast(err.message || 'Unable to save task.', 'error');
          saveBtn.disabled = false;
          saveBtn.textContent = isEdit ? 'Save Changes' : 'Add Task';
        }
      });
    });
  }

  // Wire toolbar & buttons
  container.querySelector('#open-add-task-btn').addEventListener('click', () => openTaskModal(null));
  container.querySelector('#quick-add-btn').addEventListener('click', () => openTaskModal(null));
  container.querySelector('#reset-filters-btn').addEventListener('click', resetAllFilters);

  container.querySelector('#task-search-input').addEventListener('input', (e) => {
    state.filters.search = e.target.value;
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => refreshTasks(), 180);
  });

  container.querySelector('#filter-priority').addEventListener('change', (e) => {
    state.filters.priority = e.target.value;
    refreshTasks();
  });

  container.querySelector('#filter-status').addEventListener('change', (e) => {
    state.filters.status = e.target.value;
    refreshTasks();
  });

  container.querySelector('#sort-by').addEventListener('change', (e) => {
    state.filters.sortBy = e.target.value;
    refreshTasks();
  });

  const sortOrderBtn = container.querySelector('#sort-order-btn');
  sortOrderBtn.addEventListener('click', () => {
    state.filters.sortOrder = state.filters.sortOrder === 'asc' ? 'desc' : 'asc';
    sortOrderBtn.textContent = state.filters.sortOrder === 'asc' ? 'Asc ↑' : 'Desc ↓';
    refreshTasks();
  });

  container.querySelector('#footer-contact-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    navigate('#/contact');
  });

  await refreshTasks();

  if (focusSection) {
    const target = container.querySelector(`#${focusSection}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}
