import { OWNER, state } from '../state.js';
import { escapeHtml, icons, showToast } from '../ui.js';

export function renderLandingView(container, navigate, { scrollToContact = false } = {}) {
  const isLoggedIn = Boolean(state.user);

  container.innerHTML = `
    <div class="view-enter">
      <!-- Hero Section -->
      <section class="hero-section">
        <div class="container">
          <div class="hero-card">
            <div>
              <div class="hero-eyebrow">
                ${icons.clock}
                <span>Productivity &amp; Time Management Reimagined</span>
              </div>
              <h1 class="hero-title">
                Master Your Day with <span>TaskBuddy</span>
              </h1>
              <p class="hero-subtitle">
                Organize priorities, categorize every goal, track live completion analytics, and conquer deadlines inside a sleek high-contrast yellow &amp; black workspace.
              </p>
              <div class="hero-cta">
                ${
                  isLoggedIn
                    ? `<button type="button" class="btn btn-primary" data-nav="#/dashboard">
                        <span>Open Dashboard</span>
                        ${icons.arrowRight}
                      </button>`
                    : `<button type="button" class="btn btn-primary" data-nav="#/signup">
                        <span>Create Free Account</span>
                        ${icons.arrowRight}
                      </button>
                      <button type="button" class="btn btn-ghost" data-nav="#/login">
                        <span>Log In</span>
                      </button>`
                }
                <a href="#contact-section" class="btn btn-dark" id="hero-contact-btn">
                  <span>Contact Owner</span>
                </a>
              </div>
              <div class="hero-metrics">
                <div>
                  <div class="hero-metric-val">4 Categories</div>
                  <div class="hero-metric-label">Personal, Work, Study, Other</div>
                </div>
                <div>
                  <div class="hero-metric-val">Live Charts</div>
                  <div class="hero-metric-label">Donut &amp; Progress Bars</div>
                </div>
                <div>
                  <div class="hero-metric-val">Persistent DB</div>
                  <div class="hero-metric-label">Secure Multi-User Auth</div>
                </div>
              </div>
            </div>

            <div class="hero-visual">
              <div class="hero-image-frame">
                <img
                  src="/assets/hero-illustration.jpg"
                  alt="TaskBuddy productivity workspace illustration"
                  loading="eager"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Features Section -->
      <section class="section-band" id="features-section">
        <div class="container">
          <div class="section-header">
            <span class="section-tag">Core Capabilities</span>
            <h2 class="section-title">Everything You Need to Stay Ahead</h2>
            <p class="section-desc">
              Designed for focus, clarity, and speed across desktop and mobile devices.
            </p>
          </div>

          <div class="features-grid">
            <article class="feature-card">
              <div class="feature-icon">${icons.layers}</div>
              <h3>Smart Task Management</h3>
              <p>Create, edit, complete, and organize tasks with due dates, descriptions, priority levels, and instant deletion confirmation.</p>
            </article>

            <article class="feature-card">
              <div class="feature-icon">${icons.chart}</div>
              <h3>Visual Progress Tracker</h3>
              <p>Monitor total, completed, pending, and overdue tasks alongside live SVG donut charts and category progress bars.</p>
            </article>

            <article class="feature-card">
              <div class="feature-icon">${icons.clock}</div>
              <h3>Instant Search &amp; Filters</h3>
              <p>Filter tasks by priority, category, or completion state, search keywords in real time, and sort by due date or priority.</p>
            </article>

            <article class="feature-card">
              <div class="feature-icon">${icons.shield}</div>
              <h3>Real Account Security</h3>
              <p>Built with salted scrypt password hashing, HttpOnly session cookies, and SQLite persistence protecting every user's workspace.</p>
            </article>
          </div>
        </div>
      </section>

      <!-- Contact Section -->
      <section class="section-band" id="contact-section">
        <div class="container">
          <div class="contact-card">
            <div>
              <span class="badge badge-yellow" style="margin-bottom: 14px;">Get In Touch</span>
              <h2 style="font-size: clamp(1.6rem, 2.8vw, 2.15rem); font-weight: 800; color: var(--white); margin-bottom: 12px;">
                Built &amp; Maintained by ${escapeHtml(OWNER.name)}
              </h2>
              <p style="color: var(--text-light-muted); max-width: 480px; margin-bottom: 22px;">
                Have questions, feedback, or suggestions about TaskBuddy? Reach out directly using the verified contact details below.
              </p>
              <div class="contact-actions">
                <a href="mailto:${escapeHtml(OWNER.email)}" class="btn btn-primary">
                  ${icons.mail}
                  <span>Send an Email</span>
                </a>
                <button type="button" class="btn btn-ghost" id="copy-email-btn">
                  ${icons.copy}
                  <span>Copy Email</span>
                </button>
              </div>
            </div>

            <div class="contact-info-box">
              <div class="owner-profile-header">
                <img
                  src="/assets/owner-photo.jpg"
                  alt="${escapeHtml(OWNER.name)}"
                  class="owner-photo"
                />
                <div>
                  <div class="contact-label">Owner Name</div>
                  <div class="contact-value" style="font-size: 1.22rem; margin-top: 2px;">${escapeHtml(OWNER.name)}</div>
                </div>
              </div>

              <div class="contact-row">
                <div class="contact-icon-wrap">${icons.mail}</div>
                <div>
                  <div class="contact-label">Contact Email</div>
                  <div class="contact-value">
                    <a href="mailto:${escapeHtml(OWNER.email)}" style="color: var(--yellow-400);">
                      ${escapeHtml(OWNER.email)}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Footer -->
      <footer class="site-footer">
        <div class="container footer-inner">
          <div style="display:flex; align-items:center; gap:10px;">
            <img src="/assets/taskbuddy-logo.jpg" alt="TaskBuddy Logo" class="brand-logo" style="width:30px;height:30px;" />
            <span><strong style="color:var(--white);">TaskBuddy</strong> — Productivity &amp; Task Management</span>
          </div>
          <div>
            Owner: <span class="footer-owner">${escapeHtml(OWNER.name)}</span>
            &bull;
            <a href="mailto:${escapeHtml(OWNER.email)}" style="color: var(--text-light);">${escapeHtml(OWNER.email)}</a>
          </div>
        </div>
      </footer>
    </div>
  `;

  container.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.getAttribute('data-nav')));
  });

  const heroContactBtn = container.querySelector('#hero-contact-btn');
  if (heroContactBtn) {
    heroContactBtn.addEventListener('click', (e) => {
      e.preventDefault();
      container.querySelector('#contact-section')?.scrollIntoView({ behavior: 'smooth' });
    });
  }

  const copyBtn = container.querySelector('#copy-email-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(OWNER.email);
        showToast(`Copied ${OWNER.email} to clipboard.`, 'success');
      } catch {
        showToast(`Contact email: ${OWNER.email}`, 'info');
      }
    });
  }

  if (scrollToContact) {
    requestAnimationFrame(() => {
      container.querySelector('#contact-section')?.scrollIntoView({ behavior: 'smooth' });
    });
  }
}
