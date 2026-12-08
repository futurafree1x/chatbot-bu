import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POINTER_LEAVE_MS, STATUS_CHANGE_MS, StatusDot, TAP_MS } from './StatusDot';

const dot = () => screen.getByRole('button', { name: /^Jimi is (online|offline)$/ });

/** Moves the fake clock on, inside `act` so React applies the timer's state change. */
function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('StatusDot (FR 4.10)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('names the status for screen readers, in the words shown on the label', () => {
    const { rerender } = render(<StatusDot online={false} />);
    expect(dot()).toHaveAccessibleName('Jimi is offline');
    expect(dot()).toHaveAttribute('data-online', 'false');

    rerender(<StatusDot online />);
    expect(dot()).toHaveAccessibleName('Jimi is online');
    expect(dot()).toHaveAttribute('data-online', 'true');
  });

  it('sits in a status live region, so the change is announced (NFR-3)', () => {
    render(<StatusDot online={false} />);
    const region = screen.getByRole('status');
    expect(region).toContainElement(dot());
    expect(region).toHaveAttribute('aria-atomic', 'true');
  });

  it('starts as a plain dot, without opening the label', () => {
    render(<StatusDot online={false} />);
    expect(dot()).toHaveAttribute('data-open', 'false');
  });

  it('opens the label when the status changes, then closes it after 2 s', () => {
    const { rerender } = render(<StatusDot online={false} />);
    rerender(<StatusDot online />);
    expect(dot()).toHaveAttribute('data-open', 'true');

    advance(STATUS_CHANGE_MS - 1);
    expect(dot()).toHaveAttribute('data-open', 'true');
    advance(1);
    expect(dot()).toHaveAttribute('data-open', 'false');
  });

  it('opens the label for 2 s when going offline too', () => {
    const { rerender } = render(<StatusDot online />);
    rerender(<StatusDot online={false} />);
    expect(dot()).toHaveAttribute('data-open', 'true');
    advance(STATUS_CHANGE_MS);
    expect(dot()).toHaveAttribute('data-open', 'false');
  });

  it('does not reopen when it re-renders with the same status', () => {
    const { rerender } = render(<StatusDot online />);
    rerender(<StatusDot online />);
    expect(dot()).toHaveAttribute('data-open', 'false');
  });

  it('opens the label for 3 s after a tap or click', () => {
    render(<StatusDot online />);
    fireEvent.click(dot());
    expect(dot()).toHaveAttribute('data-open', 'true');
    advance(TAP_MS - 1);
    expect(dot()).toHaveAttribute('data-open', 'true');
    advance(1);
    expect(dot()).toHaveAttribute('data-open', 'false');
  });

  it('keeps the label open for 1 s after the mouse moves off', () => {
    render(<StatusDot online />);
    fireEvent.pointerLeave(dot(), { pointerType: 'mouse' });
    expect(dot()).toHaveAttribute('data-open', 'true');
    advance(POINTER_LEAVE_MS);
    expect(dot()).toHaveAttribute('data-open', 'false');
  });

  it('cuts a click down to 1 s once the mouse moves off', () => {
    render(<StatusDot online />);
    fireEvent.click(dot());
    fireEvent.pointerLeave(dot(), { pointerType: 'mouse' });
    advance(POINTER_LEAVE_MS);
    expect(dot()).toHaveAttribute('data-open', 'false');
  });

  it("keeps a tap's 3 s when the finger lifts (touch screens report it as leaving)", () => {
    render(<StatusDot online />);
    fireEvent.click(dot());
    fireEvent.pointerLeave(dot(), { pointerType: 'touch' });
    advance(POINTER_LEAVE_MS);
    expect(dot()).toHaveAttribute('data-open', 'true');
    advance(TAP_MS - POINTER_LEAVE_MS);
    expect(dot()).toHaveAttribute('data-open', 'false');
  });

  it('restarts the time when it is tapped again while open', () => {
    render(<StatusDot online />);
    fireEvent.click(dot());
    advance(2000);
    fireEvent.click(dot());
    advance(2000);
    expect(dot()).toHaveAttribute('data-open', 'true');
    advance(1000);
    expect(dot()).toHaveAttribute('data-open', 'false');
  });
});
