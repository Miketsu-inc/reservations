import createBaseConfig from "../../vite.config.js";

export default createBaseConfig({
  root: import.meta.dirname,
  resolve: {
    alias: {
      "@reservations/tango/api": "/src/api",
    },
  },
});
