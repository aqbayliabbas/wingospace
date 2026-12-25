import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

if (process.env["NODE_ENV"] === "development" && existsSync(".env")) loadEnvFile(".env");

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    server: {
      // The leading dot allows any subdomain of vercel.run
      allowedHosts: [".vercel.run"],
    },
  },
});
