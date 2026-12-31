import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";

/** @type {import('vite').UserConfig} */
const createBaseConfig = (additionalConfig) =>
  defineConfig(({ mode }) => {
    return {
      envDir: path.resolve(import.meta.dirname, ".."),
      publicDir: path.resolve(import.meta.dirname, "public"),
      plugins: [
        tanstackRouter({
          target: "react",
          quoteStyle: "double",
          semicolons: true,
          disableTypes: true,
          autoCodeSplitting: true,
          codeSplittingOptions: {
            // Error components stay in the main bundle, so they still show when
            // the connection is lost.
            defaultBehavior: [["component"]],
          },
        }),
        react(),
        babel({
          presets: [reactCompilerPreset()],
        }),
        tailwindcss(),
      ],
      server:
        mode === "production"
          ? {}
          : {
              host: "127.0.0.1",
              proxy: {
                "/api": {
                  target: "http://127.0.0.1:8080/",
                  changeOrigin: true,
                  secure: false,
                },
              },
              allowedHosts: [".reservations.miketsu.com"],
            },
      build: {
        rolldownOptions: {
          output: {
            // One file for the code every page needs, about 30 small ones otherwise.
            // Makes first visits about 0.2s faster on slow connections.
            codeSplitting: { groups: [{ name: "main", tags: ["$initial"] }] },
          },
        },
      },
      ...additionalConfig,
    };
  });

export default createBaseConfig;
