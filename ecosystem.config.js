module.exports = {
  apps: [
    {
      name: "santa",
      cwd: __dirname,
      script: "node_modules/next/dist/bin/next",
      // Localhost only: all traffic comes through nginx
      args: "start -H 127.0.0.1 -p 3090",
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      max_memory_restart: "450M",
      kill_timeout: 5000,
      env: { NODE_ENV: "production", PORT: 3090 },
    },
    {
      name: "santa-worker",
      cwd: __dirname,
      script: "node_modules/tsx/dist/cli.mjs",
      args: "--env-file=.env src/worker/index.ts",
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      max_memory_restart: "400M",
      kill_timeout: 30000,
      env: { NODE_ENV: "production" },
    },
  ],
};
