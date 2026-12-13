import { lazy, Suspense, type ComponentType, type ReactNode } from "react";
import { createBrowserRouter } from "react-router";

import { AppLayout } from "../components/layout/AppLayout";
import { GlobalLayout } from "../components/layout/GlobalLayout";
import { Skeleton } from "../components/ui";
import { LandingPage } from "../pages/LandingPage";
import { GuestRoute } from "./GuestRoute";
import { ProtectedRoute } from "./ProtectedRoute";
import { RouteLoader } from "./RouteLoader";

// The landing page ships in the entry chunk so first paint needs one request.
// Every other page is its own chunk, loaded when first visited.
const lazyPage = <Name extends string>(
  load: () => Promise<Record<Name, ComponentType>>,
  name: Name,
) => lazy(() => load().then((module) => ({ default: module[name] })));

const AnalysisDetailsPage = lazyPage(() => import("../pages/AnalysisDetailsPage"), "AnalysisDetailsPage");
const AnalysisHistoryPage = lazyPage(() => import("../pages/AnalysisHistoryPage"), "AnalysisHistoryPage");
const AnalyticsPage = lazyPage(() => import("../pages/AnalyticsPage"), "AnalyticsPage");
const DashboardPage = lazyPage(() => import("../pages/DashboardPage"), "DashboardPage");
const DemoPage = lazyPage(() => import("../pages/DemoPage"), "DemoPage");
const JobDescriptionsPage = lazyPage(() => import("../pages/JobDescriptionsPage"), "JobDescriptionsPage");
const LoginPage = lazyPage(() => import("../pages/LoginPage"), "LoginPage");
const MatchDetailsPage = lazyPage(() => import("../pages/MatchDetailsPage"), "MatchDetailsPage");
const NotFoundPage = lazyPage(() => import("../pages/NotFoundPage"), "NotFoundPage");
const ProfilePage = lazyPage(() => import("../pages/ProfilePage"), "ProfilePage");
const RegisterPage = lazyPage(() => import("../pages/RegisterPage"), "RegisterPage");
const ResumeDetailsPage = lazyPage(() => import("../pages/ResumeDetailsPage"), "ResumeDetailsPage");
const ResumesPage = lazyPage(() => import("../pages/ResumesPage"), "ResumesPage");
const UploadResumePage = lazyPage(() => import("../pages/UploadResumePage"), "UploadResumePage");

/** Full-screen fallback for pages outside the app shell. */
const standalone = (element: ReactNode) => <Suspense fallback={<RouteLoader />}>{element}</Suspense>;

/** In-shell fallback, so the sidebar stays put while a page chunk loads. */
const inApp = (element: ReactNode) => (
  <Suspense
    fallback={
      <div aria-busy="true" className="space-y-4">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-64 w-full" />
      </div>
    }
  >
    {element}
  </Suspense>
);

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      {
        index: true,
        element: <LandingPage />,
      },
      {
        // Public on purpose: sign-ups are closed by default, so this is how a
        // visitor sees the product working.
        path: "demo",
        element: standalone(<DemoPage />),
      },
      {
        element: <GuestRoute />,
        children: [
          {
            path: "login",
            element: standalone(<LoginPage />),
          },
          {
            path: "register",
            element: standalone(<RegisterPage />),
          },
        ],
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            path: "app",
            element: <GlobalLayout />,
            children: [
              { index: true, element: inApp(<DashboardPage />) },
              { path: "upload", element: inApp(<UploadResumePage />) },
              { path: "resumes", element: inApp(<ResumesPage />) },
              { path: "resumes/:resumeId", element: inApp(<ResumeDetailsPage />) },
              { path: "analysis", element: inApp(<AnalysisHistoryPage />) },
              { path: "analysis/:analysisId", element: inApp(<AnalysisDetailsPage />) },
              { path: "job-descriptions", element: inApp(<JobDescriptionsPage />) },
              { path: "matches/:matchId", element: inApp(<MatchDetailsPage />) },
              { path: "analytics", element: inApp(<AnalyticsPage />) },
              { path: "profile", element: inApp(<ProfilePage />) },
            ],
          },
        ],
      },
      {
        path: "*",
        element: standalone(<NotFoundPage />),
      },
    ],
  },
]);
