import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { useMemo, useRef } from 'react';

import { ScrollSyncProvider } from './ScrollSyncContext';
import { useSyncedScroll } from './useSyncedScroll';

/*
  jsdom does no layout and never fires scroll events on its own, so each test sets
  `scrollLeft` and dispatches the event by hand — exactly the sequence a browser
  produces, minus the timing. Kept in the hook's house style (semicolons) so it
  ports back with it.
*/

function Pair() {
  const a = useRef<HTMLDivElement>(null);
  const b = useRef<HTMLDivElement>(null);
  const refs = useMemo(() => [a, b], []);
  useSyncedScroll(refs, false, 'x');
  return (
    <>
      <div data-testid="a" ref={a} />
      <div data-testid="b" ref={b} />
    </>
  );
}

/*
  The blocks layout: each table syncs its shell with its own header rail, and the
  shells with each other through the channel.
*/
function Block({ id, railInChannel }: { id: string; railInChannel: boolean }) {
  const shell = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const local = useMemo(() => [rail, shell], []);
  const shared = useMemo(() => [shell], []);
  const railOnly = useMemo(() => [rail], []);
  useSyncedScroll(local, false, 'x');
  useSyncedScroll(shared, true, 'x');
  useSyncedScroll(railOnly, railInChannel, 'x');
  return (
    <>
      <div data-testid={`${id}-rail`} ref={rail} />
      <div data-testid={`${id}-shell`} ref={shell} />
    </>
  );
}

function Blocks({ railInChannel = false }: { railInChannel?: boolean }) {
  return (
    <ScrollSyncProvider>
      <Block id="a" railInChannel={railInChannel} />
      <Block id="b" railInChannel={railInChannel} />
    </ScrollSyncProvider>
  );
}

const fire = (element: HTMLElement) =>
  element.dispatchEvent(new Event('scroll'));

const scroll = (element: HTMLElement, left: number) => {
  element.scrollLeft = left;
  element.dispatchEvent(new Event('scroll'));
};

describe('useSyncedScroll', () => {
  it('moves the other element to match', () => {
    const { getByTestId } = render(<Pair />);
    scroll(getByTestId('a'), 100);
    expect(getByTestId('b').scrollLeft).toBe(100);
  });

  it('never writes a late echo back over the element being scrolled', () => {
    const { getByTestId } = render(<Pair />);
    const a = getByTestId('a');
    const b = getByTestId('b');

    // A smooth scroll on `a`: a step, which `b` follows…
    scroll(a, 100);
    // …then `a` moves on before `b`'s echo of the first step arrives.
    a.scrollLeft = 150;
    b.dispatchEvent(new Event('scroll'));

    // Written back, this is what cancelled smooth scrolling (it moved 1px a click).
    expect(a.scrollLeft).toBe(150);
  });

  it('follows whichever element was scrolled last', () => {
    const { getByTestId } = render(<Pair />);
    const a = getByTestId('a');
    const b = getByTestId('b');

    scroll(a, 100);
    expect(b.scrollLeft).toBe(100);
    // A real scroll on `b` makes it the origin, so `a` follows it now.
    scroll(b, 40);
    expect(a.scrollLeft).toBe(40);
  });

  it('never lets a stale echo drag a follower back', () => {
    const { getByTestId } = render(<Blocks />);
    const aShell = getByTestId('a-shell');
    const bShell = getByTestId('b-shell');
    const bRail = getByTestId('b-rail');

    // A frame of a gesture on `a`: `b`'s shell follows, then its echo moves its rail.
    scroll(aShell, 100);
    fire(bShell);
    expect(bRail.scrollLeft).toBe(100);

    // The next frame: `a` moves on and `b`'s shell follows…
    scroll(aShell, 150);
    expect(bShell.scrollLeft).toBe(150);
    // …and only then does the rail's echo of the previous frame arrive. Passed on
    // as it stood, it put the shell back to 100 and the gesture juddered.
    fire(bRail);
    expect(bShell.scrollLeft).toBe(150);
    expect(aShell.scrollLeft).toBe(150);
    // The shell's own echo then brings the rail up to date.
    fire(bShell);
    expect(bRail.scrollLeft).toBe(150);
  });

  it('moves rails in the channel in the same frame as their shells', () => {
    const { getByTestId } = render(<Blocks railInChannel />);
    scroll(getByTestId('a-shell'), 100);
    // No echo has fired: the rail moved with the broadcast, not a frame later.
    expect(getByTestId('b-rail').scrollLeft).toBe(100);
  });

  it('carries a rail scrolled by focus on to the other blocks', () => {
    const { getByTestId } = render(<Blocks />);
    // A real scroll on `b`'s rail (a Tab to an off-screen header).
    scroll(getByTestId('b-rail'), 80);
    expect(getByTestId('b-shell').scrollLeft).toBe(80);
    // Only `b`'s shell's echo carries it on to the channel.
    fire(getByTestId('b-shell'));
    expect(getByTestId('a-shell').scrollLeft).toBe(80);
  });
});
