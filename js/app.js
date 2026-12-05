import { api } from './api.js?v=2';
import { resetUserState, state } from './state.js?v=2';
import {
  escapeHtml,
  hideGlobalLoader,
  icons,
  showGlobalLoader,
  showToast,
} from './ui.js?v=2';
import { renderLandingView } from './views/landingView.js?v=2';
import { renderAuthView } from './views/authView.js?v=2';
import { renderDashboardView } from './views/dashboardView.js?v=2';

const navbarEl = document.getElementById('navbar');
const mainEl = document.getElementById('main-content');

function getRoute() {
  const hash = window.location.hash || '#/';
  return hash.startsWith('#') ? hash : `#${hash}`;
}

function navigate(hash) {
  if (window.location.hash === hash) {
    renderCurrentRoute();
  } else {
    window.location.hash = hash;
  }
}

function getInitials(name) {
  if (!name) return 'TB';
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

function renderNavbar(currentRoute) {
  const user = state.user;

  const navLinksHtml = user
    ? `
      <a href="#/dashboard" class="nav-link ${currentRoute === '#/dashboard' ? 'active' : ''}">Dashboard</a>
      <a href="#/tasks" class="nav-link ${currentRoute === '#/tasks' ? 'active' : ''}">Tasks</a>
      <a href="#/progress" class="nav-link ${currentRoute === '#/progress' ? 'active' : ''}">Progress</a>
      <a href="#/categories" class="nav-link ${currentRoute === '#/categories' ? 'active' : ''}">Categories</a>
      <a href="#/contact" class="nav-link ${currentRoute === '#/contact' ? 'active' : ''}">Contact</a>
    `
    : `
      <a href="#/" class="nav-link ${currentRoute === '#/' ? 'active' : ''}">Home</a>
      <a href="#/contact" class="nav-link ${currentRoute === '#/contact' ? 'active' : ''}">Contact</a>
    `;

  const navActionsHtml = user
    ? `
      <div class="user-pill">
        <span class="user-avatar">${escapeHtml(getInitials(user.name))}</span>
        <span>${escapeHtml(user.name)}</span>
      </div>
      <button type="button" class="btn btn-sm btn-ghost" id="logout-btn">
        ${icons.logout}
        <span>Logout</span>
      </button>
    `
    : `
      <a href="#/login" class="btn btn-sm btn-ghost">Log In</a>
      <a href="#/signup" class="btn btn-sm btn-primary">Sign Up</a>
    `;

  navbarEl.innerHTML = `
    <div class="container nav-inner">
      <a href="${user ? '#/dashboard' : '#/'}" class="brand">
        <img src="/assets/taskbuddy-logo.jpg" alt="TaskBuddy Logo" class="brand-logo" />
        <span>Task<span class="brand-accent">Buddy</span></span>
      </a>

      <nav class="nav-links" aria-label="Primary navigation">
        ${navLinksHtml}
      </nav>

      <div class="nav-actions">
        ${navActionsHtml}
      </div>

      <button type="button" class="nav-toggle" id="nav-toggle-btn" aria-label="Toggle menu" aria-expanded="false">
        ${icons.menu}
      </button>
    </div>

    <div class="mobile-menu" id="mobile-menu">
      ${navLinksHtml}
      <div style="display:flex; flex-direction:column; gap:8px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.08);">
        ${
          user
            ? `<div style="font-size:0.86rem; color:var(--text-light-muted);">Signed in as <strong style="color:var(--yellow-400);">${escapeHtml(user.name)}</strong></div>
               <button type="button" class="btn btn-sm btn-ghost" id="mobile-logout-btn">${icons.logout}<span>Logout</span></button>`
            : `<a href="#/login" class="btn btn-sm btn-ghost">Log In</a>
               <a href="#/signup" class="btn btn-sm btn-primary">Sign Up</a>`
        }
      </div>
    </div>
  `;

  const mobileMenu = navbarEl.querySelector('#mobile-menu');
  const toggleBtn = navbarEl.querySelector('#nav-toggle-btn');

  toggleBtn.addEventListener('click', () => {
    const isOpen = mobileMenu.classList.toggle('open');
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
    toggleBtn.innerHTML = isOpen ? icons.close : icons.menu;
  });

  navbarEl.querySelectorAll('.mobile-menu a').forEach((link) => {
    link.addEventListener('click', () => {
      mobileMenu.classList.remove('open');
      toggleBtn.setAttribute('aria-expanded', 'false');
      toggleBtn.innerHTML = icons.menu;
    });
  });

  const handleLogout = async () => {
    try {
      await api.auth.logout();
    } catch {
      // Clear local session state even if network call fails
    }
    resetUserState();
    showToast('You have been logged out.', 'info');
    navigate('#/login');
  };

  navbarEl.querySelector('#logout-btn')?.addEventListener('click', handleLogout);
  navbarEl.querySelector('#mobile-logout-btn')?.addEventListener('click', handleLogout);
}

async function renderCurrentRoute() {
  const route = getRoute();
  const protectedRoutes = ['#/dashboard', '#/tasks', '#/progress', '#/categories'];

  if (protectedRoutes.includes(route) && !state.user) {
    showToast('Please sign in to access your TaskBuddy dashboard.', 'info');
    navigate('#/login');
    return;
  }

  if ((route === '#/login' || route === '#/signup') && state.user) {
    navigate('#/dashboard');
    return;
  }

  renderNavbar(route);
  window.scrollTo({ top: 0, behavior: 'instant' });

  if (route === '#/' || route === '#/home') {
    renderLandingView(mainEl, navigate);
  } else if (route === '#/contact') {
    renderLandingView(mainEl, navigate, { scrollToContact: true });
  } else if (route === '#/login') {
    renderAuthView(mainEl, 'login', navigate);
  } else if (route === '#/signup') {
    renderAuthView(mainEl, 'signup', navigate);
  } else if (route === '#/dashboard') {
    await renderDashboardView(mainEl, navigate);
  } else if (route === '#/tasks') {
    await renderDashboardView(mainEl, navigate, { focusSection: 'tasks-section' });
  } else if (route === '#/progress') {
    await renderDashboardView(mainEl, navigate, { focusSection: 'progress-section' });
  } else if (route === '#/categories') {
    await renderDashboardView(mainEl, navigate, { focusSection: 'categories-section' });
  } else {
    renderLandingView(mainEl, navigate);
  }
}

async function bootstrap() {
  showGlobalLoader();
  try {
    const res = await api.auth.session();
    state.user = res.user;
  } catch {
    state.user = null;
  } finally {
    state.authChecked = true;
    hideGlobalLoader();
  }

  window.addEventListener('hashchange', renderCurrentRoute);
  await renderCurrentRoute();
}

bootstrap();
