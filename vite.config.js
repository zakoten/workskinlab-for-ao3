// Vite is only here to bundle CodeMirror and parse5 into static files.
import { defineConfig } from "vite";

const repository = process.env.GITHUB_REPOSITORY
  ? `https://github.com/${process.env.GITHUB_REPOSITORY}`
  : ""; // No repository yet: the page shows no link to it.

export default defineConfig({
  // Relative URLs, so the site works under any path.
  base: "./",
  define: { __REPOSITORY__: JSON.stringify(repository) },
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 1200,
    rolldownOptions: { input: ["index.html", "privacy.html"] },
  },
});
