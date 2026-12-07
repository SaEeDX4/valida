import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import PublicLayout from '../layouts/PublicLayout.jsx';
import ApplyLayout from '../layouts/ApplyLayout.jsx';
import RouteChangeHandler from './RouteChangeHandler.jsx';
import AnalyticsBeacon from '../features/analytics/AnalyticsBeacon.jsx';
import HomePage from '../pages/HomePage.jsx';
import AboutPage from '../pages/AboutPage.jsx';
import CareersPage from '../pages/CareersPage.jsx';
import JobDetailPage from '../pages/JobDetailPage.jsx';
import ApplyPage from '../pages/ApplyPage.jsx';
import PrivacyPage from '../pages/PrivacyPage.jsx';
import LegalPage from '../pages/LegalPage.jsx';
import ContactPage from '../pages/ContactPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';
import { ROUTES } from './paths.js';

/*
 * E2 — the Recruitment Admin is a separate, lazily loaded application under
 * /admin (OD-2026-11-21-01). Public visitors never download it; its code is
 * fetched only when an /admin URL is opened.
 */
const AdminApp = lazy(() => import('../admin/AdminApp.jsx'));
export const ADMIN_ROUTE = '/admin/*';

/*
 * Proposal 1 (P-17) — the Services pages are the first public routes added
 * since the single-bundle decision below, and they follow the route-
 * splitting rule that decision anticipated: NEW public pages are lazy-
 * loaded, so a visitor who never opens the client path never downloads it.
 * The fallback is the same status pattern the Admin route uses. The six
 * original public routes stay eager — splitting them now would churn every
 * route transition for a saving no budget requires; the revisit trigger in
 * the comment below is unchanged.
 */
const ServicesPage = lazy(() => import('../pages/ServicesPage.jsx'));
const ServiceDetailPage = lazy(() => import('../pages/ServiceDetailPage.jsx'));

/*
 * Proposal 4 (roadmap item B1) — the Products pages follow the same P-17
 * rule: lazy-loaded, so a visitor who never opens the products path never
 * downloads it.
 */
const ProductsPage = lazy(() => import('../pages/ProductsPage.jsx'));
const ProductDetailPage = lazy(() => import('../pages/ProductDetailPage.jsx'));

/*
 * Proposal 5 (roadmap item C2) — the "How we build" page follows the same
 * P-17 rule: lazy-loaded, so a visitor who never opens the standard never
 * downloads it.
 */
const HowWeBuildPage = lazy(() => import('../pages/HowWeBuildPage.jsx'));

/*
 * Proposal 6 (roadmap item C1) — the Disclosure page follows the same
 * P-17 rule: lazy-loaded, so a visitor who never opens the disclosure
 * route never downloads it.
 */
const DisclosurePage = lazy(() => import('../pages/DisclosurePage.jsx'));

function lazyPage(Page) {
  return (
    <Suspense fallback={<p role="status">Loading page…</p>}>
      <Page />
    </Suspense>
  );
}

/**
 * Application routes — Doc 08 sections 15-16, Doc 04 section 6.
 *
 * Two shells, matching the Doc 08 route hierarchy:
 *
 *   PublicLayout — Home, About, Services, Service Detail, Products,
 *                  Product Detail, Careers, Job Detail, Privacy, Legal,
 *                  Contact, 404
 *   ApplyLayout  — Apply only
 *
 * Apply gets its own simplified shell (Doc 08 section 23) so a candidate
 * completing an application is not offered the marketing navigation. Every
 * other route shares PublicLayout, so that shell is still defined once.
 *
 * The catch-all renders NotFoundPage inside PublicLayout, which is what makes
 * an unknown URL a branded, navigable experience rather than a blank screen
 * (Doc 04 section 43). React Router ranks routes by specificity, so
 * /careers/:jobSlug/apply resolves to the ApplyLayout route and never falls
 * through to the catch-all.
 *
 * BrowserRouter is used rather than a hash router so the canonical URL style
 * in Doc 04 section 47 is real. Doc 04 sections 44-45 require direct entry and
 * refresh to resolve correctly; in development Vite already serves the SPA
 * fallback, and production hosting fallback is finalised in Release C
 * (Doc 18 section 58).
 *
 * The original routes are NOT lazy-loaded. A6 measured the real production
 * build against the Doc 16 budgets: the whole application is 105.4 KiB of
 * compressed JS against a PERF-009 budget of 220 KiB. Splitting it would add
 * suspense boundaries and a loading state to every route transition for a
 * saving that no budget requires, so A6 deliberately kept a single bundle.
 * Revisit if `npm run verify:budgets` approaches the limit. Pages added
 * after that decision are lazy-loaded instead (Proposal 1 / P-17, above):
 * the splitting rule for new public pages is set when they are built, not
 * after the budget alarms.
 *
 * `basename` is intentionally omitted: the site is served from the domain
 * root, which is the canonical URL style.
 */
export function AppRoutes() {
  return (
    <>
      {/*
        ONE route-change handler for the whole application, mounted above both
        layouts rather than inside each.

        The handler skips its first render so it never steals focus on initial
        page load. When it lived inside each layout, navigating between layouts
        (Job Detail -> Apply, Apply -> Careers) unmounted one instance and
        mounted a fresh one — which treated the navigation as a first render and
        did nothing. The clicked link then unmounted with the old layout and
        focus fell to <body>. A single instance keeps its first-render guard
        across layout switches, so every navigation is handled the same way.
      */}
      <RouteChangeHandler />
      {/*
        D3 — the measurement beacon, mounted beside the route-change handler
        for the same reason: one instance above both layouts, so every
        navigation is counted the same way. It renders nothing; what it
        sends, and what it never sends, is stated in the measurement
        feature's own module comments.
      */}
      <AnalyticsBeacon />
      <Routes>
      <Route element={<PublicLayout />}>
        <Route path={ROUTES.HOME} element={<HomePage />} />
        <Route path={ROUTES.ABOUT} element={<AboutPage />} />
        <Route path={ROUTES.SERVICES} element={lazyPage(ServicesPage)} />
        <Route path={ROUTES.SERVICE_DETAIL} element={lazyPage(ServiceDetailPage)} />
        <Route path={ROUTES.PRODUCTS} element={lazyPage(ProductsPage)} />
        <Route path={ROUTES.PRODUCT_DETAIL} element={lazyPage(ProductDetailPage)} />
        <Route path={ROUTES.HOW_WE_BUILD} element={lazyPage(HowWeBuildPage)} />
        <Route path={ROUTES.DISCLOSURE} element={lazyPage(DisclosurePage)} />
        <Route path={ROUTES.CAREERS} element={<CareersPage />} />
        <Route path={ROUTES.JOB_DETAIL} element={<JobDetailPage />} />
        <Route path={ROUTES.PRIVACY} element={<PrivacyPage />} />
        <Route path={ROUTES.LEGAL} element={<LegalPage />} />
        <Route path={ROUTES.CONTACT} element={<ContactPage />} />
        <Route path={ROUTES.NOT_FOUND} element={<NotFoundPage />} />
      </Route>

      <Route element={<ApplyLayout />}>
        <Route path={ROUTES.APPLY} element={<ApplyPage />} />
      </Route>

      <Route
        path={ADMIN_ROUTE}
        element={
          <Suspense fallback={<p role="status">Loading Valida Admin…</p>}>
            <AdminApp />
          </Suspense>
        }
      />
      </Routes>
    </>
  );
}

/**
 * Router host. Separated from AppRoutes so tests can mount the same route
 * table inside a MemoryRouter at any starting URL.
 */
export default function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
