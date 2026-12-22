// ecosystem.config.cjs
// PM2 Configuration for PlanetOfFilms.com on Hostinger Node.js Server

module.exports = {
  apps: [
    {
      name: "planetoffilms",
      script: "dist/server.cjs",
      instances: 1, // Single instance required to safely manage atomic writes on database-db.new.json
      autorestart: true,
      watch: false,
      max_memory_restart: "1G",
      env: {
        NODE_ENV: "production",
        PORT: process.env.PORT || 3000,
        HOST: "0.0.0.0",
      },
    },
  ],
};
