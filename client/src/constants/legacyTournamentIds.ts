/**
 * pokedata v2 → v3 tournament ids, matched on rk9link.
 *
 * v3 renumbered every tournament it carries over from v2. Old
 * /tournaments/<v2 id>/... links to these events redirect to the v3 id.
 * v2 events that v3 doesn't have keep their v2 id and are served from the
 * historical snapshot instead, so they are not listed here.
 */
export const legacyTournamentIds: Record<string, string> = {
  '0000168': '1000033', // 2026 Frankfurt Pokémon TCG Regional Championships
  '0000169': '1000032', // 2026 Monterrey Pokémon TCG Regional Championships
  '0000171': '1000031', // 2026 Pittsburgh Pokémon TCG Regional Championships
  '0000172': '1000030', // 2026 Belo Horizonte Pokémon TCG Regional Championships
  '0000173': '1000029', // 2026 Milwaukee Pokémon TCG Regional Championships
  '0000174': '1000028', // 2026 Lille Pokémon TCG Regional Championships
  '0000175': '1000027', // 2026 Brisbane Pokémon TCG Regional Championships
  '0000176': '1000026', // 2026 Gdańsk Pokémon TCG Regional Championships
  '0000178': '1000025', // 2026 Las Vegas Pokémon TCG Regional Championships
  '0000180': '1000024', // 2026 Latin America Pokémon TCG International Championships
  '0000181': '1000023', // 2026 Stuttgart Pokémon TCG Regional Championships
  '0000182': '1000022', // 2026 Toronto Pokémon TCG Regional Championships
  '0000185': '1000021', // 2026 Birmingham Pokémon TCG Regional Championships
  '0000186': '1000020', // 2026 Mérida Pokémon TCG Regional Championships
  '0000189': '1000019', // 2026 Sydney Pokémon TCG Regional Championships
  '0000190': '1000018', // 2026 Santiago Pokémon TCG Regional Championships
  '0000191': '1000017', // 2026 Europe Pokémon TCG International Championships
  '0000192': '1000016', // 2026 Seattle Pokémon TCG Regional Championships
  '0000193': '1000015', // 2026 Curitiba Pokémon TCG Regional Championships
  '0000195': '1000014', // 2026 Houston Pokémon TCG Regional Championships
  '0000196': '1000013', // 2026 Seville Pokémon TCG Special Championships
  '0000199': '1000012', // 2026 Orlando Pokémon TCG Regional Championships
  '0000200': '1000011', // 2026 Querétaro Pokémon TCG Regional Championships
  '0000201': '1000010', // 2026 Prague Pokémon TCG Regional Championships
  '0000203': '1000009', // 2026 Los Angeles Pokémon TCG Regional Championships
  '0000204': '1000008', // 2026 Utrecht Pokémon TCG Regional Championships
  '0000205': '1000007', // 2026 Campinas Pokémon TCG Regional Championships
  '0000206': '1000006', // 2026 Melbourne Pokémon TCG Regional Championships
  '0000208': '1000005', // 2026 Indianapolis Pokémon TCG Regional Championships
  '0000209': '1000004', // 2026 Turin Pokémon TCG Special Championships
  '0000211': '1000003', // 2026 North America Pokémon TCG International Championships
  '0000212': '1000002', // 2026 Pokémon TCG World Championship
  '0000213': '1000001', // 2027 Baltimore Pokémon TCG Regional Championships
  '0000214': '1000067', // 2027 Brisbane Pokémon TCG Regional Championships
  '0000215': '1000069', // 2027 Frankfurt Pokémon TCG Regional Championships
  '0000216': '1000073', // 2027 Louisville Pokémon TCG Regional Championships
};
