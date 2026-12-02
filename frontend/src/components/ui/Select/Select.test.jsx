import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Field from '../Field/Field.jsx';
import Select from './Select.jsx';
import { findAccessibilityViolations } from '../../../test/axe.js';

describe('Select', () => {
  it('renders a native select with its options and forwards native attributes', async () => {
    const user = userEvent.setup();
    render(
      <Field label="Status">
        {(p) => (
          <Select {...p} defaultValue="a">
            <option value="a">Alpha</option>
            <option value="b">Beta</option>
          </Select>
        )}
      </Field>,
    );
    const select = screen.getByLabelText('Status');
    expect(select.tagName).toBe('SELECT');
    expect(select.value).toBe('a');
    await user.selectOptions(select, 'b');
    expect(select.value).toBe('b');
  });

  it('consumes the Field invalid prop instead of leaking it to the DOM', () => {
    render(
      <Field label="Status" error="Choose a status.">
        {(p) => (
          <Select {...p}>
            <option value="">Choose</option>
          </Select>
        )}
      </Field>,
    );
    const select = screen.getByLabelText(/Status/);
    expect(select.getAttribute('invalid')).toBeNull();
    expect(select.getAttribute('aria-invalid')).toBe('true');
    expect(select.className).toMatch(/invalid/);
  });

  it('has no accessibility violations', async () => {
    const { container } = render(
      <Field label="Status">
        {(p) => (
          <Select {...p}>
            <option value="">Choose</option>
          </Select>
        )}
      </Field>,
    );
    expect(await findAccessibilityViolations(container)).toEqual([]);
  });
});
