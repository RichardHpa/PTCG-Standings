import { useEffect, useCallback } from 'react';

import { useScrollSyncChannel } from './ScrollSyncContext';

import type { RefObject } from 'react';

/*
  From tanstack-projects, where it is the main Sharesight application's hook with
  the fixes below. It replaces this app's earlier copy of the same hook, which had
  the stuck-flag bug in (2): `isSyncing` was set before an early return that could
  leave it `true` for good, after which nothing synced again.

  The changes from the original:

  1. No error reporter beside the throw.
  2. The `isSyncing` flag and its `requestAnimationFrame` reset are gone, replaced
     by writing only on a real difference. See `apply`.
  3. An `axis` argument, defaulted to 'both' so existing call sites are unchanged.
  4. A sync never writes over the element a scroll started on — what lets a
     smooth scroll survive. See `scrollOrigin`.
  5. An echo passes on the origin's current position rather than its own stale
     one, which made followers judder during a gesture. See `createScrollHandler`.
*/

/**
 * Which axes to keep in step.
 *
 * Worth being explicit about: panes stacked down a page share a horizontal
 * position but emphatically not a vertical one, since each is a different length.
 */
export type SyncedScrollAxis = 'both' | 'x' | 'y';

/** Ignore sub-pixel differences; browsers report fractional scroll offsets. */
const EPSILON = 0.5;

/*
  Sync writes, and the element a scroll actually started on — so a stale echo is
  never written back over a scroll in progress.

  Writing only on a difference (see `apply`) stops an echo that arrives *in time*,
  and is not enough for a smooth scroll. `scrollTo({ behavior: 'smooth' })` moves
  the source a step per frame; each follower is set to that step, and its scroll
  event — delivered a frame later — finds the source already a step further on. A
  real difference, so the stale position was written back to the source, and
  writing `scrollLeft` mid-animation cancels it. Observed: the table's scroll
  buttons moved a synced table 1px per click instead of half a screen.

  So:

  - `syncWrites` holds the position this hook last wrote to each element. A scroll
    event at exactly that position is the write's own echo, not a person scrolling.
  - `scrollOrigin` is the element the latest *real* scroll happened on. Nothing is
    ever written to it: it already has the true position, by definition.
  - An echo is still passed on, to its element's peers and to the channel. It has
    to be: a header rail scrolled by focus (a Tab to an off-screen sort button) moves
    its own table only through the rail sync, so that table's echo is the only thing
    that carries the position on to the other tables. A stale echo can still reach a
    *follower* a frame late, which the origin's next frame corrects; it cannot reach
    the origin, which is all a smooth scroll needs.

  Module-level, because several hook instances can watch one element (a table's
  own rail sync and the global channel both do), and they have to agree on what an
  event is. Neither can get stuck the way the flag in (2) could: the next real
  scroll anywhere replaces the origin, and a record only matches its own echo.
*/
const syncWrites = new WeakMap<
  HTMLElement,
  { scrollTop: number; scrollLeft: number }
>();
let scrollOrigin: HTMLElement | null = null;

/** Whether this element's current position is one a sync just wrote — its own echo. */
const isEcho = (element: HTMLElement) => {
  const written = syncWrites.get(element);
  return (
    written !== undefined &&
    Math.abs(element.scrollLeft - written.scrollLeft) <= EPSILON &&
    Math.abs(element.scrollTop - written.scrollTop) <= EPSILON
  );
};

export const useSyncedScroll = (
  refs: RefObject<HTMLElement | null>[],
  enableGlobalSync: boolean = false,
  axis: SyncedScrollAxis = 'both',
) => {
  const channel = useScrollSyncChannel();

  if (enableGlobalSync && !channel) {
    throw new Error(
      'useSyncedScroll: Global scroll sync requested but ScrollSyncContext provider not found. Please wrap your component tree with ScrollSyncProvider.',
    );
  }

  /*
    Writing only when the value actually differs is the whole re-entrancy strategy,
    and it replaces the flag the original guarded with.

    Setting `scrollLeft` fires a scroll event, so every follower re-enters this same
    handler and would write back to the source for ever. Skipping a write that would
    change nothing breaks that: a follower already in position emits no event, so the
    cascade dies out after one hop with no timer involved.

    The flag it replaces had a failure mode this cannot have. It was set before an
    early return that could leave it stuck on `true` — after which every subsequent
    scroll returned early and syncing silently stopped for the life of the component.
    Nothing here holds state between events.
  */
  const apply = useCallback(
    (element: HTMLElement, scrollTop: number, scrollLeft: number) => {
      // Already at the true position, and possibly mid-animation. See `scrollOrigin`.
      if (element === scrollOrigin) return;
      let wrote = false;
      if (axis !== 'y' && Math.abs(element.scrollLeft - scrollLeft) > EPSILON) {
        element.scrollLeft = scrollLeft;
        wrote = true;
      }
      if (axis !== 'x' && Math.abs(element.scrollTop - scrollTop) > EPSILON) {
        element.scrollTop = scrollTop;
        wrote = true;
      }
      // Read back rather than recording the request: the browser clamps a position
      // past the end, and the echo reports where the element actually went.
      if (wrote) {
        syncWrites.set(element, {
          scrollTop: element.scrollTop,
          scrollLeft: element.scrollLeft,
        });
      }
    },
    [axis],
  );

  const createScrollHandler = useCallback(
    (sourceIndex: number) => () => {
      const source = refs[sourceIndex]?.current;
      if (!source) return;
      // A real scroll, not a sync's echo, marks where the movement comes from.
      const echo = isEcho(source);
      if (!echo) scrollOrigin = source;

      /*
        An echo passes on where the origin is *now*, not where the echo says.

        An echo can be a frame or two stale: during a gesture the origin moves every
        frame, and an echo reports a position from before. Passed on as it stood, it
        dragged its element's peers back — a follower's header rail, echoing the
        previous frame, put its own table back behind the gesture, which then
        published that to every other table, and the next frame pulled them all
        forward again. Observed as every table but the one being scrolled bouncing.
        The origin's own position is the truth by definition, so pass that.
      */
      const truth = echo && scrollOrigin?.isConnected ? scrollOrigin : source;
      const { scrollTop, scrollLeft } = truth;

      refs.forEach((ref, index) => {
        if (index !== sourceIndex && ref.current) {
          apply(ref.current, scrollTop, scrollLeft);
        }
      });

      if (enableGlobalSync && channel) {
        channel.publish(scrollTop, scrollLeft);
      }
    },
    [refs, enableGlobalSync, channel, apply],
  );

  useEffect(() => {
    const listeners: (() => void)[] = [];

    refs.forEach((ref, index) => {
      const el = ref.current;
      if (el) {
        const listener = createScrollHandler(index);
        el.addEventListener('scroll', listener, { passive: true });
        listeners.push(() => el.removeEventListener('scroll', listener));
      }
    });

    return () => {
      listeners.forEach(remove => remove());
    };
  }, [refs, createScrollHandler]);

  useEffect(() => {
    if (!enableGlobalSync || !channel) return;

    return channel.subscribe((scrollTop, scrollLeft) => {
      refs.forEach(ref => {
        if (ref.current) apply(ref.current, scrollTop, scrollLeft);
      });
    });
  }, [enableGlobalSync, channel, refs, apply]);
};
