import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import StatusChip from './StatusChip.jsx';
import { findAccessibilityViolations } from '../../../test/axe.js';

/**
 * StatusChip — Proposal 4. The chip is a text label first: the state word
 * is the meaning, the tone is only its dress. These tests pin the tones to
 * their classes so a tone can never silently fall back to another state's
 * colours, and pin the label as plain text (never an interactive element).
 */
describe('StatusChip', () => {
  it('renders its label as plain text, not a control', () => {
    render(<StatusChip tone="success">Live</StatusChip>);
    const chip = screen.getByText('Live');
    expect(chip.tagName).toBe('SPAN');
    expect(chip.getAttribute('role')).toBeNull();
  });

  it.each([
    ['success', 'success'],
    ['info', 'info'],
    ['warning', 'warning'],
    ['error', 'error'],
    ['neutral', 'neutral'],
  ])('applies the %s tone class', (tone, className) => {
    render(<StatusChip tone={tone}>State</StatusChip>);
    expect(screen.getByText('State').className).toContain(className);
  });

  it('falls back to the neutral tone for an unknown tone', () => {
    render(<StatusChip tone="purple">State</StatusChip>);
    expect(screen.getByText('State').className).toContain('neutral');
  });

  it('defaults to the neutral tone', () => {
    render(<StatusChip>State</StatusChip>);
    expect(screen.getByText('State').className).toContain('neutral');
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <>
        <StatusChip tone="success">Live</StatusChip>
        <StatusChip tone="info">In development</StatusChip>
        <StatusChip tone="neutral">Retired</StatusChip>
      </>,
    );
    expect(await findAccessibilityViolations(container)).toEqual([]);
  });
});
