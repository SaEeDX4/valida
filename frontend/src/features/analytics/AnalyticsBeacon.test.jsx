import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import AnalyticsBeacon from './AnalyticsBeacon.jsx';

/**
 * D3 — the measurement beacon's wiring to the router.
 *
 * The beacon is mounted over a small route tree of stubs (its production
 * mount is the same shape: one instance above the routes in AppRouter).
 * The transport is a stubbed sendBeacon whose Blob bodies are read back, so
 * what is asserted is exactly what would leave the browser — and, in the
 * opt-out and uncounted-route cases, that nothing leaves at all.
 */

let sendBeacon;

function ContactStub() {
  return (
    <p>
      <a href="mailto:info@cybervalida.com">Email Valida</a>
      <a href="mailto:careers@cybervalida.com">Email recruitment</a>
      <a href="https://eagergo.com">
        <span>Visit the product</span>
      </a>
      <button type="button">Not a link</button>
    </p>
  );
}

function Harness() {
  return (
    <>
      <AnalyticsBeacon />
      <nav>
        <Link to="/services">Services</Link>
        <Link to="/contact">Contact</Link>
      </nav>
      <Routes>
        <Route path="/" element={<p>Home page</p>} />
        <Route path="/services" element={<p>Services page</p>} />
        <Route path="/contact" element={<ContactStub />} />
        <Route path="/admin" element={<p>Admin page</p>} />
      </Routes>
    </>
  );
}

function renderAt(path, { strict = false } = {}) {
  const tree = (
    <MemoryRouter initialEntries={[path]}>
      <Harness />
    </MemoryRouter>
  );
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

async function sentPayloads() {
  return Promise.all(
    sendBeacon.mock.calls.map(async ([, body]) => JSON.parse(await body.text())),
  );
}

beforeEach(() => {
  sendBeacon = vi.fn(() => true);
  Object.defineProperty(window.navigator, 'sendBeacon', { value: sendBeacon, configurable: true });
});

afterEach(() => {
  delete window.navigator.sendBeacon;
  Object.defineProperty(window.navigator, 'doNotTrack', { value: undefined, configurable: true });
});

describe('AnalyticsBeacon', () => {
  it('counts one pageview for the landing route, even under StrictMode remounting', async () => {
    renderAt('/', { strict: true });
    expect(await sentPayloads()).toEqual([{ event: 'pageview', route: '/' }]);
  });

  it('counts a pageview per navigation, and never the same pathname twice', async () => {
    const user = userEvent.setup();
    renderAt('/');
    await user.click(screen.getByRole('link', { name: 'Services' }));
    await user.click(screen.getByRole('link', { name: 'Contact' }));
    await user.click(screen.getByRole('link', { name: 'Services' }));
    await user.click(screen.getByRole('link', { name: 'Services' }));
    expect(await sentPayloads()).toEqual([
      { event: 'pageview', route: '/' },
      { event: 'pageview', route: '/services' },
      { event: 'pageview', route: '/contact' },
      { event: 'pageview', route: '/services' },
    ]);
  });

  it('counts nothing on the Admin surface', async () => {
    renderAt('/admin');
    expect(sendBeacon).not.toHaveBeenCalled();
  });

  it('counts the general-enquiries mailto click, and only that mailto', async () => {
    const user = userEvent.setup();
    renderAt('/contact');
    sendBeacon.mockClear();
    await user.click(screen.getByRole('link', { name: 'Email Valida' }));
    await user.click(screen.getByRole('link', { name: 'Email recruitment' }));
    expect(await sentPayloads()).toEqual([{ event: 'enquiry_mailto_click', route: '/contact' }]);
  });

  it('counts a click inside the outbound product anchor by its target', async () => {
    const user = userEvent.setup();
    renderAt('/contact');
    sendBeacon.mockClear();
    await user.click(screen.getByText('Visit the product'));
    expect(await sentPayloads()).toEqual([{ event: 'product_outbound_click', route: 'eagergo.com' }]);
  });

  it('ignores clicks that are not on an anchor', async () => {
    const user = userEvent.setup();
    renderAt('/contact');
    sendBeacon.mockClear();
    await user.click(screen.getByRole('button', { name: 'Not a link' }));
    expect(sendBeacon).not.toHaveBeenCalled();
  });

  it('sends nothing at all when the browser sets Do Not Track', async () => {
    Object.defineProperty(window.navigator, 'doNotTrack', { value: '1', configurable: true });
    const user = userEvent.setup();
    renderAt('/contact');
    await user.click(screen.getByRole('link', { name: 'Email Valida' }));
    expect(sendBeacon).not.toHaveBeenCalled();
  });
});
