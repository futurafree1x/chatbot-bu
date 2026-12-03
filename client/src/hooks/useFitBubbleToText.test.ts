import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useFitBubbleToText } from './useFitBubbleToText';

/**
 * jsdom does no layout, so this builds a bubble whose text reports the given number of lines
 * and width, as a browser would after wrapping it.
 */
function fakeBubble(lines: number, textWidth: number) {
  const row = document.createElement('li');
  const bubble = document.createElement('p');
  bubble.style.padding = '8px 12px';
  bubble.style.width = '999px'; // left over from an earlier measurement
  const text = document.createElement('span');
  text.getClientRects = () => Array.from({ length: lines }, () => new DOMRect()) as never;
  text.getBoundingClientRect = () => new DOMRect(0, 0, textWidth, 20 * lines);
  bubble.append(text);
  row.append(bubble);
  document.body.append(row); // computed styles (the padding) need it in the page
  return { bubble, text };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('useFitBubbleToText', () => {
  it('fits a wrapped bubble to its longest line plus padding, rounded up', () => {
    const { bubble, text } = fakeBubble(3, 200.4);
    renderHook(() => useFitBubbleToText({ current: bubble }, { current: text }, 'long text'));
    expect(bubble.style.width).toBe('225px'); // 200.4 + 12 + 12, rounded up
  });

  it('leaves a one-line bubble to size itself', () => {
    const { bubble, text } = fakeBubble(1, 120);
    renderHook(() => useFitBubbleToText({ current: bubble }, { current: text }, 'short'));
    expect(bubble.style.width).toBe('');
  });
});
