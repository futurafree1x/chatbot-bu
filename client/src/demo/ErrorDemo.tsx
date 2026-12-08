/**
 * @file `ErrorDemo`: a walkthrough of every error the app handles, for demonstrating them
 * (for example in the video). Only loaded when the client is started by `demo-errors.cmd`,
 * which sets `VITE_DEMO_ERRORS=true`; normal development, the tests and the real build never
 * show it.
 *
 * The real server keeps running. The errors are faked in the browser, by a `fetch` that
 * pretends the request failed, so the app's real error handling runs exactly as it would
 * against a broken server (FR 6.1, NFR-17).
 */
import { useState } from 'react';
import { App } from '../App';
import { createHttpApi } from '../api/httpApi';
import { ErrorBoundary } from '../components/ErrorBoundary/ErrorBoundary';

/**
 * How a request fails:
 * - `network`: the server can't be reached.
 * - `server-error`: the server answers 500.
 * - `timeout`: the server never answers, so the app gives up after 5 s.
 * - `broken-data`: the server answers, but with data that breaks the API contract.
 */
type Fault = 'network' | 'server-error' | 'timeout' | 'broken-data';

/** Which request a fault hits. */
type Target = '/api/start' | '/api/messages';

/** One error in the walkthrough. */
interface Step {
  /** Short name of the error. */
  title: string;
  /** The request it breaks; none for the crash. */
  target?: Target;
  /** How that request fails. */
  fault?: Fault;
  /** True for the crash screen: the app throws while drawing. */
  crash?: boolean;
  /** True when the chat must start again for the error to show (the greeting loads at start). */
  restart?: boolean;
  /** What to do and what to expect while the error is on. */
  broken: string;
  /** What to do and what to expect once it is fixed. */
  fixed: string;
}

const GREETING_FIXED = 'Fixed. Press Retry: Jimi types, then greets you. The dot goes online.';
const REPLY_FIXED =
  'Fixed. Press Retry (or Enter): your message is sent and Jimi replies. The dot goes online.';

/** Every error, in the order they are shown. */
const STEPS: Step[] = [
  {
    title: 'Greeting: server not reachable',
    target: '/api/start',
    fault: 'network',
    restart: true,
    broken:
      'The chat restarts with the server unreachable. Expect: Jimi types, then his notice with Retry. No greeting, the dot stays offline, Send is disabled.',
    fixed: GREETING_FIXED,
  },
  {
    title: 'Greeting: server too slow',
    target: '/api/start',
    fault: 'timeout',
    restart: true,
    broken:
      'The chat restarts and the server never answers. Expect: Jimi types for 5 s, then his notice with Retry. The dot stays offline.',
    fixed: GREETING_FIXED,
  },
  {
    title: 'Reply: server not reachable',
    target: '/api/messages',
    fault: 'network',
    broken:
      'Send a message. Expect: Jimi types, your message disappears and goes back in the box, his notice with Retry, the dot goes offline, Send is disabled.',
    fixed: REPLY_FIXED,
  },
  {
    title: 'Retry fails again',
    target: '/api/messages',
    fault: 'network',
    broken:
      'Send a message, then press Retry while the server is still down. Expect: Jimi types again, then the notice comes back.',
    fixed: REPLY_FIXED,
  },
  {
    title: 'Reply: server error (500)',
    target: '/api/messages',
    fault: 'server-error',
    broken:
      'Send a message. Expect: your message goes back in the box, his notice with Retry, the dot goes offline.',
    fixed: REPLY_FIXED,
  },
  {
    title: 'Reply: server too slow',
    target: '/api/messages',
    fault: 'timeout',
    broken:
      'Send a message. Expect: Jimi types for 5 s, then your message goes back in the box and his notice with Retry appears.',
    fixed: REPLY_FIXED,
  },
  {
    title: 'Reply: broken data from the server',
    target: '/api/messages',
    fault: 'broken-data',
    broken:
      'Send a message. Expect: his notice with Retry, not a crash. Your message goes back in the box.',
    fixed: REPLY_FIXED,
  },
  {
    title: 'App crash',
    crash: true,
    broken: 'The app crashes while drawing. Expect: the in-character crash screen with Reload.',
    fixed: 'Fixed. Press Reload: the chat starts again.',
  },
];

/** The fault currently on, read by {@link demoFetch} on every request. */
let activeFault: { target: Target; fault: Fault } | null = null;

/**
 * `fetch`, except that the request the current step breaks fails the way it says.
 * @param input The URL, as `fetch` takes it.
 * @param init The request options; `signal` is the app's 5 s time limit.
 */
const demoFetch: typeof fetch = (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (!activeFault || !url.endsWith(activeFault.target)) return fetch(input, init);

  switch (activeFault.fault) {
    case 'network':
      return Promise.reject(new TypeError('Failed to fetch (error demo)'));
    case 'server-error':
      return Promise.resolve(
        Response.json(
          { error: { code: 'INTERNAL_ERROR', message: 'Error demo' } },
          { status: 500 },
        ),
      );
    case 'broken-data':
      return Promise.resolve(Response.json({ notWhatTheAppExpects: true }));
    case 'timeout':
      // Never answers; fails only when the app gives up and cancels the request.
      return new Promise((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      });
  }
};

/** The real HTTP API, talking to the real server through {@link demoFetch}. */
const demoApi = createHttpApi({ fetchFn: demoFetch });

/**
 * Throws while drawing when `armed`, to show the crash screen (NFR-17).
 * @param props The props.
 * @param props.armed True to crash.
 */
function Crash({ armed }: { armed: boolean }) {
  if (armed) throw new Error('Error demo: crash while drawing');
  return null;
}

/**
 * The app, with a plain panel on the left that walks through every error. Each press of →
 * either fixes the current error or turns on the next one, so the two never overlap.
 */
export function ErrorDemo() {
  // -1 is the start, before any error; STEPS.length is the end.
  const [index, setIndex] = useState(-1);
  const [phase, setPhase] = useState<'broken' | 'fixed'>('fixed');
  // A new value starts the chat afresh (a new App), as reloading the page would.
  const [chatKey, setChatKey] = useState(0);

  const step = STEPS[index];
  const done = index >= STEPS.length;

  /** Fixes the current error, or turns on the next one. */
  const next = () => {
    if (phase === 'broken') {
      activeFault = null;
      setPhase('fixed');
      return;
    }
    const upcoming = STEPS[index + 1];
    setIndex(index + 1);
    if (!upcoming) return;
    // Set here, not in an effect: a restarted chat asks for its greeting before the
    // parent's effects run.
    activeFault =
      upcoming.target && upcoming.fault ? { target: upcoming.target, fault: upcoming.fault } : null;
    setPhase('broken');
    if (upcoming.restart) setChatKey((key) => key + 1);
  };

  let text: string;
  if (done) text = 'All errors shown. Everything works again.';
  else if (!step) text = 'Everything works. Press → to turn on the first error.';
  else text = phase === 'broken' ? step.broken : step.fixed;

  return (
    <>
      <aside
        aria-label="Error demo"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          zIndex: 1000,
          maxWidth: '16rem',
          background: 'Canvas',
          color: 'CanvasText',
        }}
      >
        <p>
          {step ? `${index + 1}/${STEPS.length}: ${step.title}` : `Error demo (${STEPS.length})`}
        </p>
        <p>{text}</p>
        <button
          type="button"
          onClick={next}
          disabled={done}
          aria-label={phase === 'broken' ? 'Fix this error' : 'Next error'}
        >
          →
        </button>
      </aside>
      {/* The demo's own Reload starts the chat afresh without reloading the page, so the
          demo keeps its place. */}
      <ErrorBoundary key={chatKey} onReload={() => setChatKey((key) => key + 1)}>
        <Crash armed={!!step?.crash && phase === 'broken'} />
        <App key={chatKey} api={demoApi} />
      </ErrorBoundary>
    </>
  );
}
