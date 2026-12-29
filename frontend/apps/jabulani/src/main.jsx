import { ToastProvider } from "@reservations/components";
import { overlayViewTransition } from "@reservations/jabulani/lib";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import React from "react";
import ReactDOM from "react-dom/client";
import { routeTree } from "./routeTree.gen.js";

export const globalQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10 * 1000,
    },
  },
});

const router = createRouter({
  routeTree,
  context: {
    queryClient: globalQueryClient,
  },
  defaultViewTransition: overlayViewTransition(() => router),
  // Otherwise revisited pages show before their loader finishes, and forms
  // could start from old data.
  defaultStaleReloadMode: "blocking",
  defaultPreload: "intent",
  // Otherwise the click can reuse a preload that was invalidated since.
  defaultPreloadStaleTime: 0,
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <QueryClientProvider client={globalQueryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  </React.StrictMode>
);
