const path = require("node:path");
const express = require("express");
const react = require("@vitejs/plugin-react");
const { defineConfig, loadEnv } = require("vite");
const setupHealthEndpoints = require("./plugins/health-check/health-endpoints");
const babelMetadataPlugin = require("./plugins/visual-edits/babel-metadata-plugin");
const setupDevServer = require("./plugins/visual-edits/dev-server-setup");

function createRouteMiddlewarePlugin(name, routes, setupRoutes, onServer) {
  return {
    name,
    apply: "serve",
    configureServer(server) {
      const app = express();
      setupRoutes(app);

      server.middlewares.use((req, res, next) => {
        const pathname = new URL(req.url || "/", "http://localhost").pathname;
        if (routes.has(pathname)) {
          app(req, res, next);
          return;
        }
        next();
      });
      if (onServer) onServer(server);
    },
  };
}

function createVisualEditsPlugin() {
  return createRouteMiddlewarePlugin(
    "gitkeeper-visual-edits",
    new Set(["/ping", "/edit-file"]),
    (app) => {
      const config = setupDevServer({});
      config.setupMiddlewares([], { app });
    },
  );
}

function createHealthCheckPlugin() {
  const status = {
    state: "idle",
    errors: [],
    warnings: [],
    lastCompileTime: null,
    lastSuccessTime: null,
    compileDuration: 0,
    totalCompiles: 0,
    firstCompileTime: null,
  };

  const healthPlugin = {
    getStatus() {
      return {
        ...status,
        isHealthy: status.state === "success",
        errorCount: status.errors.length,
        warningCount: status.warnings.length,
        hasCompiled: status.totalCompiles > 0,
      };
    },
    getSimpleStatus() {
      return {
        state: status.state,
        isHealthy: status.state === "success",
        errorCount: status.errors.length,
        warningCount: status.warnings.length,
      };
    },
  };

  return createRouteMiddlewarePlugin(
    "gitkeeper-health-endpoints",
    new Set([
      "/health",
      "/health/simple",
      "/health/ready",
      "/health/live",
      "/health/errors",
      "/health/stats",
    ]),
    (app) => setupHealthEndpoints({ app }, healthPlugin),
    (server) => {
      const markReady = () => {
        status.state = "success";
      };

      if (server.httpServer.listening) {
        markReady();
      } else {
        server.httpServer.once("listening", markReady);
      }

      server.httpServer.on("error", (error) => {
        status.state = "failed";
        status.errors = [{ message: error.message, stack: error.stack }];
      });
    },
  );
}

module.exports = defineConfig(({ command, mode }) => {
  const isDevServer = command === "serve";
  const env = loadEnv(mode, process.cwd(), "");
  const plugins = react({
    include: /\.[jt]sx?$/,
    babel: {
      plugins: isDevServer ? [babelMetadataPlugin] : [],
    },
  });

  if (isDevServer) {
    plugins.push(createVisualEditsPlugin());
    if (env.ENABLE_HEALTH_CHECK === "true") {
      plugins.push(createHealthCheckPlugin());
    }
  }

  return {
    plugins,
    envPrefix: ["VITE_", "REACT_APP_"],
    esbuild: {
      loader: "jsx",
      include: /src\/.*\.jsx?$/,
      exclude: [],
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "src"),
      },
    },
    server: {
      host: "0.0.0.0",
      port: 3000,
      allowedHosts: [
        "localhost",
        "127.0.0.1",
        ".emergent.sh",
        ".emergentagent.com",
        ".appspot.com",
      ],
      cors: {
        origin: [
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
          /^https:\/\/([a-zA-Z0-9-]+\.)*emergent\.sh$/,
          /^https:\/\/([a-zA-Z0-9-]+\.)*emergentagent\.com$/,
          /^https:\/\/([a-zA-Z0-9-]+\.)*appspot\.com$/,
        ],
      },
      watch: {
        ignored: [
          "**/node_modules/**",
          "**/.git/**",
          "**/build/**",
          "**/dist/**",
          "**/coverage/**",
          "**/public/**",
        ],
      },
    },
    build: {
      outDir: "build",
    },
  };
});
