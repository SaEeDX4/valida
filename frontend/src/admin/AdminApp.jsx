import { useEffect } from 'react';
import { Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router';
import Button from '../components/ui/Button/Button.jsx';
import SkipLink from '../components/layout/SkipLink/SkipLink.jsx';
import RouteChangeHandler from '../routes/RouteChangeHandler.jsx';
import { AdminSessionProvider, useAdminSession } from './AdminSession.jsx';
import { Loading } from './components.jsx';
import { ActivatePage, ForgotPasswordPage, LoginPage, MfaSetup, ResetPasswordPage } from './pages/AuthPages.jsx';
import { OverviewPage } from './pages/OverviewPage.jsx';
import { JobEditorPage, JobsPage, JobViewPage } from './pages/JobPages.jsx';
import { ApplicationPage, ApplicationsPage } from './pages/ApplicationPages.jsx';
import { AuditPage, SecurityPage, TeamPage } from './pages/AccountPages.jsx';
import styles from './admin.module.css';

/**
 * The Recruitment Admin application (E2; Doc 12 s141, Doc 11 s180).
 * Loaded on demand under /admin only; public visitors never download it.
 * The route guard is a convenience — every API call is authorised by the server (s180, s274).
 */

const NAV = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/jobs', label: 'Jobs', permission: 'jobs:read' },
  { to: '/admin/applications', label: 'Applications', permission: 'applications:read' },
  { to: '/admin/team', label: 'Team', permission: 'admins:read' },
  { to: '/admin/audit', label: 'Audit log', permission: 'audit:read' },
  { to: '/admin/security', label: 'Your security' },
];

function RequireAdmin() {
  const session = useAdminSession();
  const location = useLocation();
  if (session.status === 'loading') return <Loading label="Checking your session…" />;
  if (session.status !== 'authenticated') {
    if (session.pending === 'MFA_ENROLLMENT_REQUIRED') return <Navigate to="/admin/setup-mfa" replace />;
    const returnTo = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/admin/login?returnTo=${returnTo}`} replace />;
  }
  return <AdminLayout />;
}

/** Per-page document titles (A-10): tabs, history and screen-reader page
 *  announcements must be able to tell the admin pages apart. */
function titleForPath(pathname) {
  if (pathname === '/admin' || pathname === '/admin/') return 'Overview | Valida Admin';
  if (pathname === '/admin/jobs/new') return 'New Job | Valida Admin';
  if (/^\/admin\/jobs\/[^/]+\/edit$/.test(pathname)) return 'Edit Job | Valida Admin';
  if (/^\/admin\/jobs\/[^/]+$/.test(pathname)) return 'Job | Valida Admin';
  if (pathname.startsWith('/admin/jobs')) return 'Jobs | Valida Admin';
  if (/^\/admin\/applications\/[^/]+$/.test(pathname)) return 'Application | Valida Admin';
  if (pathname.startsWith('/admin/applications')) return 'Applications | Valida Admin';
  if (pathname.startsWith('/admin/team')) return 'Team | Valida Admin';
  if (pathname.startsWith('/admin/audit')) return 'Audit log | Valida Admin';
  if (pathname.startsWith('/admin/security')) return 'Your security | Valida Admin';
  return 'Valida Admin';
}

function AdminLayout() {
  const session = useAdminSession();
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    // Robots directives are not authentication (Doc 11 s254); the document server sends them too.
    let meta = document.querySelector('meta[name="robots"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'robots');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', 'noindex, nofollow');
  }, []);
  useEffect(() => {
    document.title = titleForPath(location.pathname);
  }, [location.pathname]);
  return (
    <div className={styles.shell}>
      <SkipLink />
      <aside className={styles.sidebar}>
        <a href="/admin" className={styles.brand}>
          Valida <span className={styles.brandTag}>Admin</span>
        </a>
        <nav className={styles.nav} aria-label="Admin">
          <ul>
            {NAV.filter((item) => !item.permission || session.can(item.permission)).map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end} className={({ isActive }) => `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`.trim()}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.account}>
          <span>{session.admin.displayName}</span>
          <Button
            variant="secondary"
            size="compact"
            onClick={async () => {
              await session.signOut();
              navigate('/admin/login', { replace: true });
            }}
          >
            Sign out
          </Button>
        </div>
      </aside>
      <main className={styles.main} id="main-content" tabIndex={-1}>
        <div className={styles.mainInner}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}

export function AdminRoutes() {
  return (
    <>
      {/*
        Route-change focus landing (A-01; Proposal 2): the admin adopts the
        public site's shared handler, so on navigation focus lands on
        #main-content and the next Tab starts in the new page instead of
        resuming inside the sidebar — the shell counterpart of the SkipLink
        above. One handler above the admin routes, mirroring AppRouter.
        When the admin is hosted by the full application, AppRouter's own
        handler performs the identical scroll/focus actions, so behaviour
        is the same hosted or standalone.
      */}
      <RouteChangeHandler />
      <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route path="activate" element={<ActivatePage />} />
      <Route path="setup-mfa" element={<MfaSetup />} />
      <Route path="forgot-password" element={<ForgotPasswordPage />} />
      <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route element={<RequireAdmin />}>
          <Route index element={<OverviewPage />} />
          <Route path="jobs" element={<JobsPage />} />
          <Route path="jobs/new" element={<JobEditorPage />} />
          <Route path="jobs/:jobId" element={<JobViewPage />} />
          <Route path="jobs/:jobId/edit" element={<JobEditorPage />} />
          <Route path="applications" element={<ApplicationsPage />} />
          <Route path="applications/:applicationId" element={<ApplicationPage />} />
          <Route path="team" element={<TeamPage />} />
          <Route path="audit" element={<AuditPage />} />
          <Route path="security" element={<SecurityPage />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Routes>
    </>
  );
}

export default function AdminApp() {
  return (
    <AdminSessionProvider>
      <AdminRoutes />
    </AdminSessionProvider>
  );
}
