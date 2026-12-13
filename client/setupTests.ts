import * as matchers from '@testing-library/jest-dom/matchers';
import { expect, vi } from 'vitest';

expect.extend(matchers);

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  enumerable: true,
  value: vi.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(), // deprecated
    removeListener: vi.fn(), // deprecated
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

/*
  jsdom gives a Range no box, which the DataTable reads to find clipped headings.
  An empty one, like every element's here: nothing is clipped.
*/
Range.prototype.getBoundingClientRect ??= () => new DOMRect();

// jsdom does not implement scrolling; the window virtualizer calls this on mount.
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
