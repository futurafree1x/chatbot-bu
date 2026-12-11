/**
 * @file `ChatInput`: the message box and Send button at the bottom of the chat (FR 1.1–1.4).
 */
import { MESSAGE_MAX_LENGTH, type Suggestion } from '@hendrix/shared';
import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  type Ref,
} from 'react';
import { useFocusWithoutPan } from '../../hooks/useFocusWithoutPan';
import { useRotatingSuggestion } from '../../hooks/useSuggestions';
import styles from './ChatInput.module.css';

/** What the empty box says when it isn't showing a suggestion. */
const PLACEHOLDER = 'Message @jimi_hendrix42...';

/** Props for {@link ChatInput}. */
export interface ChatInputProps {
  /** Called with the trimmed message when the user sends it (FR 1.4). */
  onSend: (text: string) => void;
  /**
   * False while sending is blocked: before the greeting arrives and while Jimi is typing
   * (FR 6.2). Send is disabled and Enter does nothing, but the user can keep typing.
   */
  canSend?: boolean;
  /**
   * True while the error notice after a failed reply is showing (FR 6.1): the Send button is
   * disabled, because the notice's Retry button sends instead. Enter still sends, as a retry.
   */
  sendButtonBlocked?: boolean;
  /**
   * The message in the box: the unsent message the user left when they went to another page
   * (FR 1.7), or a message handed back after it got no reply (FR 6.1). The box starts with it,
   * and takes it whenever the parent changes it to something other than what is typed.
   */
  draft?: string;
  /** Called with the box's text after every change, so the parent can keep it (FR 1.7). */
  onDraftChange?: (text: string) => void;
  /**
   * Suggested questions still to ask, in the order to show them in the empty box (FR 1.5).
   * Empty: the box just shows its placeholder.
   */
  suggestions?: readonly Suggestion[];
  /** Lets the parent put the focus in the box, e.g. after a tour poster topic is picked. */
  ref?: Ref<ChatInputHandle>;
}

/** What the parent can do with the box through `ref`. */
export interface ChatInputHandle {
  /** Puts the focus in the text box. */
  focus: () => void;
}

/**
 * "1 character" or "n characters".
 * @param count How many characters.
 */
function characters(count: number): string {
  return count === 1 ? '1 character' : `${count} characters`;
}

/**
 * What screen readers hear about the character limit, or '' when there is nothing to say.
 * It only changes when the count crosses into a new band (20 or fewer left, none left, over
 * the limit), so a screen reader isn't interrupted on every key press.
 * @param remaining Characters left before the limit; negative when over it.
 */
function limitAnnouncement(remaining: number): string {
  if (remaining < 0) return `Too long to send. The limit is ${MESSAGE_MAX_LENGTH} characters.`;
  if (remaining === 0) return 'Character limit reached.';
  if (remaining <= 20) return `${characters(remaining)} left.`;
  return '';
}

/**
 * Sets a text box's height to fit its text. The CSS caps the height; beyond that it scrolls.
 * @param box The text box, or null before it is on the page.
 */
function fitHeight(box: HTMLTextAreaElement | null) {
  if (!box) return;
  box.style.height = 'auto';
  // scrollHeight leaves out the border, so add it back (box-sizing is border-box).
  box.style.height = `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`;
}

/**
 * Which band of {@link limitAnnouncement} a count falls in; a new band means a new announcement.
 * @param remaining Characters left before the limit; negative when over it.
 */
function limitBand(remaining: number): number {
  if (remaining < 0) return 3;
  if (remaining === 0) return 2;
  if (remaining <= 20) return 1;
  return 0;
}

/**
 * The box the user types in, a count of the characters left and a Send button, all in one
 * rounded field.
 *
 * - The box grows from one line to about four as the message gets longer, so a whole
 *   100-character message stays visible on a phone (NFR-4). Past that it scrolls.
 * - Enter sends; so does the Send button (FR 1.4). Messages are one line: Shift+Enter does
 *   nothing and line breaks in pasted text become spaces.
 * - Send is disabled while the message is empty or only spaces (FR 1.3), longer than
 *   100 characters (FR 1.1), while Jimi is typing (FR 6.2), or while the error notice's Retry
 *   button is the way to send (FR 6.1).
 * - The user may type past 100 characters. The count then goes below zero ("−3") and turns
 *   the error colour, and the box is marked invalid, until the message is short enough
 *   (FR 1.1, FR 1.2). The minus sign and the disabled button mean colour is not the only cue
 *   (WCAG SC 1.4.1).
 * - Screen readers (NFR-3): the box has a label, its description says how many characters
 *   are left, and a hidden live region speaks up only as the limit gets close.
 * - Suggestions (FR 1.5, FR 1.6): while the box is empty, its placeholder takes turns with
 *   suggested questions, each shown for 7.5 seconds (placeholder, suggestion, placeholder,
 *   next suggestion, ...), fading from one to the next
 *   (`useRotatingSuggestion`); with reduced motion on, they just change. On a computer, Tab
 *   puts the suggestion on show in the box, as text to change or send; the placeholder itself
 *   can't be put in, and with nothing to put in Tab moves on as usual. A second Tab moves on
 *   too, so keyboard users never get stuck. A bold "+" after the suggestion does the same
 *   when clicked or tapped, for touch screens, which have no Tab key, and for anyone who
 *   doesn't know about Tab. It isn't a Tab stop itself (Tab already does its job, and a stop
 *   that comes and goes every 7.5 seconds would confuse), but screen readers can reach it.
 *   After a click the focus goes to the box, ready to send; after a tap it doesn't, because
 *   on a phone that opens the keyboard and Safari slides the page. The text in the box isn't
 *   a real placeholder (that can't fade), but drawn over it and hidden from screen readers,
 *   which get the real placeholder instead.
 * - Unsent text isn't lost by visiting another page: the box starts from `draft` and reports
 *   every change through `onDraftChange`, and `App` keeps it while the box is off screen
 *   (FR 1.7). `App` also uses `draft` to put a message that got no reply back in the box.
 * - After sending, the box is cleared and keeps the focus, ready for the next question
 *   (but a finger on Send doesn't reopen a phone keyboard that was put away).
 * - On iPhones, tapping the box opens the keyboard without the page jumping
 *   (`useFocusWithoutPan`).
 */
export function ChatInput({
  onSend,
  canSend = true,
  sendButtonBlocked = false,
  draft = '',
  onDraftChange,
  suggestions = [],
  ref,
}: ChatInputProps) {
  const [text, setText] = useState(draft);
  // Take a new `draft` from the parent, such as a failed message handed back (FR 6.1). Every
  // key press also comes back as a new `draft`, but that one matches the text already, so
  // nothing changes. This is React's "adjust state while rendering" pattern.
  const [previousDraft, setPreviousDraft] = useState(draft);
  if (draft !== previousDraft) {
    setPreviousDraft(draft);
    if (draft !== text) setText(draft);
  }
  const [announcement, setAnnouncement] = useState('');
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const ids = useId();
  const countId = `${ids}-count`;

  const remaining = MESSAGE_MAX_LENGTH - text.length;
  const tooLong = remaining < 0;
  const isBlank = text.trim().length === 0;
  const sendEnabled = canSend && !isBlank && !tooLong;
  const { suggestion, leaving, turn } = useRotatingSuggestion(suggestions, text === '');

  /**
   * Updates the text, replacing line breaks with spaces, and the screen-reader announcement
   * when the count moves into a new band.
   * @param next The new text.
   */
  function update(next: string) {
    const oneLine = next.replace(/\r?\n/g, ' ');
    const nextRemaining = MESSAGE_MAX_LENGTH - oneLine.length;
    if (limitBand(nextRemaining) !== limitBand(remaining)) {
      setAnnouncement(limitAnnouncement(nextRemaining));
    }
    setText(oneLine);
    onDraftChange?.(oneLine);
  }

  /** Sends the message if allowed, then clears the box and keeps the focus in it. */
  // Whether to put the focus back in the box after sending. Yes for Enter, a mouse or the
  // keyboard; for a finger on the Send button only if the box was already focused. On a
  // phone with the keyboard put away, focusing the box from code reopened the keyboard
  // without the iPhone trick (`useFocusWithoutPan`), and Safari slid the page.
  const refocusAfterSend = useRef(true);
  // Whether the "+" that puts a suggestion in was pressed with a finger (see the "+" below).
  const useByTouch = useRef(false);

  function send() {
    if (!sendEnabled) return;
    onSend(text.trim());
    update('');
    if (refocusAfterSend.current) boxRef.current?.focus();
    refocusAfterSend.current = true;
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    send();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Tab puts the suggestion on show in the empty box (FR 1.6). Not Shift+Tab, which moves
    // back as usual.
    if (event.key === 'Tab' && !event.shiftKey && text === '' && suggestion) {
      event.preventDefault();
      update(suggestion.text);
      return;
    }
    if (event.key !== 'Enter') return;
    // Enter never adds a line break. While an input method (e.g. for Chinese or Japanese) is
    // composing, Enter confirms the characters instead, so it mustn't send then.
    event.preventDefault();
    if (!event.shiftKey && !event.nativeEvent.isComposing) send();
  }

  useImperativeHandle(ref, () => ({ focus: () => boxRef.current?.focus() }), []);

  // iPhone: open the keyboard without Safari sliding the page up first. Anything typed while
  // the keyboard was opening is added to the end of the message.
  useFocusWithoutPan(boxRef, (typed) => update(text + typed));

  // Grow the box to fit its text whenever the text changes.
  useLayoutEffect(() => fitHeight(boxRef.current), [text]);
  // A different width changes where lines wrap, e.g. when a phone is rotated.
  useEffect(() => {
    const refit = () => fitHeight(boxRef.current);
    window.addEventListener('resize', refit);
    return () => window.removeEventListener('resize', refit);
  }, []);

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor={`${ids}-box`} className="visually-hidden">
        Message to Jimi
      </label>
      <div className={styles.field}>
        <div className={styles.boxWrap}>
          <textarea
            ref={boxRef}
            id={`${ids}-box`}
            className={styles.box}
            rows={1}
            value={text}
            placeholder={PLACEHOLDER}
            aria-describedby={countId}
            aria-invalid={tooLong}
            enterKeyHint="send"
            autoComplete="off"
            onChange={(event: ChangeEvent<HTMLTextAreaElement>) => update(event.target.value)}
            onKeyDown={handleKeyDown}
          />
          {/*
           * The placeholder or suggestion on show, drawn over the empty box so it can fade.
           * Keyed by its turn, so each new one fades in (all but the first placeholder).
           */}
          {text === '' && (
            <div
              key={turn}
              className={styles.hint}
              data-fade-in={turn > 0 || undefined}
              data-leaving={leaving || undefined}
            >
              <span className={styles.hintText} aria-hidden="true">
                {suggestion?.text ?? PLACEHOLDER}
              </span>
              {suggestion && (
                <button
                  type="button"
                  className={styles.use}
                  aria-label={`Use suggestion: ${suggestion.text}`}
                  title="Use this suggestion"
                  tabIndex={-1}
                  onPointerDown={(event) => {
                    useByTouch.current = event.pointerType === 'touch';
                  }}
                  onClick={() => {
                    update(suggestion.text);
                    if (!useByTouch.current) boxRef.current?.focus();
                    useByTouch.current = false;
                  }}
                >
                  <PlusIcon />
                </button>
              )}
            </div>
          )}
        </div>
        {/*
         * Inside the field, just left of Send: "87", or "−3" once over the limit. Screen readers
         * get it in words ("87 characters left", "3 characters over the limit"), through the
         * box's description.
         */}
        <p id={countId} className={tooLong ? `${styles.count} ${styles.over}` : styles.count}>
          <span aria-hidden="true">{tooLong ? `−${-remaining}` : remaining}</span>
          <span className="visually-hidden">
            {tooLong ? `${characters(-remaining)} over the limit` : `${characters(remaining)} left`}
          </span>
        </p>
        <button
          type="submit"
          className={styles.send}
          disabled={!sendEnabled || sendButtonBlocked}
          aria-label="Send"
          title="Send"
          onPointerDown={(event) => {
            refocusAfterSend.current =
              event.pointerType !== 'touch' || document.activeElement === boxRef.current;
          }}
        >
          <SendIcon />
        </button>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </form>
  );
}

/**
 * A bold "+" with rounded ends: clicked or tapped to put the suggestion in the box.
 * Drawn by us, so there are no licence issues (NFR-22). It is symmetrical, so its outline's
 * centre is its visual centre and it needs no optical shift.
 */
function PlusIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path
        d="M8 2.5v11M2.5 8h11"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Paper-plane "send" icon. Drawn by us, so there are no licence issues (NFR-22).
 *
 * Optically centred: an arrow pointing right carries most of its weight on its wide left
 * side, so centring its outline makes it look pushed to the left. Measured by rendering it,
 * its ink's centre of mass is at x = 9.62 of 24 (its outline's centre is at 12.2), so the
 * drawing is moved 2.38 units right to put that weight in the middle of the button.
 */
function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" className={styles.icon} aria-hidden="true" focusable="false">
      <path
        d="M3.4 20.4 21 12 3.4 3.6 3.4 10.1 15 12 3.4 13.9Z"
        transform="translate(2.38 0)"
        fill="currentColor"
      />
    </svg>
  );
}
