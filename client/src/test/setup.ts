import * as matchers from '@testing-library/jest-dom/matchers';
// Types only (removed when compiled): tells TypeScript that `expect` now has these matchers.
import type {} from '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, expect } from 'vitest';

// Add jest-dom's DOM matchers (toBeVisible, toHaveFocus, ...) to Vitest's `expect`.
// We register them here rather than with `import '@testing-library/jest-dom/vitest'`: that
// file is only run once, so test files that get a fresh `expect` sometimes missed the
// matchers ("Invalid Chai property: toBeVisible"). This setup file runs before every test file,
// so the matchers are always registered on the `expect` the tests actually use.
expect.extend(matchers);

// Unmount rendered components after each test so tests can't affect each other.
afterEach(() => {
  cleanup();
});
