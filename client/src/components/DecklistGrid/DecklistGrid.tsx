import { useMemo, useState, useCallback } from 'react';
import { CopyToClipboard } from 'react-copy-to-clipboard';
import { Link } from 'react-router-dom';

import { setMap } from 'constants/sets';

import { CardImage } from 'components/CardImage';
import { Button } from 'components/Button';

import type { FC } from 'react';
import type { DecklistGridProps } from './types';
import type { DeckList, PokemonCard } from 'types/standing';

const getImageUrl = (card: PokemonCard) => {
  // v3 decklists come with a TCGdex image
  if (card.image) {
    return `${card.image}/low.webp`;
  }

  let setCode = setMap[card.set] || card.set.toLowerCase();
  let number = card.number;

  // Special case for Crown Zenith Galarian Gallery cards
  if (setCode === setMap['CRZ'] && card.number.includes('GG')) {
    setCode += 'gg';
  }

  if (setCode === setMap['PR-SW']) {
    number = `SWSH${number}`;
  }
  // NOTE: there is an issue with the Sword and Shield Promo cards where the set code is 'basep' instead of 'swshp', hopefully pokedata will fix this soonx
  if (setCode === 'basep') {
    setCode = 'swshp';
  }

  return `https://images.pokemontcg.io/${setCode}/${number}.png`;
};

const formatCards = (cards: PokemonCard[] = []) =>
  cards.map(card => ({ ...card, image: getImageUrl(card) }));

const countCards = (cards: PokemonCard[]) =>
  cards.reduce((acc, card) => acc + card.count, 0);

// Same layout as a Pokémon TCG Live export. Unknown cards are already named
// "SET number", so they don't repeat it.
const formatSection = (
  title: string,
  cards: PokemonCard[],
  isUnknown = false,
) => {
  const lines = cards.map(card =>
    isUnknown
      ? `${card.count} ${card.name}\n`
      : `${card.count} ${card.name} ${card.set} ${card.number}\n`,
  );
  return `${title}: ${countCards(cards)}\n${lines.join('')}`;
};

const useGetDecklist = (deckList: DeckList) => {
  const formattedPokemon = formatCards(deckList.pokemon);
  const formattedTrainers = formatCards(deckList.trainer);
  const formattedEnergy = formatCards(deckList.energy);
  const formattedUnknown = formatCards(deckList.unknown);

  const formattedCards = [
    ...formattedPokemon,
    ...formattedTrainers,
    ...formattedEnergy,
    ...formattedUnknown,
  ];

  const listAsString = useMemo(() => {
    const sections = [
      formatSection('Pokémon', formattedPokemon),
      formatSection('Trainers', formattedTrainers),
      formatSection('Energy', formattedEnergy),
    ];

    if (formattedUnknown.length) {
      sections.push(formatSection('Unknown', formattedUnknown, true));
    }

    return sections.join('\n');
  }, [formattedEnergy, formattedPokemon, formattedTrainers, formattedUnknown]);

  return { list: deckList, formattedCards, listAsString };
};

export const DecklistGrid: FC<DecklistGridProps> = ({ decklist }) => {
  const [copied, setCopied] = useState(false);

  const { formattedCards, listAsString } = useGetDecklist(decklist);
  const handleOnCopy = useCallback(() => {
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
    }, 2000);
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            Decklist ({formattedCards.length} cards)
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Click on any card to view details
          </p>
        </div>
        <CopyToClipboard text={listAsString} onCopy={handleOnCopy}>
          <Button>{copied ? 'Copied!' : 'Copy Decklist'}</Button>
        </CopyToClipboard>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
        {formattedCards.map(card => (
          <Link
            key={`${card.name}-${card.set}-${card.number}`}
            to={`/expansions/${setMap[card.set] || card.set.toLowerCase()}/cards/${setMap[card.set]}-${card.number}`}
            className="group relative aspect-[2.5/3.5] w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm transition-all duration-200 hover:scale-105 hover:shadow-lg dark:border-gray-700 dark:bg-gray-800"
          >
            <CardImage src={card.image} alt={card.name} />

            {/* Card count badge */}
            <div className="absolute bottom-1 right-1 inline-flex h-6 w-6 items-center justify-center overflow-hidden rounded-full bg-white/90 shadow-sm dark:bg-gray-800/90">
              <span className="text-xs font-semibold text-gray-900 dark:text-white">
                {card.count}
              </span>
            </div>

            {/* Hover overlay with card name */}
            <div className="absolute inset-0 bg-black/0 transition-all duration-200 group-hover:bg-black/60">
              <div className="flex h-full items-end p-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                <div className="text-center">
                  <p className="text-xs font-medium text-white drop-shadow-lg">
                    {card.name}
                  </p>
                  <p className="text-xs text-gray-200 drop-shadow-lg">
                    {card.set} #{card.number}
                  </p>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};
