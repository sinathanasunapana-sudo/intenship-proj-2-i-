const config = require('./src/config');
const { startServer } = require('./src/app');

startServer(config.PORT, config.HOST)
  .then((server) => {
    const addr = server.address();
    console.log(`TaskBuddy server running at http://${addr.address}:${addr.port}`);
  })
  .catch((err) => {
    console.error('Failed to start TaskBuddy server:', err);
    process.exit(1);
  });
