const config = require('./config');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates user registration input.
 */
function validateRegistration(body) {
  const errors = {};
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (name.length < 2 || name.length > 60) {
    errors.name = 'Full name must be between 2 and 60 characters.';
  }

  if (!EMAIL_REGEX.test(email) || email.length > 120) {
    errors.email = 'Please enter a valid email address.';
  }

  if (password.length < 8 || password.length > 128) {
    errors.password = 'Password must be at least 8 characters long.';
  } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.password = 'Password must include at least one letter and one number.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: { name, email, password },
  };
}

/**
 * Validates login input.
 */
function validateLogin(body) {
  const errors = {};
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!password) {
    errors.password = 'Password is required.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: { email, password },
  };
}

/**
 * Validates task creation or full update payload.
 */
function validateTaskInput(body, { partial = false } = {}) {
  const errors = {};
  const data = {};

  if (!partial || body?.title !== undefined) {
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    if (title.length < 1 || title.length > 120) {
      errors.title = 'Task title must be between 1 and 120 characters.';
    } else {
      data.title = title;
    }
  }

  if (!partial || body?.description !== undefined) {
    const description = typeof body?.description === 'string' ? body.description.trim() : '';
    if (description.length > 1000) {
      errors.description = 'Description cannot exceed 1000 characters.';
    } else {
      data.description = description;
    }
  }

  if (!partial || body?.dueDate !== undefined) {
    const dueDate = typeof body?.dueDate === 'string' ? body.dueDate.trim() : '';
    if (!DATE_REGEX.test(dueDate) || Number.isNaN(Date.parse(`${dueDate}T00:00:00Z`))) {
      errors.dueDate = 'Please select a valid due date (YYYY-MM-DD).';
    } else {
      data.dueDate = dueDate;
    }
  }

  if (!partial || body?.priority !== undefined) {
    const priority = typeof body?.priority === 'string' ? body.priority.trim() : '';
    if (!config.PRIORITIES.includes(priority)) {
      errors.priority = `Priority must be one of: ${config.PRIORITIES.join(', ')}.`;
    } else {
      data.priority = priority;
    }
  }

  if (!partial || body?.category !== undefined) {
    const category = typeof body?.category === 'string' ? body.category.trim() : '';
    if (!config.CATEGORIES.includes(category)) {
      errors.category = `Category must be one of: ${config.CATEGORIES.join(', ')}.`;
    } else {
      data.category = category;
    }
  }

  if (body?.completed !== undefined) {
    if (typeof body.completed !== 'boolean') {
      errors.completed = 'Completed must be a boolean value.';
    } else {
      data.completed = body.completed;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data,
  };
}

module.exports = {
  validateRegistration,
  validateLogin,
  validateTaskInput,
};
