export const SUITS = ["S", "C", "D", "H"] as const;
export const SUIT_LABELS: Record<Suit, string> = {
  S: "♠",
  C: "♣",
  D: "♦",
  H: "♥",
};

export const RANKS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] as const;

export type Suit = (typeof SUITS)[number];
export type RoomStatus = "lobby" | "active" | "finished";
export type ComboType = "single" | "pair" | "triple" | "quad" | "straight" | "double-straight";

export type RoomSettings = {
  showCardCounts: boolean;
};

export type RoomEffectType = "play-two" | "chop-two";

export type RoomEffect = {
  id: string;
  type: RoomEffectType;
  actorName: string;
  message: string;
};

export type Card = {
  id: string;
  rank: number;
  suit: Suit;
};

export type Combination = {
  type: ComboType;
  cards: string[];
  highCard: Card;
  length: number;
  pairCount?: number;
  isBomb: boolean;
};

export type PlayerState = {
  id: string;
  name: string;
  seat: number;
  hand: string[];
  finishedAt: string | null;
};

export type PlayedTrick = {
  cards: string[];
  byPlayerId: string;
  combo: Combination;
};

export type RoomState = {
  code: string;
  createdAt: string;
  updatedAt: string;
  status: RoomStatus;
  hostPlayerId: string;
  players: PlayerState[];
  turnPlayerId: string | null;
  currentTrick: PlayedTrick | null;
  passedPlayerIds: string[];
  winnerOrder: string[];
  previousWinnerPlayerId: string | null;
  handNumber: number;
  log: string[];
  settings: RoomSettings;
  lastEffect: RoomEffect | null;
};

export type PublicPlayerState = {
  id: string;
  name: string;
  seat: number;
  cardCount: number;
  finishedAt: string | null;
  isSelf: boolean;
  hand: string[] | null;
};

export type PublicRoomState = {
  code: string;
  createdAt: string;
  updatedAt: string;
  status: RoomStatus;
  hostPlayerId: string;
  turnPlayerId: string | null;
  currentTrick: PlayedTrick | null;
  passedPlayerIds: string[];
  winnerOrder: string[];
  previousWinnerPlayerId: string | null;
  handNumber: number;
  log: string[];
  settings: RoomSettings;
  lastEffect: RoomEffect | null;
  players: PublicPlayerState[];
};

const SUIT_ORDER: Record<Suit, number> = {
  S: 0,
  C: 1,
  D: 2,
  H: 3,
};

const FACE_LABELS: Record<number, string> = {
  11: "J",
  12: "Q",
  13: "K",
  14: "A",
  15: "2",
};

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  showCardCounts: true,
};

function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${String(value)}`);
}

export function cardLabel(cardId: string): string {
  const card = parseCard(cardId);
  return `${FACE_LABELS[card.rank] ?? String(card.rank)}${SUIT_LABELS[card.suit]}`;
}

export function comboLabel(combo: Combination | null): string {
  if (!combo) {
    return "No cards on table";
  }

  switch (combo.type) {
    case "single":
      return `Single ${cardLabel(combo.cards[0])}`;
    case "pair":
      return `Pair of ${rankLabel(parseCard(combo.cards[0]).rank)}s`;
    case "triple":
      return `Triple ${rankLabel(parseCard(combo.cards[0]).rank)}s`;
    case "quad":
      return `Four of a kind · ${rankLabel(parseCard(combo.cards[0]).rank)}s`;
    case "straight":
      return `Straight · ${combo.cards.map(cardLabel).join(" ")}`;
    case "double-straight":
      return `Double straight · ${combo.cards.map(cardLabel).join(" ")}`;
    default:
      return assertNever(combo.type);
  }
}

export function rankLabel(rank: number): string {
  return FACE_LABELS[rank] ?? String(rank);
}

function rankAssetToken(rank: number) {
  if (rank === 14) {
    return "ace";
  }

  if (rank === 13) {
    return "king";
  }

  if (rank === 12) {
    return "queen";
  }

  if (rank === 11) {
    return "jack";
  }

  return String(rank);
}

function suitAssetToken(suit: Suit) {
  switch (suit) {
    case "S":
      return "spades";
    case "C":
      return "clubs";
    case "D":
      return "diamonds";
    case "H":
      return "hearts";
    default:
      return assertNever(suit);
  }
}

export function cardImageUrl(cardId: string) {
  const card = parseCard(cardId);
  return `/cards/vector-playing-cards/faces/${rankAssetToken(card.rank)}_of_${suitAssetToken(card.suit)}.svg`;
}

export function cardBackImageUrl() {
  return "/cards/vector-playing-cards/back.svg";
}

export function parseCard(cardId: string): Card {
  const suit = cardId.slice(-1) as Suit;
  const rankToken = cardId.slice(0, -1);
  const rank = rankToken === "A" ? 14 : rankToken === "K" ? 13 : rankToken === "Q" ? 12 : rankToken === "J" ? 11 : rankToken === "2" ? 15 : Number(rankToken);

  if (!SUITS.includes(suit) || !Number.isFinite(rank)) {
    throw new Error(`Invalid card: ${cardId}`);
  }

  return { id: cardId, rank, suit };
}

export function compareCards(a: Card, b: Card): number {
  if (a.rank !== b.rank) {
    return a.rank - b.rank;
  }

  return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
}

export function sortCardIds(cardIds: string[]): string[] {
  return [...cardIds].sort((left, right) => compareCards(parseCard(left), parseCard(right)));
}

export function createDeck(): string[] {
  const deck: string[] = [];

  for (const rank of RANKS) {
    for (const suit of SUITS) {
      deck.push(`${rankLabel(rank)}${suit}`);
    }
  }

  return deck;
}

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}

function highestCard(cardIds: string[]): Card {
  return sortCardIds(cardIds).map(parseCard).at(-1)!;
}

function isConsecutive(ranks: number[]): boolean {
  for (let index = 1; index < ranks.length; index += 1) {
    if (ranks[index] !== ranks[index - 1] + 1) {
      return false;
    }
  }

  return true;
}

export function classifyCombination(cardIds: string[]): Combination | null {
  if (cardIds.length === 0) {
    return null;
  }

  const sorted = sortCardIds(cardIds);
  const cards = sorted.map(parseCard);
  const rankGroups = new Map<number, Card[]>();

  for (const card of cards) {
    const group = rankGroups.get(card.rank) ?? [];
    group.push(card);
    rankGroups.set(card.rank, group);
  }

  const groupEntries = [...rankGroups.entries()].sort((a, b) => a[0] - b[0]);

  if (cards.length === 1) {
    return { type: "single", cards: sorted, highCard: cards[0], length: 1, isBomb: false };
  }

  if (groupEntries.length === 1) {
    const high = highestCard(sorted);

    if (cards.length === 2) {
      return { type: "pair", cards: sorted, highCard: high, length: 2, isBomb: false };
    }

    if (cards.length === 3) {
      return { type: "triple", cards: sorted, highCard: high, length: 3, isBomb: false };
    }

    if (cards.length === 4) {
      return { type: "quad", cards: sorted, highCard: high, length: 4, isBomb: true };
    }
  }

  const uniqueRanks = groupEntries.map(([rank]) => rank);
  const allSingles = groupEntries.every(([, groupedCards]) => groupedCards.length === 1);
  if (cards.length >= 3 && allSingles && !uniqueRanks.includes(15) && isConsecutive(uniqueRanks)) {
    return {
      type: "straight",
      cards: sorted,
      highCard: highestCard(sorted),
      length: cards.length,
      isBomb: false,
    };
  }

  const allPairs = groupEntries.every(([, groupedCards]) => groupedCards.length === 2);
  if (cards.length >= 6 && cards.length % 2 === 0 && allPairs && !uniqueRanks.includes(15) && isConsecutive(uniqueRanks)) {
    return {
      type: "double-straight",
      cards: sorted,
      highCard: highestCard(groupEntries.at(-1)![1].map((card) => card.id)),
      length: cards.length,
      pairCount: cards.length / 2,
      isBomb: true,
    };
  }

  return null;
}

function compareHighCard(left: Combination, right: Combination): number {
  return compareCards(left.highCard, right.highCard);
}

function isTwoCombination(combo: Combination): boolean {
  if (combo.type === "single") {
    return parseCard(combo.cards[0]).rank === 15;
  }

  if (combo.type === "pair" || combo.type === "triple") {
    return parseCard(combo.cards[0]).rank === 15;
  }

  return false;
}

export function comboContainsTwo(combo: Combination) {
  return combo.cards.some((cardId) => parseCard(cardId).rank === 15);
}

function buildEffect(type: RoomEffectType, actorName: string, message: string): RoomEffect {
  return {
    id: crypto.randomUUID(),
    type,
    actorName,
    message,
  };
}

function bombThresholdForTwo(combo: Combination): number | null {
  if (!isTwoCombination(combo)) {
    return null;
  }

  if (combo.type === "single") {
    return 3;
  }

  if (combo.type === "pair") {
    return 4;
  }

  if (combo.type === "triple") {
    return 5;
  }

  return null;
}

export function canBeat(current: Combination, candidate: Combination): boolean {
  if (current.type === candidate.type) {
    if (current.type === "straight") {
      return current.length === candidate.length && compareHighCard(candidate, current) > 0;
    }

    if (current.type === "double-straight") {
      if (current.length === candidate.length) {
        return compareHighCard(candidate, current) > 0;
      }

      return current.isBomb && candidate.isBomb && (candidate.pairCount ?? 0) > (current.pairCount ?? 0);
    }

    return compareHighCard(candidate, current) > 0;
  }

  if (isTwoCombination(current) && candidate.isBomb) {
    if (candidate.type === "quad") {
      return current.type === "single";
    }

    if (candidate.type === "double-straight") {
      const threshold = bombThresholdForTwo(current);
      return threshold !== null && (candidate.pairCount ?? 0) >= threshold;
    }
  }

  return false;
}

export function nextActivePlayerId(players: PlayerState[], fromPlayerId: string): string | null {
  const activePlayers = players.filter((player) => player.finishedAt === null);
  if (activePlayers.length <= 1) {
    return null;
  }

  const sorted = [...players].sort((a, b) => a.seat - b.seat);
  const currentIndex = sorted.findIndex((player) => player.id === fromPlayerId);
  if (currentIndex === -1) {
    return activePlayers[0]?.id ?? null;
  }

  for (let offset = 1; offset <= sorted.length; offset += 1) {
    const candidate = sorted[(currentIndex + offset) % sorted.length];
    if (candidate.finishedAt === null) {
      return candidate.id;
    }
  }

  return null;
}

function eligibleAfterPlay(room: RoomState, fromPlayerId: string): string | null {
  const activePlayers = room.players.filter((player) => player.finishedAt === null);
  if (activePlayers.length <= 1) {
    return null;
  }

  const sorted = [...room.players].sort((a, b) => a.seat - b.seat);
  const currentIndex = sorted.findIndex((player) => player.id === fromPlayerId);

  for (let offset = 1; offset <= sorted.length; offset += 1) {
    const candidate = sorted[(currentIndex + offset) % sorted.length];
    if (candidate.finishedAt === null && !room.passedPlayerIds.includes(candidate.id)) {
      return candidate.id;
    }
  }

  return null;
}

function appendLog(room: RoomState, message: string): RoomState {
  return {
    ...room,
    log: [message, ...room.log].slice(0, 14),
  };
}

export function updateRoomSettings(room: RoomState, settings: Partial<RoomSettings>): RoomState {
  const nextShowCardCounts = settings.showCardCounts ?? room.settings.showCardCounts;

  return appendLog(
    {
      ...room,
      settings: {
        ...room.settings,
        ...settings,
      },
    },
    `Room settings updated. Card counts are ${nextShowCardCounts ? "visible" : "hidden"}.`,
  );
}

export function startHand(room: RoomState): RoomState {
  const playerIds = [...room.players].sort((a, b) => a.seat - b.seat).map((player) => player.id);
  const deck = shuffle(createDeck());
  const hands = new Map<string, string[]>();

  playerIds.forEach((playerId, index) => {
    hands.set(playerId, sortCardIds(deck.slice(index * 13, (index + 1) * 13)));
  });

  let startingPlayerId = room.previousWinnerPlayerId;
  if (!startingPlayerId) {
    const threeOfSpadesOwner = [...hands.entries()].find(([, hand]) => hand.includes("3S"));
    startingPlayerId = threeOfSpadesOwner?.[0] ?? playerIds[0];
  }

  return appendLog(
    {
      ...room,
      status: "active",
      handNumber: room.handNumber + 1,
      currentTrick: null,
      passedPlayerIds: [],
      winnerOrder: [],
      turnPlayerId: startingPlayerId,
      lastEffect: null,
      players: room.players.map((player) => ({
        ...player,
        hand: hands.get(player.id) ?? [],
        finishedAt: null,
      })),
    },
    `Hand ${room.handNumber + 1} started. ${room.players.find((player) => player.id === startingPlayerId)?.name ?? "A player"} leads.`,
  );
}

function isFirstOpeningMove(room: RoomState): boolean {
  return room.handNumber === 1 && room.currentTrick === null && room.previousWinnerPlayerId === null;
}

export function playCards(room: RoomState, playerId: string, selectedCardIds: string[]): RoomState {
  if (room.status !== "active") {
    throw new Error("The hand has not started yet.");
  }

  if (room.turnPlayerId !== playerId) {
    throw new Error("It is not your turn.");
  }

  if (room.passedPlayerIds.includes(playerId)) {
    throw new Error("You already passed on this pile.");
  }

  const player = room.players.find((entry) => entry.id === playerId);
  if (!player || player.finishedAt !== null) {
    throw new Error("Player is not active.");
  }

  const selected = sortCardIds(selectedCardIds);
  if (selected.length === 0) {
    throw new Error("Select at least one card.");
  }

  const handSet = new Set(player.hand);
  if (!selected.every((cardId) => handSet.has(cardId))) {
    throw new Error("You can only play cards from your hand.");
  }

  const combo = classifyCombination(selected);
  if (!combo) {
    throw new Error("That is not a valid Southern Tiến Lên combination.");
  }

  if (isFirstOpeningMove(room) && !selected.includes("3S")) {
    throw new Error("The first play of the first hand must include the 3♠.");
  }

  if (room.currentTrick && !canBeat(room.currentTrick.combo, combo)) {
    throw new Error("Your play does not beat the current combination.");
  }

  const chopTwo = Boolean(room.currentTrick && isTwoCombination(room.currentTrick.combo) && combo.isBomb);
  const playedTwo = comboContainsTwo(combo);

  const updatedPlayers = room.players.map((entry) => {
    if (entry.id !== playerId) {
      return entry;
    }

    const remaining = entry.hand.filter((cardId) => !selected.includes(cardId));
    return {
      ...entry,
      hand: remaining,
      finishedAt: remaining.length === 0 ? new Date().toISOString() : null,
    };
  });

  const updatedPlayer = updatedPlayers.find((entry) => entry.id === playerId)!;
  let nextRoom: RoomState = appendLog(
    {
      ...room,
      players: updatedPlayers,
      currentTrick: {
        cards: selected,
        byPlayerId: playerId,
        combo,
      },
      lastEffect: chopTwo
        ? buildEffect("chop-two", player.name, `${player.name} chopped a 2.`)
        : playedTwo
          ? buildEffect("play-two", player.name, `${player.name} slammed a 2 on the table.`)
          : room.lastEffect,
    },
    `${player.name} played ${comboLabel(combo)}.`,
  );

  if (updatedPlayer.finishedAt && !nextRoom.winnerOrder.includes(playerId)) {
    nextRoom = appendLog(
      {
        ...nextRoom,
        winnerOrder: [...nextRoom.winnerOrder, playerId],
      },
      `${player.name} is out.`,
    );
  }

  const activePlayers = nextRoom.players.filter((entry) => entry.finishedAt === null);
  if (activePlayers.length <= 1) {
    return appendLog(
      {
        ...nextRoom,
        status: "finished",
        turnPlayerId: null,
        previousWinnerPlayerId: nextRoom.winnerOrder[0] ?? playerId,
      },
      `${player.name} wins the hand. Everyone else is out except the last player standing.`,
    );
  }

  const nextPlayerId = eligibleAfterPlay(nextRoom, playerId);
  if (!nextPlayerId) {
    const leadPlayerId = nextRoom.currentTrick?.byPlayerId ?? playerId;
    const freshLeader = nextRoom.players.find((entry) => entry.id === leadPlayerId)?.finishedAt === null
      ? leadPlayerId
      : nextActivePlayerId(nextRoom.players, leadPlayerId);

    return appendLog(
      {
        ...nextRoom,
        currentTrick: null,
        passedPlayerIds: [],
        turnPlayerId: freshLeader,
        previousWinnerPlayerId: nextRoom.previousWinnerPlayerId,
      },
      `Pile cleared. ${nextRoom.players.find((entry) => entry.id === freshLeader)?.name ?? "Next player"} leads.`,
    );
  }

  return {
    ...nextRoom,
    turnPlayerId: nextPlayerId,
  };
}

export function passTurn(room: RoomState, playerId: string): RoomState {
  if (room.status !== "active") {
    throw new Error("The hand has not started yet.");
  }

  if (!room.currentTrick) {
    throw new Error("You cannot pass on an empty table.");
  }

  if (room.turnPlayerId !== playerId) {
    throw new Error("It is not your turn.");
  }

  if (room.passedPlayerIds.includes(playerId)) {
    throw new Error("You already passed on this pile.");
  }

  const player = room.players.find((entry) => entry.id === playerId);
  if (!player || player.finishedAt !== null) {
    throw new Error("Player is not active.");
  }

  const nextRoom = appendLog(
    {
      ...room,
      passedPlayerIds: [...room.passedPlayerIds, playerId],
    },
    `${player.name} passed.`,
  );

  const nextPlayerId = eligibleAfterPlay(nextRoom, playerId);
  if (nextPlayerId) {
    return {
      ...nextRoom,
      turnPlayerId: nextPlayerId,
    };
  }

  const leadPlayerId = nextRoom.currentTrick?.byPlayerId ?? playerId;
  const freshLeader = nextRoom.players.find((entry) => entry.id === leadPlayerId)?.finishedAt === null
    ? leadPlayerId
    : nextActivePlayerId(nextRoom.players, leadPlayerId);

  return appendLog(
    {
      ...nextRoom,
      currentTrick: null,
      passedPlayerIds: [],
      turnPlayerId: freshLeader,
    },
    `Pile cleared. ${nextRoom.players.find((entry) => entry.id === freshLeader)?.name ?? "Next player"} leads.`,
  );
}

export function makePublicRoomState(room: RoomState, viewerPlayerId: string | null): PublicRoomState {
  return {
    code: room.code,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
    status: room.status,
    hostPlayerId: room.hostPlayerId,
    turnPlayerId: room.turnPlayerId,
    currentTrick: room.currentTrick,
    passedPlayerIds: room.passedPlayerIds,
    winnerOrder: room.winnerOrder,
    previousWinnerPlayerId: room.previousWinnerPlayerId,
    handNumber: room.handNumber,
    log: room.log,
    settings: room.settings,
    lastEffect: room.lastEffect,
    players: [...room.players]
      .sort((a, b) => a.seat - b.seat)
      .map((player) => ({
        id: player.id,
        name: player.name,
        seat: player.seat,
        cardCount: player.hand.length,
        finishedAt: player.finishedAt,
        isSelf: player.id === viewerPlayerId,
        hand: player.id === viewerPlayerId ? player.hand : null,
      })),
  };
}

export function createEmptyRoom(code: string, hostPlayerId: string, hostName: string): RoomState {
  const now = new Date().toISOString();
  return {
    code,
    createdAt: now,
    updatedAt: now,
    status: "lobby",
    hostPlayerId,
    players: [
      {
        id: hostPlayerId,
        name: hostName,
        seat: 0,
        hand: [],
        finishedAt: null,
      },
    ],
    turnPlayerId: null,
    currentTrick: null,
    passedPlayerIds: [],
    winnerOrder: [],
    previousWinnerPlayerId: null,
    handNumber: 0,
    settings: DEFAULT_ROOM_SETTINGS,
    lastEffect: null,
    log: [`${hostName} created room ${code}.`],
  };
}

export function addPlayerToRoom(room: RoomState, playerId: string, playerName: string): RoomState {
  const existing = room.players.find((player) => player.id === playerId);
  if (existing) {
    return appendLog(
      {
        ...room,
        players: room.players.map((player) =>
          player.id === playerId
            ? {
                ...player,
                name: playerName,
              }
            : player,
        ),
      },
      `${playerName} rejoined the room.`,
    );
  }

  if (room.status !== "lobby") {
    throw new Error("This room is already in progress.");
  }

  if (room.players.length >= 4) {
    throw new Error("This room is full.");
  }

  const takenSeats = new Set(room.players.map((player) => player.seat));
  const seat = [0, 1, 2, 3].find((value) => !takenSeats.has(value));
  if (seat === undefined) {
    throw new Error("No seat available.");
  }

  return appendLog(
    {
      ...room,
      players: [
        ...room.players,
        {
          id: playerId,
          name: playerName,
          seat,
          hand: [],
          finishedAt: null,
        },
      ],
    },
    `${playerName} joined the room.`,
  );
}
