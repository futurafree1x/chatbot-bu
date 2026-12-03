/**
 * @file `useFitBubbleToText`: makes a message bubble no wider than its longest line.
 */
import { useLayoutEffect, type RefObject } from 'react';

/**
 * Sets a bubble's width to its longest line, or clears it when the text fits on one line.
 * @param box The bubble.
 * @param words The inline element around the message text.
 */
function fitBubble(box: HTMLElement, words: HTMLElement) {
  box.style.width = '';
  // One rectangle per line; test environments (jsdom) do no layout and report none.
  if (words.getClientRects().length < 2) return;
  const style = getComputedStyle(box);
  const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  // Round up, so the longest line still fits and the text doesn't re-wrap differently.
  box.style.width = `${Math.ceil(words.getBoundingClientRect().width + padding)}px`;
}

/**
 * Shrinks a bubble whose text wraps onto two or more lines to the width of its longest line.
 *
 * Why it's needed: once text wraps, the browser makes the bubble as wide as it is allowed to
 * be (its max-width), not as wide as the text, so the right of the bubble is left empty.
 * CSS has no setting for "as wide as the longest wrapped line", so this measures it.
 *
 * How: after layout, the text's bounding box spans all its lines, so its width is the longest
 * line. The bubble is set to that plus its padding. Text on one line is already tight, so it
 * is left alone. When the chat gets wider or narrower (window resize, phone rotation), the
 * width is reset and measured again, so the lines can re-wrap to the new space.
 * @param bubble The bubble (the element with the padding and background).
 * @param text An inline element around just the message text, inside the bubble.
 * @param content The message text, so the bubble is measured again if it ever changes.
 */
export function useFitBubbleToText(
  bubble: RefObject<HTMLElement | null>,
  text: RefObject<HTMLElement | null>,
  content: string,
) {
  useLayoutEffect(() => {
    const box = bubble.current;
    const words = text.current;
    if (!box || !words) return undefined;

    const fit = () => fitBubble(box, words);
    fit();

    // Watch the message's row: its width is the space available, which our own width change
    // doesn't affect (watching the bubble itself would trigger itself).
    const row = box.closest('li');
    if (!row || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(fit);
    observer.observe(row);
    return () => observer.disconnect();
  }, [bubble, text, content]);
}
