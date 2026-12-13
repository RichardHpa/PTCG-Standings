import clsx from 'clsx';

/**
 * An arrow button at a table edge, shown while there is more of the table out of
 * view on that side, as in the main Sharesight application's DataTable. It reads
 * `data-scrolled-left` / `data-scrolled-right`, which `useScrollShadow` sets on
 * the frame (the `group/scroll` ancestor).
 *
 * - **The bar spans the table's full height; the arrow is fixed to the middle of
 *   the screen.** The table scrolls with the page and can be far taller than the
 *   screen, so an arrow centred in the bar would sit nowhere near what you are
 *   reading, and one sticky to the screen slid up and down with short tables.
 *   Fixed, it never moves; the bar's `clip-path` shows it only while the bar
 *   covers that spot (`clip-path`, unlike `overflow`, clips fixed descendants,
 *   hit-testing included). The middle is of the area below the 3.5rem navbar.
 * - **Hidden with `visibility`, not only `opacity`**, so an invisible button is
 *   not a Tab stop.
 */
export const TableScrollIndicator = ({
  side,
  onClick,
}: {
  side: 'left' | 'right';
  onClick: () => void;
}) => (
  <div className="relative z-20 w-0 flex-none">
    <button
      type="button"
      onClick={onClick}
      aria-label={side === 'left' ? 'Scroll table left' : 'Scroll table right'}
      className={clsx(
        'invisible absolute top-0 flex h-full w-8 items-center justify-center bg-white opacity-0 transition-[opacity,visibility] duration-150 [clip-path:inset(0)] dark:bg-gray-800',
        'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
        side === 'left'
          ? 'left-0 shadow-[4px_0_4px_-4px_rgba(0,0,0,0.4)] group-data-[scrolled-left=true]/scroll:visible group-data-[scrolled-left=true]/scroll:opacity-100'
          : 'right-0 shadow-[-4px_0_4px_-4px_rgba(0,0,0,0.4)] group-data-[scrolled-right=true]/scroll:visible group-data-[scrolled-right=true]/scroll:opacity-100',
      )}
    >
      <svg
        viewBox="0 0 256 256"
        aria-hidden="true"
        className="fixed top-[calc((100vh+3.5rem)/2-8px)] h-4 w-4 fill-current"
      >
        {side === 'left' ? (
          <path d="M165.66 202.34a8 8 0 0 1-11.32 11.32l-80-80a8 8 0 0 1 0-11.32l80-80a8 8 0 0 1 11.32 11.32L91.31 128Z" />
        ) : (
          <path d="m181.66 133.66-80 80a8 8 0 0 1-11.32-11.32L164.69 128 90.34 53.66a8 8 0 0 1 11.32-11.32l80 80a8 8 0 0 1 0 11.32Z" />
        )}
      </svg>
    </button>
  </div>
);
