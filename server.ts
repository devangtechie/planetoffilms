// server.ts
// Plain Node.js Entry Point for PlanetOfFilms Revamp
import "dotenv/config";
if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = process.argv[1]?.includes("dist") ? "production" : "development";
}

import { startServer, createPlainServer } from "./server/http.js";

let cachedServer: any = null;

// Export for serverless environments (Vercel)
export default async function handler(req: any, res: any) {
  if (!cachedServer) {
    const { server } = await createPlainServer({ isProd: true });
    cachedServer = server;
  }
  cachedServer.emit("request", req, res);
}

// Start standalone server when executed directly (Local / VPS / PM2)
if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}
