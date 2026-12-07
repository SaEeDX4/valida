import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute, installJobsService, resetServices, httpError, networkError, pending, testJob } from '../test/renderRoute.jsx';
import { findAccessibilityViolations } from '../test/axe.js';
import { CAREERS_META, CAREERS_HERO, OPEN_ROLES } from './CareersPage.content.js';

beforeEach(() => {
  window.scrollTo = vi.fn();
});
afterEach(() => resetServices());

describe('Careers — canonical content', () => {
  it('renders the canonical H1 and hero copy', async () => {
    installJobsService({ getPublishedJobs: async () => ({ items: [] }) });
    renderRoute('/careers');
    expect(screen.getByRole('heading', { level: 1, name: CAREERS_HERO.heading })).toBeTruthy();
    expect(screen.getByText(CAREERS_HERO.body)).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId('careers-empty')).toBeTruthy());
  });

  it('renders exactly one H1 and the canonical Open Roles heading', async () => {
    installJobsService({ getPublishedJobs: async () => ({ items: [] }) });
    const { container } = renderRoute('/careers');
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 2, name: OPEN_ROLES.heading })).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId('careers-empty')).toBeTruthy());
  });

  it('sets the canonical title and description', async () => {
    installJobsService({ getPublishedJobs: async () => ({ items: [] }) });
    renderRoute('/careers');
    expect(document.title).toBe(CAREERS_META.title);
    expect(document.querySelector('meta[name="description"]').getAttribute('content')).toBe(
      CAREERS_META.description,
    );
    await waitFor(() => expect(screen.getByTestId('careers-empty')).toBeTruthy());
  });
});

describe('Careers — data states', () => {
  it('shows the loading state while the request is in flight', () => {
    installJobsService({ getPublishedJobs: pending });
    renderRoute('/careers');
    expect(screen.getByTestId('careers-loading')).toBeTruthy();
    expect(screen.getByText(OPEN_ROLES.loadingStatus)).toBeTruthy();
    // Hero and static context stay visible during loading.
    expect(screen.getByRole('heading', { level: 1, name: CAREERS_HERO.heading })).toBeTruthy();
  });

  it('puts no fake title inside the loading skeletons', () => {
    installJobsService({ getPublishedJobs: pending });
    const { container } = renderRoute('/careers');
    const skeleton = screen.getByTestId('careers-loading');
    expect(skeleton.textContent.replace(OPEN_ROLES.loadingStatus, '').trim()).toBe('');
    expect(container.textContent).not.toMatch(/Cybersecurity Specialist/);
  });

  it('renders one published role', async () => {
    installJobsService({ getPublishedJobs: async () => ({ items: [testJob()] }) });
    renderRoute('/careers');
    const list = await screen.findByTestId('careers-job-list');
    // Direct children only: each JobRow nests a fact list of its own.
    expect(list.children).toHaveLength(1);
    expect(within(list).getByRole('heading', { level: 3, name: 'Cybersecurity Specialist' })).toBeTruthy();
  });

  it('renders multiple roles with distinct accessible links to the right routes', async () => {
    installJobsService({
      getPublishedJobs: async () => ({
        items: [testJob(), testJob({ title: 'Platform Engineer', slug: 'platform-engineer' })],
      }),
    });
    renderRoute('/careers');
    const list = await screen.findByTestId('careers-job-list');
    const links = within(list).getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(links.map((l) => l.getAttribute('aria-label'))).toEqual([
      'View Role: Cybersecurity Specialist',
      'View Role: Platform Engineer',
    ]);
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/careers/cybersecurity-specialist',
      '/careers/platform-engineer',
    ]);
  });

  it('uses semantic list markup for roles', async () => {
    installJobsService({ getPublishedJobs: async () => ({ items: [testJob()] }) });
    renderRoute('/careers');
    const list = await screen.findByTestId('careers-job-list');
    expect(list.tagName).toBe('UL');
    expect(list.querySelector('li')).toBeTruthy();
  });

  it('omits facts the API did not supply instead of inventing them', async () => {
    installJobsService({
      getPublishedJobs: async () => ({
        items: [testJob({ compensation: undefined, weeklyHours: undefined, employmentType: undefined })],
      }),
    });
    renderRoute('/careers');
    const list = await screen.findByTestId('careers-job-list');
    expect(list.textContent).not.toMatch(/CAD|hours per week|Part time|not specified|N\/A|—/i);
    expect(list.textContent).toContain('British Columbia, Canada');
  });

  it('shows the empty state ONLY for a successful response with zero items', async () => {
    installJobsService({ getPublishedJobs: async () => ({ items: [] }) });
    renderRoute('/careers');
    const empty = await screen.findByTestId('careers-empty');
    expect(within(empty).getByText(OPEN_ROLES.empty.heading)).toBeTruthy();
    expect(screen.queryByTestId('careers-error')).toBeNull();
  });
});

describe('Careers — failures are never empty states', () => {
  it.each([
    ['503 service unavailable', () => httpError(503, 'SERVICE_UNAVAILABLE')],
    ['network failure', () => networkError()],
    ['malformed payload', () => httpError(200, null)],
  ])('shows the error state for %s', async (_label, makeError) => {
    installJobsService({
      getPublishedJobs: async () => {
        throw makeError();
      },
    });
    renderRoute('/careers');
    const errorBlock = await screen.findByTestId('careers-error');
    expect(within(errorBlock).getByText(OPEN_ROLES.error.heading)).toBeTruthy();
    // The decisive assertion: a failure must never read as "no open roles".
    expect(screen.queryByTestId('careers-empty')).toBeNull();
    expect(screen.queryByText(OPEN_ROLES.empty.heading)).toBeNull();
  });

  it('retries with a genuinely new request and can recover', async () => {
    let calls = 0;
    installJobsService({
      getPublishedJobs: async () => {
        calls += 1;
        if (calls === 1) throw httpError(503, 'SERVICE_UNAVAILABLE');
        return { items: [testJob()] };
      },
    });
    renderRoute('/careers');
    const errorBlock = await screen.findByTestId('careers-error');
    await userEvent.click(within(errorBlock).getByRole('button', { name: OPEN_ROLES.error.retry }));
    await screen.findByTestId('careers-job-list');
    expect(calls).toBe(2);
  });

  it('does not retry on its own', async () => {
    let calls = 0;
    installJobsService({
      getPublishedJobs: async () => {
        calls += 1;
        throw httpError(503, 'SERVICE_UNAVAILABLE');
      },
    });
    renderRoute('/careers');
    await screen.findByTestId('careers-error');
    await new Promise((resolve) => setTimeout(resolve, 120));
    expect(calls).toBe(1);
  });

  it('states no role count when loading fails', async () => {
    installJobsService({
      getPublishedJobs: async () => {
        throw networkError();
      },
    });
    const { container } = renderRoute('/careers');
    await screen.findByTestId('careers-error');
    expect(container.querySelector('main').textContent).not.toMatch(/\b0 roles?\b|\bno positions\b/i);
  });
});

describe('Careers — search and filters (D1, Proposal 4)', () => {
  // Three roles whose rendered facts differ on every facet.
  const threeRoles = () => [
    testJob(), // Cybersecurity Specialist — British Columbia, Canada · Fully remote · Part time
    testJob({
      title: 'Platform Engineer',
      slug: 'platform-engineer',
      location: 'Vilnius',
      workArrangement: 'HYBRID',
      employmentType: 'FULL_TIME',
      weeklyHours: 40,
    }),
    testJob({
      title: 'Support Analyst',
      slug: 'support-analyst',
      location: 'Vilnius',
      workArrangement: 'ON_SITE',
      employmentType: 'FULL_TIME_OR_PART_TIME',
      weeklyHours: undefined,
      compensation: undefined,
    }),
  ];
  const serveThree = () =>
    installJobsService({ getPublishedJobs: async () => ({ items: threeRoles() }) });
  const visibleTitles = () =>
    within(screen.getByTestId('careers-job-list')).getAllByRole('heading', { level: 3 }).map((h) => h.textContent);

  it('shows the search field, derived facets and the total count for a multi-role catalogue', async () => {
    serveThree();
    renderRoute('/careers');
    await screen.findByTestId('careers-job-list');
    expect(screen.getByRole('searchbox', { name: OPEN_ROLES.filters.searchLabel })).toBeTruthy();
    // Facet options are exactly the values the catalogue carries — no more.
    const arrangement = screen.getByLabelText(OPEN_ROLES.filters.arrangementLabel);
    expect(within(arrangement).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'All', 'Fully remote', 'Hybrid', 'On site',
    ]);
    const type = screen.getByLabelText(OPEN_ROLES.filters.employmentTypeLabel);
    expect(within(type).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'All', 'Part time', 'Full time', 'Full time or part time',
    ]);
    const location = screen.getByLabelText(OPEN_ROLES.filters.locationLabel);
    expect(within(location).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'All', 'British Columbia, Canada', 'Vilnius',
    ]);
    expect(screen.getByRole('status').textContent).toBe('3 roles');
    // No Clear action while nothing is filtered.
    expect(screen.queryByRole('button', { name: OPEN_ROLES.filters.clearAction })).toBeNull();
  });

  it('filters by keyword over the title as the visitor types, with no further request', async () => {
    let calls = 0;
    installJobsService({
      getPublishedJobs: async () => {
        calls += 1;
        return { items: threeRoles() };
      },
    });
    renderRoute('/careers');
    await screen.findByTestId('careers-job-list');
    await userEvent.type(screen.getByRole('searchbox', { name: OPEN_ROLES.filters.searchLabel }), 'platform');
    expect(visibleTitles()).toEqual(['Platform Engineer']);
    expect(screen.getByRole('status').textContent).toBe('1 role matches the current filters');
    expect(calls).toBe(1);
  });

  it('matches the facts the rows render — arrangement and location words included', async () => {
    serveThree();
    renderRoute('/careers');
    await screen.findByTestId('careers-job-list');
    const search = screen.getByRole('searchbox', { name: OPEN_ROLES.filters.searchLabel });
    await userEvent.type(search, 'hybrid');
    expect(visibleTitles()).toEqual(['Platform Engineer']);
    await userEvent.clear(search);
    await userEvent.type(search, 'vilnius');
    expect(visibleTitles()).toEqual(['Platform Engineer', 'Support Analyst']);
  });

  it('treats a whitespace-only search term as no search', async () => {
    serveThree();
    renderRoute('/careers');
    await screen.findByTestId('careers-job-list');
    await userEvent.type(screen.getByRole('searchbox', { name: OPEN_ROLES.filters.searchLabel }), '   ');
    expect(visibleTitles()).toHaveLength(3);
    expect(screen.getByRole('status').textContent).toBe('3 roles');
    expect(screen.queryByRole('button', { name: OPEN_ROLES.filters.clearAction })).toBeNull();
  });

  it('filters by arrangement; a role with no arrangement matches only "All"', async () => {
    installJobsService({
      getPublishedJobs: async () => ({
        items: [
          ...threeRoles(),
          testJob({ title: 'Unspecified Role', slug: 'unspecified-role', workArrangement: undefined }),
        ],
      }),
    });
    renderRoute('/careers');
    await screen.findByTestId('careers-job-list');
    await userEvent.selectOptions(screen.getByLabelText(OPEN_ROLES.filters.arrangementLabel), 'Hybrid');
    expect(visibleTitles()).toEqual(['Platform Engineer']);
    expect(screen.getByRole('status').textContent).toBe('1 role matches the current filters');
  });

  it('matches employment type exactly — "Full time or part time" is its own value', async () => {
    serveThree();
    renderRoute('/careers');
    await screen.findByTestId('careers-job-list');
    const type = screen.getByLabelText(OPEN_ROLES.filters.employmentTypeLabel);
    await userEvent.selectOptions(type, 'Full time');
    expect(visibleTitles()).toEqual(['Platform Engineer']);
    await userEvent.selectOptions(type, 'Full time or part time');
    expect(visibleTitles()).toEqual(['Support Analyst']);
  });

  it('combines search and filters by intersection', async () => {
    serveThree();
    renderRoute('/careers');
    await screen.findByTestId('careers-job-list');
    await userEvent.selectOptions(screen.getByLabelText(OPEN_ROLES.filters.locationLabel), 'Vilnius');
    await userEvent.type(screen.getByRole('searchbox', { name: OPEN_ROLES.filters.searchLabel }), 'support');
    expect(visibleTitles()).toEqual(['Support Analyst']);
    expect(screen.getByRole('status').textContent).toBe('1 role matches the current filters');
  });

  it('offers no facet that cannot change the outcome (derived-facet rule)', async () => {
    installJobsService({
      getPublishedJobs: async () => ({
        items: [
          testJob(),
          testJob({ title: 'Platform Engineer', slug: 'platform-engineer' }), // same facts as the first
        ],
      }),
    });
    renderRoute('/careers');
    await screen.findByTestId('careers-job-list');
    // Search still renders (two roles); every facet has a single value, so none renders.
    expect(screen.getByRole('searchbox', { name: OPEN_ROLES.filters.searchLabel })).toBeTruthy();
    expect(screen.queryByLabelText(OPEN_ROLES.filters.arrangementLabel)).toBeNull();
    expect(screen.queryByLabelText(OPEN_ROLES.filters.employmentTypeLabel)).toBeNull();
    expect(screen.queryByLabelText(OPEN_ROLES.filters.locationLabel)).toBeNull();
  });

  it('shows no search field for a single role, but still states the count', async () => {
    installJobsService({ getPublishedJobs: async () => ({ items: [testJob()] }) });
    renderRoute('/careers');
    await screen.findByTestId('careers-job-list');
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('1 role');
  });

  it('shows the distinct no-matches state — never the zero-roles copy — and Clear restores the list', async () => {
    serveThree();
    renderRoute('/careers');
    await screen.findByTestId('careers-job-list');
    await userEvent.type(screen.getByRole('searchbox', { name: OPEN_ROLES.filters.searchLabel }), 'astronaut');
    const noMatches = await screen.findByTestId('careers-no-matches');
    expect(within(noMatches).getByText(OPEN_ROLES.noMatches.heading)).toBeTruthy();
    expect(within(noMatches).getByText(OPEN_ROLES.noMatches.body)).toBeTruthy();
    expect(screen.queryByText(OPEN_ROLES.empty.heading)).toBeNull();
    expect(screen.queryByTestId('careers-job-list')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('0 roles match the current filters');
    await userEvent.click(within(noMatches).getByRole('button', { name: OPEN_ROLES.filters.clearAction }));
    await screen.findByTestId('careers-job-list');
    expect(visibleTitles()).toHaveLength(3);
    expect(screen.getByRole('status').textContent).toBe('3 roles');
  });

  it('Clear filters resets every control and restores the full list', async () => {
    serveThree();
    renderRoute('/careers');
    await screen.findByTestId('careers-job-list');
    await userEvent.selectOptions(screen.getByLabelText(OPEN_ROLES.filters.arrangementLabel), 'On site');
    expect(visibleTitles()).toEqual(['Support Analyst']);
    await userEvent.click(screen.getByRole('button', { name: OPEN_ROLES.filters.clearAction }));
    expect(visibleTitles()).toHaveLength(3);
    expect(screen.getByLabelText(OPEN_ROLES.filters.arrangementLabel).value).toBe('');
    expect(screen.queryByRole('button', { name: OPEN_ROLES.filters.clearAction })).toBeNull();
  });

  it('reproduces a filtered view from the URL and degrades an invalid value to "All"', async () => {
    serveThree();
    renderRoute('/careers?arrangement=Hybrid');
    await screen.findByTestId('careers-job-list');
    expect(visibleTitles()).toEqual(['Platform Engineer']);
    expect(screen.getByLabelText(OPEN_ROLES.filters.arrangementLabel).value).toBe('Hybrid');
  });

  it('ignores an unknown filter value instead of erroring or emptying the list', async () => {
    serveThree();
    const { container } = renderRoute('/careers?arrangement=Banana&type=Wizard');
    await screen.findByTestId('careers-job-list');
    expect(visibleTitles()).toHaveLength(3);
    expect(screen.queryByTestId('careers-error')).toBeNull();
    expect(container.textContent).not.toContain('Banana');
  });

  it('keeps search and filters across a regional-view change, and region across filtering', async () => {
    serveThree();
    renderRoute('/careers');
    await screen.findByTestId('careers-job-list');
    await userEvent.type(screen.getByRole('searchbox', { name: OPEN_ROLES.filters.searchLabel }), 'vilnius');
    expect(visibleTitles()).toEqual(['Platform Engineer', 'Support Analyst']);
    // Change the regional view: the search survives and still filters.
    await userEvent.selectOptions(screen.getByLabelText(/Change regional view/), 'CA');
    expect(screen.getByRole('searchbox', { name: OPEN_ROLES.filters.searchLabel }).value).toBe('vilnius');
    expect(visibleTitles()).toEqual(['Platform Engineer', 'Support Analyst']);
    // And the rows still carry the chosen region through to Job Detail.
    const links = within(screen.getByTestId('careers-job-list')).getAllByRole('link');
    expect(links.every((l) => l.getAttribute('href').includes('region=CA'))).toBe(true);
  });

  it('renders the whole catalogue the service returns — past the old 20-role ceiling', async () => {
    const many = Array.from({ length: 25 }, (_, i) =>
      testJob({ title: `Role ${String(i + 1).padStart(2, '0')}`, slug: `role-${i + 1}` }),
    );
    installJobsService({ getPublishedJobs: async () => ({ items: many }) });
    renderRoute('/careers');
    const list = await screen.findByTestId('careers-job-list');
    expect(within(list).getAllByRole('link')).toHaveLength(25);
    expect(screen.getByRole('status').textContent).toBe('25 roles');
    // A role that would have sat on the second server page is searchable.
    await userEvent.type(screen.getByRole('searchbox', { name: OPEN_ROLES.filters.searchLabel }), 'Role 25');
    expect(visibleTitles()).toEqual(['Role 25']);
  });

  it('writes no filter state to web storage', async () => {
    serveThree();
    renderRoute('/careers');
    await screen.findByTestId('careers-job-list');
    await userEvent.type(screen.getByRole('searchbox', { name: OPEN_ROLES.filters.searchLabel }), 'platform');
    await userEvent.selectOptions(screen.getByLabelText(OPEN_ROLES.filters.arrangementLabel), 'Hybrid');
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it('has no axe violations in the filtered and no-matches states', async () => {
    serveThree();
    const { container } = renderRoute('/careers');
    await screen.findByTestId('careers-job-list');
    await userEvent.selectOptions(screen.getByLabelText(OPEN_ROLES.filters.locationLabel), 'Vilnius');
    expect(await findAccessibilityViolations(container)).toEqual([]);
    await userEvent.type(screen.getByRole('searchbox', { name: OPEN_ROLES.filters.searchLabel }), 'astronaut');
    await screen.findByTestId('careers-no-matches');
    expect(await findAccessibilityViolations(container)).toEqual([]);
  });
});

describe('Careers — accessibility', () => {
  it('has no axe violations with roles listed', async () => {
    installJobsService({ getPublishedJobs: async () => ({ items: [testJob()] }) });
    const { container } = renderRoute('/careers');
    await screen.findByTestId('careers-job-list');
    expect(await findAccessibilityViolations(container)).toEqual([]);
  });

  it('has no axe violations in the error state', async () => {
    installJobsService({
      getPublishedJobs: async () => {
        throw networkError();
      },
    });
    const { container } = renderRoute('/careers');
    await screen.findByTestId('careers-error');
    expect(await findAccessibilityViolations(container)).toEqual([]);
  });
});
