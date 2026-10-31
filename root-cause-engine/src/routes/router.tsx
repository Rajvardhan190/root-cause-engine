import { createBrowserRouter } from "react-router-dom";
import { RequireAdmin } from "../components/auth/RequireAdmin";
import { RequireAuth } from "../components/auth/RequireAuth";
import { AppLayout } from "../layouts/AppLayout";
import { MarketingLayout } from "../layouts/MarketingLayout";
import { AdminDashboardPage } from "../pages/AdminDashboardPage";
import { AlertsPage } from "../pages/AlertsPage";
import { DependenciesPage } from "../pages/DependenciesPage";
import { HomePage } from "../pages/HomePage";
import { IncidentDetailPage } from "../pages/IncidentDetailPage";
import { IncidentsPage } from "../pages/IncidentsPage";
import { LogsPage } from "../pages/LogsPage";
import { BookDemoPage } from "../pages/marketing/BookDemoPage";
import { DocsPage } from "../pages/marketing/DocsPage";
import { ForgotPasswordPage } from "../pages/marketing/ForgotPasswordPage";
import { LegalPage } from "../pages/marketing/LegalPage";
import { LoginPage } from "../pages/marketing/LoginPage";
import { MarketingHomePage } from "../pages/marketing/MarketingHomePage";
import { PricingPage } from "../pages/marketing/PricingPage";
import { ProGate } from "../components/plan/ProGate";
import { PlansPage } from "../pages/PlansPage";
import { ProductPage } from "../pages/marketing/ProductPage";
import { ResourcesPage } from "../pages/marketing/ResourcesPage";
import { SignupPage } from "../pages/marketing/SignupPage";
import { SolutionsPage } from "../pages/marketing/SolutionsPage";
import { MetricsPage } from "../pages/MetricsPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { PublicStatusPage } from "../pages/PublicStatusPage";
import { RootCausePage } from "../pages/RootCausePage";
import { ServicesPage } from "../pages/ServicesPage";
import { SettingsPage } from "../pages/SettingsPage";
import { TracesPage } from "../pages/TracesPage";

/**
 * Two route groups share this router:
 *  - The public marketing site, mounted at "/" under MarketingLayout.
 *  - The authenticated product application, mounted as a *pathless* layout
 *    route (no `path` key) so every existing app URL — /services,
 *    /incidents/:id, /root-cause, etc. — keeps its exact current path.
 *    RequireAuth gates the whole group behind the mock AuthContext.
 */
export const router = createBrowserRouter([
  {
    path: "/",
    element: <MarketingLayout />,
    children: [
      { index: true, element: <MarketingHomePage /> },
      { path: "product", element: <ProductPage /> },
      { path: "solutions", element: <SolutionsPage /> },
      { path: "pricing", element: <PricingPage /> },
      { path: "resources", element: <ResourcesPage /> },
      { path: "login", element: <LoginPage /> },
      { path: "signup", element: <SignupPage /> },
      { path: "forgot-password", element: <ForgotPasswordPage /> },
      { path: "demo", element: <BookDemoPage /> },
      { path: "docs", element: <DocsPage /> },
      { path: "privacy", element: <LegalPage kind="privacy" /> },
      { path: "terms", element: <LegalPage kind="terms" /> },
    ],
  },
  // A project's public status page: no login, no site navigation.
  { path: "/status/:slug", element: <PublicStatusPage /> },
  {
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      { path: "overview", element: <HomePage /> },
      { path: "services", element: <ServicesPage /> },
      { path: "alerts", element: <AlertsPage /> },
      { path: "incidents", element: <IncidentsPage /> },
      { path: "incidents/:id", element: <IncidentDetailPage /> },
      // Pro pages: on the Free plan they show an upgrade screen instead.
      { path: "dependencies", element: <ProGate feature="dependencies"><DependenciesPage /></ProGate> },
      { path: "logs", element: <ProGate feature="logs"><LogsPage /></ProGate> },
      { path: "metrics", element: <ProGate feature="metrics"><MetricsPage /></ProGate> },
      { path: "traces", element: <ProGate feature="traces"><TracesPage /></ProGate> },
      { path: "root-cause", element: <ProGate feature="rootCause"><RootCausePage /></ProGate> },
      { path: "plans", element: <PlansPage /> },
      { path: "settings", element: <SettingsPage /> },
      {
        path: "admin",
        element: (
          <RequireAdmin>
            <AdminDashboardPage />
          </RequireAdmin>
        ),
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
