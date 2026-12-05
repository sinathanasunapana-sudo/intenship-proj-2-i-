const path = require('node:path');

const ROOT_DIR = path.resolve(__dirname, '..');

module.exports = {
  PORT: Number(process.env.PORT) || 3000,
  HOST: process.env.HOST || '127.0.0.1',
  ROOT_DIR,
  PUBLIC_DIR: path.join(ROOT_DIR, 'public'),
  DATA_DIR: path.join(ROOT_DIR, 'data'),
  DB_PATH: process.env.DB_PATH || path.join(ROOT_DIR, 'data', 'taskbuddy.db'),
  SESSION_COOKIE_NAME: 'tb_session',
  SESSION_TTL_MS: 7 * 24 * 60 * 60 * 1000, // 7 days
  MAX_BODY_BYTES: 1024 * 64, // 64 KB
  CATEGORIES: ['Personal', 'Work', 'Study', 'Other'],
  PRIORITIES: ['High', 'Medium', 'Low'],
  OWNER: {
    name: 'Sivakumar S',
    email: 'sivakumar130207@gmail.com',
  },
};
