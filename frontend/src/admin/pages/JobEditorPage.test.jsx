import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AdminSessionProvider } from '../AdminSession.jsx';
import { AdminRoutes } from '../AdminApp.jsx';
import { setCsrfToken } from '../api/adminClient.js';
import { findAccessibilityViolations } from '../../test/axe.js';

/**
 * Proposal 3 (A-07) — the Job editor as a guided, recoverable form.
 * Same scripted-fake convention as AdminApp.test.jsx: these tests prove
 * the editor's structure, its error guidance and its unsaved-changes
 * guard; the server's rules are proven by the backend suites.
 */

const ok = (data) => ({ ok: true, status: 200, headers: new Headers(), text: async () => JSON.stringify({ success: true, data, meta: { requestId: 'qa' } }) });
const failFields = (status, code, message, fieldErrors) => ({ ok: false, status, headers: new Headers(), text: async () => JSON.stringify({ success: false, error: { code, message, fieldErrors }, meta: { requestId: 'qa-req' } }) });

const OWNER = { authenticated: true, principalType: 'ADMIN', displayName: 'QA Owner', email: 'qa-owner@example.invalid', roles: ['ADMIN_OWNER'], permissions: ['jobs:read', 'jobs:create', 'jobs:update', 'jobs:publish', 'jobs:close', 'jobs:archive', 'applications:read', 'applications:status:update', 'applications:notes:write', 'applications:resume:read', 'applications:communication', 'audit:read', 'admins:read', 'admins:create', 'admins:update', 'admins:disable', 'admins:roles:update'] };

const JOB_ID = 'f'.repeat(24);
const NEW_ID = 'e'.repeat(24);

function jobPayload() {
  return {
    job: {
      id: JOB_ID,
      title: 'QA Synthetic Role',
      slug: 'qa-role',
      status: 'PUBLISHED',
      accepting: true,
      publishedAt: '2026-11-20T09:00:00.000Z',
      applicationCount: 2,
      content: {
        title: 'QA Synthetic Role',
        internalOccupationalReference: null,
        location: { displayName: 'Remote — Canada', countryCode: 'CA', regionCode: '', locality: null, streetAddress: null, postalCode: null },
        workArrangement: 'FULLY_REMOTE',
        eligibleWorkCountries: ['CA'],
        employmentType: 'FULL_TIME',
        schedule: 'Weekdays',
        weeklyHours: 37.5,
        compensation: { currency: 'EUR', amountMinor: 5000, unit: 'HOUR', gross: true },
        description: 'Do QA things.',
        responsibilities: ['Test everything'],
        requirements: ['Care about quality'],
        preferredQualifications: [],
        applicationConfig: {
          phone: { enabled: true, required: false },
          message: { enabled: true, required: false, maxLength: 2000 },
          screeningQuestions: [{ questionId: 'q1', type: 'YES_NO', prompt: 'Can you start soon?', required: true, options: [] }],
        },
        closesAt: null,
      },
    },
    publishProblems: [],
    allowedActions: [],
  };
}

let routes;
let calls;
function installApi(table) {
  routes = table;
  calls = [];
  globalThis.fetch = vi.fn(async (url, init = {}) => {
    const path = String(url).replace(/^.*\/api\/v1/, '');
    const method = init.method ?? 'GET';
    calls.push({ method, path, headers: init.headers ?? {}, body: init.body ? JSON.parse(init.body) : undefined, credentials: init.credentials });
    const handler = routes[`${method} ${path}`] ?? routes[`${method} ${path.split('?')[0]}`];
    if (!handler) return { ok: false, status: 404, headers: new Headers(), text: async () => JSON.stringify({ success: false, error: { code: 'API_ROUTE_NOT_FOUND', message: `no fake for ${method} ${path}` }, meta: { requestId: 'qa' } }) };
    return typeof handler === 'function' ? handler(init) : handler;
  });
}

function editorApi(extra = {}) {
  return {
    'GET /auth/csrf': ok({ csrfToken: 'c' }),
    'GET /auth/session': ok(OWNER),
    [`GET /admin/jobs/${JOB_ID}`]: ok(jobPayload()),
    'GET /admin/jobs': ok({ items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } }),
    'GET /admin/applications': ok({ items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } }),
    ...extra,
  };
}

function renderAdmin(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/admin/*"
          element={
            <AdminSessionProvider>
              <AdminRoutes />
            </AdminSessionProvider>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

const renderEditor = async () => {
  const utils = renderAdmin(`/admin/jobs/${JOB_ID}/edit`);
  expect(await screen.findByRole('heading', { name: 'Edit: QA Synthetic Role' })).toBeTruthy();
  return utils;
};

const sectionBody = (sectionId) => document.getElementById(`job-section-${sectionId}-body`);
const sectionToggle = (sectionId) => document.querySelector(`button[aria-controls="job-section-${sectionId}-body"]`);

beforeEach(() => {
  setCsrfToken(null);
  window.scrollTo = vi.fn();
  // jsdom does not implement the modal dialog API. The admin Dialog calls
  // showModal/close optionally, but a closed dialog's content is hidden
  // from role queries, so — like the scrollTo stub above — install the
  // minimal behaviour the component relies on.
  window.HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  window.HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('guided structure (Proposal 3, A-07)', () => {
  it('renders the section nav, nine expanded sections and a sticky save bar', async () => {
    installApi(editorApi());
    await renderEditor();
    const nav = screen.getByRole('navigation', { name: 'Job sections' });
    expect(within(nav).getAllByRole('link')).toHaveLength(9);
    for (const sectionId of ['identity', 'employment', 'compensation', 'description', 'responsibilities', 'requirements', 'preferred', 'application', 'publication']) {
      expect(sectionToggle(sectionId).getAttribute('aria-expanded')).toBe('true');
    }
    const bar = screen.getByTestId('job-save-bar');
    expect(within(bar).getByRole('button', { name: 'Save changes' })).toBeTruthy();
    expect(within(bar).getByRole('link', { name: 'Cancel' })).toBeTruthy();
    expect(screen.queryByText('Unsaved changes')).toBeNull();
  });

  it('collapses and re-expands a section from its toggle', async () => {
    installApi(editorApi());
    await renderEditor();
    const user = userEvent.setup();
    const toggle = sectionToggle('compensation');
    await user.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(sectionBody('compensation').hidden).toBe(true);
    await user.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(sectionBody('compensation').hidden).toBe(false);
  });

  it('expands a collapsed section from the section nav and lands focus on it', async () => {
    installApi(editorApi());
    await renderEditor();
    const user = userEvent.setup();
    await user.click(sectionToggle('publication'));
    expect(sectionBody('publication').hidden).toBe(true);
    const nav = screen.getByRole('navigation', { name: 'Job sections' });
    await user.click(within(nav).getByRole('link', { name: 'Publication' }));
    expect(sectionBody('publication').hidden).toBe(false);
    await waitFor(() => expect(document.activeElement).toBe(document.getElementById('job-section-publication')));
  });
});

describe('linked error summary (Proposal 3, A-07)', () => {
  const failingPatch = () =>
    failFields(400, 'VALIDATION_FAILED', 'Some fields need attention.', [
      { field: 'title', code: 'INVALID', message: 'Title is too short' },
      { field: 'compensation.amountMinor', code: 'INVALID', message: 'Amount must not be negative' },
      { field: 'applicationConfig.screeningQuestions.0.prompt', code: 'INVALID', message: 'Question must not be empty' },
    ]);

  it('shows one summary at the top, focuses it, and links each entry to its field', async () => {
    installApi(editorApi({ [`PATCH /admin/jobs/${JOB_ID}`]: failingPatch }));
    await renderEditor();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    const summary = await screen.findByTestId('validation-summary');
    expect(screen.getAllByTestId('validation-summary')).toHaveLength(1);
    expect(document.activeElement).toBe(summary);
    const titleLink = within(summary).getByRole('link', { name: /title:/i });
    expect(titleLink.getAttribute('href')).toBe('#job-title');
    expect(within(summary).getByRole('link', { name: /amountMinor/i }).getAttribute('href')).toBe('#job-compensation-amount');
    expect(within(summary).getByRole('link', { name: /screeningQuestions/i }).getAttribute('href')).toBe('#job-question-0-prompt');
    await user.click(titleLink);
    expect(document.activeElement).toBe(screen.getByLabelText(/^Title/));
    await user.click(within(summary).getByRole('link', { name: /amountMinor/i }));
    expect(document.activeElement).toBe(screen.getByLabelText(/Amount \(EUR\)/));
  });

  it('surfaces errors inside a collapsed section: auto-expands it and badges the count', async () => {
    installApi(
      editorApi({
        [`PATCH /admin/jobs/${JOB_ID}`]: () => failFields(400, 'VALIDATION_FAILED', 'Some fields need attention.', [{ field: 'compensation.amountMinor', code: 'INVALID', message: 'Amount must not be negative' }]),
      }),
    );
    await renderEditor();
    const user = userEvent.setup();
    await user.click(sectionToggle('compensation'));
    expect(sectionBody('compensation').hidden).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByTestId('validation-summary');
    expect(sectionBody('compensation').hidden).toBe(false);
    expect(sectionToggle('compensation').textContent).toContain('1 to check');
    const nav = screen.getByRole('navigation', { name: 'Job sections' });
    expect(within(nav).getByRole('link', { name: /Compensation/ }).textContent).toContain('1 to check');
    const summary = screen.getByTestId('validation-summary');
    await user.click(within(summary).getByRole('link', { name: /amountMinor/i }));
    expect(document.activeElement).toBe(screen.getByLabelText(/Amount \(EUR\)/));
  });
});

describe('material-change confirmation is unchanged (Proposal 3 keeps the flow)', () => {
  it('asks for the confirmation, then resubmits with confirmMaterialChange and navigates', async () => {
    let patchCount = 0;
    installApi(
      editorApi({
        [`PATCH /admin/jobs/${JOB_ID}`]: () => {
          patchCount += 1;
          if (patchCount === 1) {
            return failFields(409, 'MATERIAL_CHANGE_CONFIRMATION_REQUIRED', 'Applications already exist for this Job. Confirm that this change to its substance is a genuine correction.', [
              { field: 'MATERIAL_CHANGE_CONFIRMATION_REQUIRED', code: 'MATERIAL_CHANGE_CONFIRMATION_REQUIRED', message: 'title changed' },
            ]);
          }
          return ok({ job: { id: JOB_ID } });
        },
      }),
    );
    await renderEditor();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/^Title/), ' (revised)');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    const checkbox = await screen.findByLabelText(/genuine correction/i);
    const summary = screen.getByTestId('validation-summary');
    expect(within(summary).getByRole('link', { name: /MATERIAL_CHANGE_CONFIRMATION_REQUIRED/ }).getAttribute('href')).toBe('#job-material-confirmation');
    await user.click(checkbox);
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('heading', { name: 'QA Synthetic Role' })).toBeTruthy();
    const patches = calls.filter((c) => c.method === 'PATCH');
    expect(patches).toHaveLength(2);
    expect(patches[0].body.confirmMaterialChange).toBe(false);
    expect(patches[1].body.confirmMaterialChange).toBe(true);
    expect(patches[1].body.title).toBe('QA Synthetic Role (revised)');
  });
});

describe('create flow payload is unchanged (Proposal 3)', () => {
  it('posts the same definition shape and navigates to the new Job', async () => {
    installApi(
      editorApi({
        'POST /admin/jobs': ok({ job: { id: NEW_ID } }),
        [`GET /admin/jobs/${NEW_ID}`]: ok(jobPayload()),
      }),
    );
    renderAdmin('/admin/jobs/new');
    expect(await screen.findByRole('heading', { name: 'New Job' })).toBeTruthy();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/^Title/), 'New Role');
    await user.type(screen.getByLabelText(/URL slug/), 'new-role');
    await user.type(screen.getByLabelText(/Amount \(EUR\)/), '12.34');
    await user.type(screen.getByLabelText(/Eligible work countries/), 'CA, DE');
    await user.type(screen.getByLabelText('Responsibilities 1'), 'First duty');
    await user.click(screen.getByRole('button', { name: 'Save as Draft' }));
    expect(await screen.findByRole('heading', { name: 'QA Synthetic Role' })).toBeTruthy();
    const post = calls.find((c) => c.method === 'POST' && c.path === '/admin/jobs');
    expect(post.body.title).toBe('New Role');
    expect(post.body.slug).toBe('new-role');
    expect(post.body.compensation.amountMinor).toBe(1234);
    expect(post.body.eligibleWorkCountries).toEqual(['CA', 'DE']);
    expect(post.body.responsibilities).toEqual(['First duty']);
    expect(post.body.applicationConfig.resumeRequired).toBe(true);
  });
});

describe('unsaved-changes guard (Proposal 3, A-07)', () => {
  it('lets a clean editor leave without asking', async () => {
    installApi(editorApi());
    await renderEditor();
    const user = userEvent.setup();
    await user.click(within(screen.getByTestId('job-save-bar')).getByRole('link', { name: 'Cancel' }));
    expect(await screen.findByRole('heading', { name: 'QA Synthetic Role' })).toBeTruthy();
    expect(screen.queryByText('Leave without saving?')).toBeNull();
  });

  it('asks before leaving a dirty editor; staying keeps the draft, leaving discards it', async () => {
    installApi(editorApi());
    await renderEditor();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/^Title/), 'X');
    expect(await screen.findByText('Unsaved changes')).toBeTruthy();
    await user.click(screen.getByRole('link', { name: 'Applications' }));
    expect(await screen.findByRole('heading', { name: 'Leave without saving?' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByText('Leave without saving?')).toBeNull());
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeTruthy();
    await user.click(screen.getByRole('link', { name: 'Applications' }));
    expect(await screen.findByRole('heading', { name: 'Leave without saving?' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Leave without saving' }));
    expect(await screen.findByRole('heading', { name: 'Applications' })).toBeTruthy();
  });

  it('disarms when the edit is reverted to the loaded definition', async () => {
    installApi(editorApi());
    await renderEditor();
    const user = userEvent.setup();
    const title = screen.getByLabelText(/^Title/);
    await user.type(title, 'X');
    expect(await screen.findByText('Unsaved changes')).toBeTruthy();
    await user.type(title, '{Backspace}');
    await waitFor(() => expect(screen.queryByText('Unsaved changes')).toBeNull());
    await user.click(screen.getByRole('link', { name: 'Applications' }));
    expect(await screen.findByRole('heading', { name: 'Applications' })).toBeTruthy();
    expect(screen.queryByText('Leave without saving?')).toBeNull();
  });

  it('arms the beforeunload prompt only while dirty', async () => {
    installApi(editorApi());
    await renderEditor();
    const user = userEvent.setup();
    const fire = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event;
    };
    expect(fire().defaultPrevented).toBe(false);
    await user.type(screen.getByLabelText(/^Title/), 'X');
    expect(await screen.findByText('Unsaved changes')).toBeTruthy();
    expect(fire().defaultPrevented).toBe(true);
  });
});

describe('accessibility (Proposal 3)', () => {
  it('has no violations in edit mode, including the failed-save summary state', async () => {
    installApi(
      editorApi({
        [`PATCH /admin/jobs/${JOB_ID}`]: () => failFields(400, 'VALIDATION_FAILED', 'Some fields need attention.', [{ field: 'title', code: 'INVALID', message: 'Title is too short' }]),
      }),
    );
    const { container } = await renderEditor();
    expect(await findAccessibilityViolations(container)).toEqual([]);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByTestId('validation-summary');
    expect(await findAccessibilityViolations(container)).toEqual([]);
  });
});
