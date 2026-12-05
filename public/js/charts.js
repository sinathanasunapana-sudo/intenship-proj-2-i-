import { CATEGORIES, PRIORITIES } from './state.js';
import { escapeHtml } from './ui.js';

export function renderCompletionDonut(stats) {
  const pct = stats.completionPercentage || 0;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  return `
    <div class="donut-wrap">
      <div class="donut-svg-box">
        <svg viewBox="0 0 140 140" width="148" height="148" aria-label="Task completion chart">
          <defs>
            <linearGradient id="tbYellowGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fde047" />
              <stop offset="100%" stop-color="#eab308" />
            </linearGradient>
          </defs>
          <circle
            cx="70"
            cy="70"
            r="${radius}"
            fill="none"
            stroke="rgba(255, 255, 255, 0.1)"
            stroke-width="14"
          />
          <circle
            cx="70"
            cy="70"
            r="${radius}"
            fill="none"
            stroke="url(#tbYellowGrad)"
            stroke-width="14"
            stroke-linecap="round"
            stroke-dasharray="${circumference.toFixed(2)}"
            stroke-dashoffset="${dashOffset.toFixed(2)}"
            transform="rotate(-90 70 70)"
            style="transition: stroke-dashoffset 0.6s cubic-bezier(0.22, 1, 0.36, 1);"
          />
        </svg>
        <div class="donut-center-label">
          <span class="donut-pct">${pct}%</span>
          <span class="donut-sub">Completed</span>
        </div>
      </div>

      <div class="donut-legend">
        <div class="legend-item">
          <span class="legend-left">
            <span class="legend-dot" style="background: var(--yellow-400);"></span>
            Completed
          </span>
          <strong>${stats.completed}</strong>
        </div>
        <div class="legend-item">
          <span class="legend-left">
            <span class="legend-dot" style="background: rgba(255,255,255,0.28);"></span>
            Pending
          </span>
          <strong>${stats.pending}</strong>
        </div>
        <div class="legend-item">
          <span class="legend-left">
            <span class="legend-dot" style="background: var(--danger);"></span>
            Overdue
          </span>
          <strong>${stats.overdue}</strong>
        </div>
      </div>
    </div>
  `;
}

export function renderCategoryTracker(stats) {
  const byCategory = stats.byCategory || {};
  return `
    <div class="progress-bars-list">
      ${CATEGORIES.map((cat) => {
        const entry = byCategory[cat] || { total: 0, completed: 0 };
        const pct = entry.total > 0 ? Math.round((entry.completed / entry.total) * 100) : 0;
        return `
          <div class="progress-bar-row">
            <div class="progress-bar-meta">
              <span>${escapeHtml(cat)}</span>
              <span style="color: var(--yellow-400);">${entry.completed}/${entry.total} (${pct}%)</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width: ${pct}%;"></div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

export function renderPriorityTracker(stats) {
  const byPriority = stats.byPriority || {};
  const colors = {
    High: '#ef4444',
    Medium: '#f59e0b',
    Low: '#22c55e',
  };

  return `
    <div class="progress-bars-list">
      ${PRIORITIES.map((prio) => {
        const entry = byPriority[prio] || { total: 0, completed: 0, pending: 0 };
        const pct = stats.total > 0 ? Math.round((entry.total / stats.total) * 100) : 0;
        return `
          <div class="progress-bar-row">
            <div class="progress-bar-meta">
              <span>${escapeHtml(prio)} Priority</span>
              <span style="color: var(--text-light-muted);">${entry.total} total (${entry.pending} left)</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width: ${pct}%; background: ${colors[prio]};"></div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}
