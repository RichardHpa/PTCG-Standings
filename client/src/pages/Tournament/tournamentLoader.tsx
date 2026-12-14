import { redirect } from 'react-router-dom';

import { legacyTournamentIds } from 'constants/legacyTournamentIds';

import type { LoaderFunctionArgs } from 'react-router-dom';

export const tournamentLoader = async ({
  params,
  request,
}: LoaderFunctionArgs) => {
  const { tournamentId } = params;
  if (!tournamentId) {
    return {
      status: 404,
      error: new Error('Tournament not found'),
    };
  }

  // Old links use the v2 id for events that pokedata v3 renumbered. Swap in
  // the v3 id and keep the rest of the path, e.g. /standings/masters.
  const v3TournamentId = legacyTournamentIds[tournamentId];
  if (v3TournamentId) {
    const url = new URL(request.url);
    const path = url.pathname.replace(
      `/tournaments/${tournamentId}`,
      `/tournaments/${v3TournamentId}`,
    );
    throw redirect(`${path}${url.search}${url.hash}`);
  }

  return {
    tournamentId,
  };
};
