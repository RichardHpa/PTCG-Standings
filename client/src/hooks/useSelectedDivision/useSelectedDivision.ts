import { useParams } from 'react-router-dom';

import { useTournamentContext } from 'providers/TournamentProvider';

import { getDefaultDivision } from 'helpers/getDefaultDivision';

import type { Division } from 'types/divisions';

/** The division in the url, or the tournament's default division. */
export const useSelectedDivision = (): Division => {
  const { division } = useParams() as { division?: Division };
  const { tournament } = useTournamentContext();

  return division ?? getDefaultDivision(tournament.players);
};
