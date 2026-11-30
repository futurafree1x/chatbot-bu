import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TypingIndicator } from './TypingIndicator';

describe('TypingIndicator (FR 4.3)', () => {
  it('says "Jimi is typing" in a list item, so it can sit in the message list', () => {
    render(
      <ul>
        <TypingIndicator />
      </ul>,
    );
    expect(screen.getByRole('listitem')).toHaveTextContent(/^Jimi is typing/);
  });

  it('hides the decorative dots from screen readers', () => {
    const { container } = render(
      <ul>
        <TypingIndicator />
      </ul>,
    );
    const dots = container.querySelectorAll('[aria-hidden="true"]');
    expect(dots.length).toBeGreaterThan(0);
  });
});
