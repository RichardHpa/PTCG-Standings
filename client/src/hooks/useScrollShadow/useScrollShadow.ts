import { useCallback, useEffect, useRef } from 'react';

import type { RefObject } from 'react';

/*
  From tanstack-projects, which ported it from the main Sharesight application
  (`hooks/useScrollShadow.ts`) with one change, noted where it is made:

  - A `ResizeObserver` re-reads the state when a scroll container resizes. The
    original updates only on scroll, so anything that changes the overflow
    without scrolling — hiding columns until the table fits, a window resize —
    left a stale `data-scrolled-right="true"` and an arrow that scrolled nothing.
*/

const SCROLLED_THRESHOLD_PX = 40;

/**
 * Applies `data-scrolled-left` and `data-scrolled-right` attributes to scroll
 * container elements based on their horizontal scroll position. These attributes
 * are used by the pinned-column seam (shadow on the last pinned-left / first
 * pinned-right column) and `TableScrollIndicator` (the arrow buttons) via CSS
 * ancestor selectors.
 *
 * - `data-scrolled-left="true"` when content is hidden to the left of the visible area
 *   (i.e. the user has scrolled rightward from the start).
 * - `data-scrolled-right="true"` when content is hidden to the right of the visible area
 *   (i.e. the user has not yet scrolled all the way to the end).
 *
 * `scrollContainerRefs` are read from (the first mounted one determines the scrolled
 * state) and written to. `targetRefs` are written to only — use this for a non-scrolling
 * ancestor that needs the attribute purely as a CSS selector anchor (e.g. to position
 * overlay UI outside the scrolling element itself).
 *
 * Pass memoised arrays: the effect re-attaches its listeners whenever their identity
 * changes.
 *
 * Uses `requestAnimationFrame` to throttle scroll events and only writes to the DOM
 * when either scrolled state actually changes (not on every scroll pixel).
 */
export const useScrollShadow = (
  scrollContainerRefs: RefObject<HTMLElement | null>[],
  targetRefs: RefObject<HTMLElement | null>[] = [],
) => {
  // Track the previous scrolled state so we only write to the DOM when it changes
  const previouslyScrolledLeft = useRef(false);
  const previouslyScrolledRight = useRef(false);

  /**
   * Reads the scroll position from the first available container and applies
   * the `data-scrolled-left` / `data-scrolled-right` attributes to all containers
   * (plus any additional, non-scrolling `targetRefs`) if either state has changed.
   */
  const updateScrolledAttribute = useCallback(
    (force = false) => {
      // Find the first container that has a DOM element to read scroll position from
      const firstAvailableContainer = scrollContainerRefs.find(
        ref => ref.current,
      )?.current;
      if (!firstAvailableContainer) return;

      const { scrollLeft, clientWidth, scrollWidth } = firstAvailableContainer;

      // Content is hidden behind the left-pinned column (scrolled away from the start)
      const isScrolledLeft = scrollLeft > SCROLLED_THRESHOLD_PX;
      // Content is hidden behind the right-pinned column (not yet scrolled to the end)
      const isScrolledRight =
        scrollLeft + clientWidth < scrollWidth - SCROLLED_THRESHOLD_PX;

      const leftChanged =
        force || isScrolledLeft !== previouslyScrolledLeft.current;
      const rightChanged =
        force || isScrolledRight !== previouslyScrolledRight.current;

      // Skip the DOM write if neither state has changed
      if (!leftChanged && !rightChanged) return;
      previouslyScrolledLeft.current = isScrolledLeft;
      previouslyScrolledRight.current = isScrolledRight;

      const leftValue = String(isScrolledLeft);
      const rightValue = String(isScrolledRight);

      /*
       * Apply the attributes to all scroll containers (so the shadow appears in both
       * the sticky header and the main body scroll containers) plus any additional
       * target elements (e.g. a non-scrolling ancestor used to anchor overlay UI).
       */
      [...scrollContainerRefs, ...targetRefs].forEach(ref => {
        if (ref.current) {
          if (leftChanged) ref.current.dataset.scrolledLeft = leftValue;
          if (rightChanged) ref.current.dataset.scrolledRight = rightValue;
        }
      });
    },
    [scrollContainerRefs, targetRefs],
  );

  useEffect(() => {
    let pendingAnimationFrame: number | null = null;

    // Throttle scroll events to one DOM read/write per animation frame
    const handleScroll = () => {
      if (pendingAnimationFrame) return;
      pendingAnimationFrame = requestAnimationFrame(() => {
        updateScrolledAttribute();
        pendingAnimationFrame = null;
      });
    };

    // Attach scroll listeners to all containers
    const removeListeners: (() => void)[] = [];
    // Changed from the original: see the note at the top of this file.
    const resizeObserver =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(handleScroll);
    scrollContainerRefs.forEach(ref => {
      const element = ref.current;
      if (element) {
        element.addEventListener('scroll', handleScroll, { passive: true });
        removeListeners.push(() =>
          element.removeEventListener('scroll', handleScroll),
        );
        resizeObserver?.observe(element);
        // Its content, too: a column hidden inside a fixed-width box changes the
        // scroll width without resizing the box itself.
        if (element.firstElementChild)
          resizeObserver?.observe(element.firstElementChild);
      }
    });

    // Set the initial state on mount (e.g. if the table renders already scrolled).
    // Forced, so a remounted container gets its attributes even when the state
    // matches the last one this hook wrote.
    updateScrolledAttribute(true);

    return () => {
      removeListeners.forEach(remove => remove());
      resizeObserver?.disconnect();
      if (pendingAnimationFrame) cancelAnimationFrame(pendingAnimationFrame);
    };
  }, [scrollContainerRefs, updateScrolledAttribute]);
};
