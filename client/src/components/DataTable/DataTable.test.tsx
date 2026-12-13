import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DataTable } from './DataTable';

import type { DataTableColumnDef } from './features';

/*
  jsdom does no layout, so the window virtualizer renders no body rows: these
  cover the header, which is real. Rows belong in a browser.
*/
type Player = { name: string; points: number };

const columns: DataTableColumnDef<Player>[] = [
  { accessorKey: 'name', header: 'Player' },
  { accessorKey: 'points', header: 'Points', size: 100, enableSorting: true },
];

const data: Player[] = [
  { name: 'Ash', points: 12 },
  { name: 'Misty', points: 30 },
];

const visibleHeading = (name: string) =>
  // The body carries a hidden copy of the header for sizing; this is the other.
  screen.getAllByRole('columnheader', { name })[0];

describe('DataTable', () => {
  it('renders each heading once for assistive tech', () => {
    render(<DataTable tableId="t" columns={columns} data={data} />);
    expect(
      screen.getAllByRole('columnheader', { name: 'Player' }),
    ).toHaveLength(1);
  });

  it('gives a column 200px unless it says otherwise, as the v8 grid did', () => {
    render(<DataTable tableId="t" columns={columns} data={data} />);
    // table-core's own default minimum is 20px; the table's must win.
    expect(visibleHeading('Player')).toHaveStyle({ flexBasis: '200px' });
    expect(visibleHeading('Points')).toHaveStyle({ flex: '0 0 100px' });
  });

  it('only sorts a column that opts in, with a button and aria-sort', () => {
    render(<DataTable tableId="t" columns={columns} data={data} />);
    expect(visibleHeading('Player')).not.toHaveAttribute('aria-sort');
    expect(screen.queryByRole('button', { name: 'Player' })).toBeNull();
    expect(visibleHeading('Points')).toHaveAttribute('aria-sort', 'none');
    expect(screen.getByRole('button', { name: 'Points' })).toBeInTheDocument();
  });

  it('sorts from the keyboard and never clears the sort', async () => {
    const user = userEvent.setup();
    render(<DataTable tableId="t" columns={columns} data={data} />);
    // Focused directly: jsdom loads no CSS, so it cannot see that the hidden
    // scroll buttons ahead of it are `invisible` and out of the tab order.
    screen.getByRole('button', { name: 'Points' }).focus();
    await user.keyboard('{Enter}');
    // Numbers start descending (TanStack's `sortDescFirst`).
    expect(visibleHeading('Points')).toHaveAttribute('aria-sort', 'descending');
    await user.keyboard(' ');
    expect(visibleHeading('Points')).toHaveAttribute('aria-sort', 'ascending');
    await user.keyboard('{Enter}');
    expect(visibleHeading('Points')).toHaveAttribute('aria-sort', 'descending');
  });

  it('hides the scroll buttons until there is more to see', () => {
    render(<DataTable tableId="t" columns={columns} data={data} />);
    // `invisible` (visibility: hidden) in a browser: not a Tab stop.
    expect(
      screen.getByRole('button', { name: 'Scroll table right', hidden: true }),
    ).toHaveClass('invisible');
  });
});
