import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const backendUrl = process.env.BACKEND_URL || "http://127.0.0.1:8000";

// https://vite.dev/config/
const proxiedPaths = [
  "/csrf/",
  "/api-token-auth/",
  "/device-auth/",
  "/device-logout/",
  "/users/",
  "/my-color/",
  ...["beer", "wine", "cider"].flatMap((kind) => [
    `/${kind}s/`,
    `/${kind}s_with_ratings/`,
    `/${kind}s_with_average_ratings/`,
    `/rate_${kind}/`,
    `/unseen_${kind}_ratings/`,
  ]),
];

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    proxy: Object.fromEntries(
      proxiedPaths.map((path) => [
        path,
        { target: backendUrl, changeOrigin: true },
      ]),
    ),
  },
});
