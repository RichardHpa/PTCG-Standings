import clsx from 'clsx';

import type { ReactNode, Ref } from 'react';

export const TableScroller = ({
  children,
  scrollerRef,
  hideScrollbar = false,
}: {
  children: ReactNode;
  scrollerRef?: Ref<HTMLDivElement>;
  /** For the header rail: the body's scroller is the one to drag. */
  hideScrollbar?: boolean;
}) => {
  return (
    <div
      className={clsx(
        'w-full overflow-x-auto',
        hideScrollbar && '[scrollbar-width:none]',
      )}
      ref={scrollerRef}
    >
      {children}
    </div>
  );
};
