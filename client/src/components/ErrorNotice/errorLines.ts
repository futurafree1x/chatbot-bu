/**
 * @file What Jimi says in the error notice (FR 6.1). Kept apart from the component so the
 * team can reword the lines without touching it.
 */

/**
 * What failed:
 * - `greeting`: Jimi's opening greeting couldn't be loaded, so the chat can't start.
 * - `reply`: the user's last message got no reply. Its text is back in the message box.
 */
export type ErrorNoticeKind = 'greeting' | 'reply';

/**
 * What Jimi says when the greeting fails to load. Each says plainly what to do next, so the
 * character never hides the instruction.
 */
export const GREETING_FAILED_LINES = [
  "Whoa, the amp won't power up, man. Hit Retry and I'll plug back in.",
  "Sorry, man, the roadies are still untangling the cables. Hit Retry and we'll get this show started.",
  "Hold on, there's no signal coming through the speakers. Hit Retry and I'll give it another go.",
] as const;

/**
 * What Jimi says when a message gets no reply. Each also says the message is back in the box,
 * because the user's bubble has just disappeared from the conversation.
 */
export const REPLY_FAILED_LINES = [
  "Whoa, my amp just blew a fuse and I missed that, man. Your message is back in the box. Hit Retry and I'll catch it this time.",
  'Sorry, man, a string snapped mid-solo and I lost what you said. Your message is back in the box. Hit Retry to play it to me again.',
  "Hold on, the signal went all fuzzy and I didn't catch that. Your message is back in the box. Hit Retry and send it my way again.",
] as const;
