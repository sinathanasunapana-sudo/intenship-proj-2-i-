import { api, ApiError } from '../api.js';
import { state } from '../state.js';
import { attachPasswordToggles, escapeHtml, icons, showToast } from '../ui.js';

export function renderAuthView(container, mode, navigate) {
  const isSignup = mode === 'signup';

  container.innerHTML = `
    <div class="auth-wrapper view-enter">
      <div class="auth-shell">
        <aside class="auth-visual-panel">
          <div>
            <a href="#/" class="brand" id="auth-brand-link" style="margin-bottom: 18px; display: inline-flex;">
              <img src="/assets/taskbuddy-logo.jpg" alt="TaskBuddy Logo" class="brand-logo" />
              <span>Task<span class="brand-accent">Buddy</span></span>
            </a>
            <h2 style="font-size: 1.55rem; font-weight: 800; color: var(--white); line-height: 1.25;">
              ${isSignup ? 'Build unstoppable daily momentum.' : 'Welcome back to your focus hub.'}
            </h2>
            <p style="color: var(--text-light-muted); font-size: 0.92rem; margin-top: 8px;">
              ${
                isSignup
                  ? 'Create your private TaskBuddy workspace to organize tasks, track deadlines, and visualize progress.'
                  : 'Sign in to review today’s priorities, update progress, and keep every category on track.'
              }
            </p>
          </div>

          <img
            src="/assets/auth-illustration.jpg"
            alt="TaskBuddy productivity workspace visual"
            class="auth-illustration"
          />

          <div class="auth-highlights">
            <div class="auth-highlight-item">
              <span class="auth-highlight-dot"></span>
              <span>Encrypted password storage &amp; protected sessions</span>
            </div>
            <div class="auth-highlight-item">
              <span class="auth-highlight-dot"></span>
              <span>Priority levels, categories &amp; overdue alerts</span>
            </div>
            <div class="auth-highlight-item">
              <span class="auth-highlight-dot"></span>
              <span>Real-time completion charts &amp; persistent storage</span>
            </div>
          </div>
        </aside>

        <section class="auth-form-panel">
          <h1 class="auth-heading">${isSignup ? 'Create your account' : 'Sign in to TaskBuddy'}</h1>
          <p class="auth-subheading">
            ${
              isSignup
                ? 'Start organizing your tasks in under a minute.'
                : 'Enter your registered email and password to continue.'
            }
          </p>

          <div id="auth-form-alert" class="auth-alert hidden" role="alert"></div>

          <form id="auth-form" class="auth-form" novalidate>
            ${
              isSignup
                ? `
              <div class="form-group">
                <label class="form-label" for="auth-name">Full Name</label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  class="form-input"
                  placeholder="Enter your full name"
                  autocomplete="name"
                  required
                />
                <div class="field-error" data-error-for="name"></div>
              </div>
            `
                : ''
            }

            <div class="form-group">
              <label class="form-label" for="auth-email">Email Address</label>
              <input
                id="auth-email"
                name="email"
                type="email"
                class="form-input"
                placeholder="you@example.com"
                autocomplete="email"
                required
              />
              <div class="field-error" data-error-for="email"></div>
            </div>

            <div class="form-group">
              <label class="form-label" for="auth-password">Password</label>
              <div class="password-field">
                <input
                  id="auth-password"
                  name="password"
                  type="password"
                  class="form-input"
                  placeholder="${isSignup ? 'At least 8 chars, letter & number' : 'Enter your password'}"
                  autocomplete="${isSignup ? 'new-password' : 'current-password'}"
                  required
                />
                <button
                  type="button"
                  class="password-toggle"
                  data-toggle-password="auth-password"
                  aria-label="Show password"
                >
                  ${icons.eye}
                </button>
              </div>
              ${
                isSignup
                  ? '<span class="form-hint">Minimum 8 characters, including at least one letter and one number.</span>'
                  : ''
              }
              <div class="field-error" data-error-for="password"></div>
            </div>

            ${
              isSignup
                ? `
              <div class="form-group">
                <label class="form-label" for="auth-confirm-password">Confirm Password</label>
                <div class="password-field">
                  <input
                    id="auth-confirm-password"
                    name="confirmPassword"
                    type="password"
                    class="form-input"
                    placeholder="Re-enter your password"
                    autocomplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    class="password-toggle"
                    data-toggle-password="auth-confirm-password"
                    aria-label="Show password"
                  >
                    ${icons.eye}
                  </button>
                </div>
                <div class="field-error" data-error-for="confirmPassword"></div>
              </div>
            `
                : ''
            }

            <button type="submit" class="btn btn-primary" id="auth-submit-btn" style="width: 100%; margin-top: 6px;">
              <span>${isSignup ? 'Create Account' : 'Sign In'}</span>
              ${icons.arrowRight}
            </button>
          </form>

          <p class="auth-switch">
            ${
              isSignup
                ? 'Already have an account? <a href="#/login" id="switch-auth-link">Sign In</a>'
                : 'New to TaskBuddy? <a href="#/signup" id="switch-auth-link">Create an Account</a>'
            }
          </p>
        </section>
      </div>
    </div>
  `;

  attachPasswordToggles(container);

  container.querySelector('#auth-brand-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    navigate('#/');
  });

  container.querySelector('#switch-auth-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    navigate(isSignup ? '#/login' : '#/signup');
  });

  const form = container.querySelector('#auth-form');
  const alertBox = container.querySelector('#auth-form-alert');
  const submitBtn = container.querySelector('#auth-submit-btn');

  const clearErrors = () => {
    alertBox.classList.add('hidden');
    alertBox.textContent = '';
    form.querySelectorAll('.field-error').forEach((el) => (el.textContent = ''));
    form.querySelectorAll('.form-input').forEach((el) => el.classList.remove('input-error'));
  };

  const setFieldError = (field, message) => {
    const errEl = form.querySelector(`[data-error-for="${field}"]`);
    const inputEl = form.querySelector(`[name="${field}"]`);
    if (errEl) errEl.textContent = message;
    if (inputEl) inputEl.classList.add('input-error');
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors();

    const email = form.email.value.trim().toLowerCase();
    const password = form.password.value;
    const errors = {};

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (isSignup) {
      const name = form.name.value.trim();
      const confirmPassword = form.confirmPassword.value;

      if (name.length < 2 || name.length > 60) {
        errors.name = 'Full name must be between 2 and 60 characters.';
      }
      if (password.length < 8) {
        errors.password = 'Password must be at least 8 characters long.';
      } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        errors.password = 'Password must include at least one letter and one number.';
      }
      if (password !== confirmPassword) {
        errors.confirmPassword = 'Passwords do not match.';
      }
    } else if (!password) {
      errors.password = 'Please enter your password.';
    }

    if (Object.keys(errors).length > 0) {
      Object.entries(errors).forEach(([field, msg]) => setFieldError(field, msg));
      return;
    }

    submitBtn.disabled = true;
    const originalHtml = submitBtn.innerHTML;
    submitBtn.innerHTML = `<span class="spinner spinner-dark"></span><span>${
      isSignup ? 'Creating Account...' : 'Signing In...'
    }</span>`;

    try {
      const res = isSignup
        ? await api.auth.register({ name: form.name.value.trim(), email, password })
        : await api.auth.login({ email, password });

      state.user = res.user;
      showToast(
        isSignup
          ? `Welcome to TaskBuddy, ${res.user.name}!`
          : `Welcome back, ${res.user.name}!`,
        'success'
      );
      navigate('#/dashboard');
    } catch (err) {
      if (err instanceof ApiError && err.fields && Object.keys(err.fields).length > 0) {
        Object.entries(err.fields).forEach(([field, msg]) => setFieldError(field, msg));
      }
      alertBox.textContent = err.message || 'Authentication failed. Please try again.';
      alertBox.classList.remove('hidden');
      showToast(err.message || 'Authentication failed.', 'error');
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalHtml;
    }
  });
}
