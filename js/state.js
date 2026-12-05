export const CATEGORIES = ['Personal', 'Work', 'Study', 'Other'];
export const PRIORITIES = ['High', 'Medium', 'Low'];

export const OWNER = {
  name: 'Sivakumar S',
  email: 'sivakumar130207@gmail.com',
};

export const state = {
  user: null,
  authChecked: false,
  tasks: [],
  stats: {
    total: 0,
    completed: 0,
    pending: 0,
    overdue: 0,
    completionPercentage: 0,
    byCategory: {
      Personal: { total: 0, completed: 0, pending: 0 },
      Work: { total: 0, completed: 0, pending: 0 },
      Study: { total: 0, completed: 0, pending: 0 },
      Other: { total: 0, completed: 0, pending: 0 },
    },
    byPriority: {
      High: { total: 0, completed: 0, pending: 0 },
      Medium: { total: 0, completed: 0, pending: 0 },
      Low: { total: 0, completed: 0, pending: 0 },
    },
  },
  filters: {
    search: '',
    priority: 'All',
    category: 'All',
    status: 'All',
    sortBy: 'dueDate',
    sortOrder: 'asc',
  },
};

export function resetUserState() {
  state.user = null;
  state.tasks = [];
  state.filters = {
    search: '',
    priority: 'All',
    category: 'All',
    status: 'All',
    sortBy: 'dueDate',
    sortOrder: 'asc',
  };
}
