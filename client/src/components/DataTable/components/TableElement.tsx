import clsx from 'clsx';

import type { PropsWithChildren } from 'react';

/**
 * At least as wide as its scroller, and as wide as its columns' bases once they
 * no longer fit — then the scroller scrolls sideways instead of anything
 * squashing. Rows are flex lines, so every section is `block`.
 */
export const TableElement = ({ children }: PropsWithChildren) => (
  <table
    className={clsx(
      'block w-full min-w-max border-collapse border-spacing-0 text-left text-sm text-gray-500 dark:text-gray-400',
    )}
  >
    {children}
  </table>
);
