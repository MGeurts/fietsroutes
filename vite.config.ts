import { combineTourismSnapshots, parseTourismSnapshot } from "./src/domain/tourism.ts";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { readFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
const tourismSources = [
  { name: "Vlaanderen", file: "toerisme-be-vlaanderen.json" },
  { name: "Nederlands Limburg", file: "toerisme-nl-limburg.json" },
].map((source) => ({
  name: source.name,
  snapshot: parseTourismSnapshot(
    JSON.parse(readFileSync(new URL("./public/data/" + source.file, import.meta.url), "utf8")),
  ),
}));
const tourism = combineTourismSnapshots(tourismSources.map((source) => source.snapshot));

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __TOURISM_METADATA__: JSON.stringify({
      count: tourism.places.length,
      fetchedAt: tourism.fetchedAt,
      sources: tourismSources.map((source) => ({
        name: source.name,
        count: source.snapshot.places.length,
        fetchedAt: source.snapshot.fetchedAt,
      })),
    }),
  },
  root: "web",
  publicDir: "../public",
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    // Keep the stable map libraries independently cacheable across UI updates.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: "map-vendor", test: /node_modules[\\/]leaflet[\\/]/ }],
        },
      },
    },
  },
  test: { root: ".", include: ["tests/**/*.test.{ts,tsx}"] },
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      strategies: "injectManifest",
      srcDir: "../src",
      filename: "sw.js",
      injectRegister: false,
      manifest: {
        name: "Fietsroutes Vlaanderen",
        short_name: "Fietsroutes",
        lang: "nl-BE",
        description: "Plan en fiets langs de officiële Vlaamse fietsknooppunten.",
        theme_color: "#073b32",
        background_color: "#f3f6f5",
        display: "standalone",
        icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
      },
      injectManifest: {
        // PWA 2 still emits the legacy Rollup option for its separate SW build.
        // Preserve a single-file worker using Vite 8/Rolldown's supported option.
        buildPlugins: {
          vite: [
            {
              name: "service-worker-single-file",
              config(config) {
                const output = config.build?.rollupOptions?.output;
                if (output && !Array.isArray(output)) {
                  delete output.inlineDynamicImports;
                  output.codeSplitting = false;
                }
              },
            },
          ],
        },
        globPatterns: ["**/*.{js,css,html,svg,json}"],
        maximumFileSizeToCacheInBytes: 20000000,
      },
    }),
  ],
});
