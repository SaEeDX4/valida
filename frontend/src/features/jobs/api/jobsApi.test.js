import { describe, it, expect, vi, afterEach } from 'vitest';
import { getPublishedJobs } from './jobsApi.js';

/**
 * D1-13 — retrieval completeness. The list endpoint paginates (default 20,
 * max 50) and accepts no other parameters; getPublishedJobs must return the
 * COMPLETE catalogue, and must fail whole rather than return a partial set
 * as if it were complete.
 */

const row = (n) => ({ title: `Role ${n}`, slug: `role-${n}`, applicationStatus: 'OPEN' });

const pageResponse = (items, pagination) =>
  new Response(
    JSON.stringify({ success: true, data: { items, pagination }, meta: { requestId: 'r' } }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );

const errorResponse = (status) =>
  new Response(JSON.stringify({ success: false, error: { code: 'X', message: 'Nope.' } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getPublishedJobs — complete-catalogue retrieval (D1)', () => {
  it('returns a single response unchanged when it carries no pagination', async () => {
    const fetchMock = vi.fn().mockResolvedValue(pageResponse([row(1)], undefined));
    vi.stubGlobal('fetch', fetchMock);

    const result = await getPublishedJobs();

    expect(result.items).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('requests pages at the maximum size and stops at one page when totalPages is 1', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(pageResponse([row(1)], { page: 1, limit: 50, total: 1, totalPages: 1 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await getPublishedJobs();

    expect(result.items).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toContain('/api/v1/jobs?page=1&limit=50');
  });

  it('pages through until the catalogue is complete, preserving server order', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        pageResponse([row(1), row(2)], { page: 1, limit: 50, total: 3, totalPages: 2 }),
      )
      .mockResolvedValueOnce(
        pageResponse([row(3)], { page: 2, limit: 50, total: 3, totalPages: 2 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const result = await getPublishedJobs();

    expect(result.items.map((item) => item.slug)).toEqual(['role-1', 'role-2', 'role-3']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toContain('/api/v1/jobs?page=2&limit=50');
  });

  it('rejects whole when a later page fails — a partial catalogue is never returned', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        pageResponse([row(1), row(2)], { page: 1, limit: 50, total: 3, totalPages: 2 }),
      )
      .mockResolvedValueOnce(errorResponse(503));
    vi.stubGlobal('fetch', fetchMock);

    await expect(getPublishedJobs()).rejects.toMatchObject({ type: 'HTTP', status: 503 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('rejects whole when a later page is malformed', async () => {
    const badRow = { title: 'Role 3', slug: 'role-3', applicationStatus: 'CLOSED' };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        pageResponse([row(1), row(2)], { page: 1, limit: 50, total: 3, totalPages: 2 }),
      )
      .mockResolvedValueOnce(
        pageResponse([badRow], { page: 2, limit: 50, total: 3, totalPages: 2 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(getPublishedJobs()).rejects.toMatchObject({ type: 'MALFORMED' });
  });
});
