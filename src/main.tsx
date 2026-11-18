import '@vly-ai/integrations';
import { Toaster } from "@/components/ui/sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { VlyToolbar } from "../vly-toolbar-readonly.tsx";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import React, { StrictMode, useEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes, useLocation } from "react-router";
import "./index.css";
import { bootTheme } from "./lib/theme";
import { bootA11y } from "./lib/a11y";

// Resolve saved (or system) presentation preferences before the first paint.
bootTheme();
bootA11y();

// Lazy load route components for better code splitting
const Landing = lazy(() => import("./pages/Landing.tsx"));
const AuthPage = lazy(() => import("./pages/Auth.tsx"));
const Workspace = lazy(() => import("./pages/Workspace.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));

// NovaNexus OS modules
const Dashboard = lazy(() => import("./pages/app/Dashboard.tsx"));
const Research = lazy(() => import("./pages/app/Research.tsx"));
const Studio = lazy(() => import("./pages/app/Studio.tsx"));
const DataLab = lazy(() => import("./pages/app/DataLab.tsx"));
const DocsPage = lazy(() => import("./pages/app/DocsPage.tsx"));
const Voice = lazy(() => import("./pages/app/Voice.tsx"));
const Assistants = lazy(() => import("./pages/app/Assistants.tsx"));
const MemoryPage = lazy(() => import("./pages/app/Memory.tsx"));
const Availability = lazy(() => import("./pages/app/Availability.tsx"));
const Agents = lazy(() => import("./pages/app/Agents.tsx"));
const Study = lazy(() => import("./pages/app/Study.tsx"));
const DevStudio = lazy(() => import("./pages/app/DevStudio.tsx"));
const Marketplace = lazy(() => import("./pages/app/Marketplace.tsx"));
const SettingsPage = lazy(() => import("./pages/app/Settings.tsx"));
const Planner = lazy(() => import("./pages/app/Planner.tsx"));
const Notes = lazy(() => import("./pages/app/Notes.tsx"));
const Compare = lazy(() => import("./pages/app/Compare.tsx"));
const Coverage = lazy(() => import("./pages/app/Coverage.tsx"));
const VideoEditor = lazy(() => import("./pages/app/VideoEditor.tsx"));

// Simple loading fallback for route transitions
function RouteLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="typing-dot size-1.5 rounded-full bg-primary/60" />
        <span className="typing-dot size-1.5 rounded-full bg-primary/60" />
        <span className="typing-dot size-1.5 rounded-full bg-primary/60" />
        <span className="ml-1.5">Loading NovaNexus…</span>
      </div>
    </div>
  );
}

/** Silent error boundary — if VlyToolbar crashes it renders nothing instead of
 *  crashing the whole app (e.g. hook errors in the browser runtime). */
class ToolbarErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err: Error) {
    console.warn("[VlyToolbar] Caught error, toolbar disabled:", err.message);
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

/** Hard guard so runtime errors never leave the preview as a blank page. */
class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string; stack: string }
> {
  state = { hasError: false, message: "", stack: "" };
  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error.message || "Unknown runtime error",
      stack: error.stack || "",
    };
  }
  componentDidCatch(err: Error) {
    console.error("[Preview] Root crash:", err);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
          <div className="max-w-lg text-center">
            <p className="text-sm font-semibold">Preview runtime error</p>
            <p className="mt-2 text-xs text-muted-foreground break-words">
              {this.state.message}
            </p>
            {this.state.stack && (
              <pre className="mt-3 text-left text-[10px] leading-4 text-muted-foreground/80 max-h-40 overflow-auto rounded border border-border/60 p-2">
                {this.state.stack}
              </pre>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);



function RouteSyncer() {
  const location = useLocation();
  useEffect(() => {
    window.parent.postMessage(
      { type: "iframe-route-change", path: location.pathname },
      "*",
    );
  }, [location.pathname]);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.data?.type === "navigate") {
        if (event.data.direction === "back") window.history.back();
        if (event.data.direction === "forward") window.history.forward();
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  return null;
}


createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RootErrorBoundary>
      <ToolbarErrorBoundary>
        <VlyToolbar />
      </ToolbarErrorBoundary>
      <ConvexAuthProvider client={convex}>
        <BrowserRouter>
          <RouteSyncer />
          <Suspense fallback={<RouteLoading />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route
                path="/auth"
                element={<AuthPage redirectAfterAuth="/workspace" />}
              />
              <Route
                path="/workspace"
                element={
                  <RequireAuth>
                    <Workspace />
                  </RequireAuth>
                }
              />
              {(
                [
                  ["/app", Dashboard],
                  ["/app/research", Research],
                  ["/app/studio", Studio],
                  ["/app/data", DataLab],
                  ["/app/docs", DocsPage],
                  ["/app/voice", Voice],
                  ["/app/assistants", Assistants],
                  ["/app/memory", MemoryPage],
                  ["/app/availability", Availability],
                  ["/app/agents", Agents],
                  ["/app/study", Study],
                  ["/app/dev", DevStudio],
                  ["/app/marketplace", Marketplace],
                  ["/app/settings", SettingsPage],
                  ["/app/planner", Planner],
                  ["/app/notes", Notes],
                  ["/app/compare", Compare],
                  ["/app/coverage", Coverage],
                  ["/app/video", VideoEditor],
                ] as const
              ).map(([path, Page]) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <RequireAuth>
                      <Page />
                    </RequireAuth>
                  }
                />
              ))}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        <Toaster />
      </ConvexAuthProvider>
    </RootErrorBoundary>
  </StrictMode>,
);
