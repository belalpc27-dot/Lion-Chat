module.exports = {
  apps: [
    {
      name: 'lion-chat',
      script: 'dist/server.cjs',
      cwd: __dirname + '/..',
      instances: 1, // Keep 1 instance while using built-in SQLite + in-memory WebSocket room state
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '8G', // Safe headroom on Oracle Cloud A1 (24 GB RAM)
      node_args: '--max-old-space-size=6144',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
    },
  ],
};
