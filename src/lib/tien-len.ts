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
  showPlayedCards: boolean;
  turnSeconds: number;
};

export type RoomEffectType = "play-two" | "chop-two";

export type RoomEffect = {
  id: string;
  type: RoomEffectType;
  actorName: string;
  message: string;
  createdAt: string;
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

export type PlayedHistoryEntry = {
  id: string;
  handNumber: number;
  byPlayerId: string;
  byPlayerName: string;
  cards: string[];
  combo: Combination;
  createdAt: string;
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
  playedHistory: PlayedHistoryEntry[];
  turnStartedAt: string | null;
  turnDeadlineAt: string | null;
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
  playedHistory: PlayedHistoryEntry[];
  turnStartedAt: string | null;
  turnDeadlineAt: string | null;
  players: PublicPlayerState[];
};

export type RoomSummary = {
  code: string;
  status: RoomStatus;
  playerCount: number;
  maxPlayers: number;
  updatedAt: string;
  createdAt: string;
  handNumber: number;
  hostName: string;
  isJoinable: boolean;
  isObservable: boolean;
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
  showPlayedCards: false,
  turnSeconds: 20,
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

export function comboTypeLabel(combo: Combination | null): string {
  if (!combo) {
    return "Free lead";
  }

  switch (combo.type) {
    case "single":
      return "Single";
    case "pair":
      return "Pair";
    case "triple":
      return "Triple";
    case "quad":
      return "Four of a kind";
    case "straight":
      return `Straight · ${combo.length}`;
    case "double-straight":
      return `Double straight · ${combo.pairCount ?? combo.length / 2} pairs`;
    default:
      return assertNever(combo.type);
  }
}

function rankAssetToken(rank: number) {
  if (rank === 15) {
    return "2";
  }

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
    createdAt: new Date().toISOString(),
  };
}

function normalizeRoomEffect(effect: RoomEffect | null | undefined, fallbackCreatedAt: string): RoomEffect | null {
  if (!effect) {
    return null;
  }

  return {
    ...effect,
    createdAt: effect.createdAt ?? fallbackCreatedAt,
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
    log: [message, ...room.log].slice(0, 40),
  };
}

function computeTurnTimes(turnSeconds: number) {
  const startedAt = new Date().toISOString();
  return {
    turnStartedAt: startedAt,
    turnDeadlineAt: new Date(Date.now() + turnSeconds * 1000).toISOString(),
  };
}

function setTurn(room: RoomState, nextPlayerId: string | null): RoomState {
  if (!nextPlayerId) {
    return {
      ...room,
      turnPlayerId: null,
      turnStartedAt: null,
      turnDeadlineAt: null,
    };
  }

  return {
    ...room,
    turnPlayerId: nextPlayerId,
    ...computeTurnTimes(room.settings.turnSeconds),
  };
}

function recordPlayedHistory(room: RoomState, player: PlayerState, combo: Combination, cards: string[]): RoomState {
  return {
    ...room,
    playedHistory: [
      {
        id: crypto.randomUUID(),
        handNumber: room.handNumber,
        byPlayerId: player.id,
        byPlayerName: player.name,
        cards,
        combo,
        createdAt: new Date().toISOString(),
      },
      ...room.playedHistory,
    ].slice(0, 120),
  };
}

function effectiveFirstOpeningMove(room: RoomState): boolean {
  return room.handNumber === 1 && room.currentTrick === null && room.playedHistory.length === 0;
}

function lowestOpeningPlay(room: RoomState, player: PlayerState): string[] {
  const sortedHand = sortCardIds(player.hand);
  if (effectiveFirstOpeningMove(room) && sortedHand.includes("3S")) {
    return ["3S"];
  }

  return [sortedHand[0]];
}

export function updateRoomSettings(room: RoomState, settings: Partial<RoomSettings>): RoomState {
  const nextSettings: RoomSettings = {
    ...room.settings,
    ...settings,
    turnSeconds: Math.min(120, Math.max(5, Math.floor(settings.turnSeconds ?? room.settings.turnSeconds))),
  };

  return appendLog(
    {
      ...room,
      settings: nextSettings,
      ...(room.turnPlayerId ? computeTurnTimes(nextSettings.turnSeconds) : {}),
    },
    `Room settings updated. Card counts ${nextSettings.showCardCounts ? "on" : "off"}, played-card history ${nextSettings.showPlayedCards ? "on" : "off"}, turn timer ${nextSettings.turnSeconds}s.`,
  );
}

export function startHand(room: RoomState): RoomState {
  const seatedPlayers = [...room.players].sort((a, b) => a.seat - b.seat);
  const playerIds = seatedPlayers.map((player) => player.id);
  const cardsPerPlayer = 13;
  const fullDeck = shuffle(createDeck());
  const dealtCount = playerIds.length * cardsPerPlayer;
  const deck = [...fullDeck];
  const threeOfSpadesIndex = deck.indexOf("3S");

  if (threeOfSpadesIndex >= dealtCount && threeOfSpadesIndex !== -1) {
    [deck[0], deck[threeOfSpadesIndex]] = [deck[threeOfSpadesIndex], deck[0]];
  }

  const hands = new Map<string, string[]>();
  playerIds.forEach((playerId, index) => {
    hands.set(playerId, sortCardIds(deck.slice(index * cardsPerPlayer, (index + 1) * cardsPerPlayer)));
  });

  let startingPlayerId = room.previousWinnerPlayerId;
  if (!startingPlayerId) {
    const threeOfSpadesOwner = [...hands.entries()].find(([, hand]) => hand.includes("3S"));
    startingPlayerId = threeOfSpadesOwner?.[0] ?? playerIds[0];
  }

  const nextRoom = setTurn(
    {
      ...room,
      status: "active",
      handNumber: room.handNumber + 1,
      currentTrick: null,
      passedPlayerIds: [],
      winnerOrder: [],
      lastEffect: null,
      playedHistory: [],
      players: room.players.map((player) => ({
        ...player,
        hand: hands.get(player.id) ?? [],
        finishedAt: null,
      })),
    },
    startingPlayerId,
  );

  return appendLog(
    nextRoom,
    `Hand ${room.handNumber + 1} started with ${playerIds.length} players. ${room.players.find((player) => player.id === startingPlayerId)?.name ?? "A player"} leads.`,
  );
}

function isFirstOpeningMove(room: RoomState): boolean {
  return effectiveFirstOpeningMove(room);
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
    recordPlayedHistory(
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
      player,
      combo,
      selected,
    ),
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
      setTurn(
        {
          ...nextRoom,
          status: "finished",
          previousWinnerPlayerId: nextRoom.winnerOrder[0] ?? playerId,
        },
        null,
      ),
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
      setTurn(
        {
          ...nextRoom,
          currentTrick: null,
          passedPlayerIds: [],
          previousWinnerPlayerId: nextRoom.previousWinnerPlayerId,
        },
        freshLeader,
      ),
      `Pile cleared. ${nextRoom.players.find((entry) => entry.id === freshLeader)?.name ?? "Next player"} leads.`,
    );
  }

  return setTurn(nextRoom, nextPlayerId);
}

export function passTurn(room: RoomState, playerId: string, reason: "manual" | "timeout" = "manual"): RoomState {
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
    reason === "timeout" ? `${player.name} timed out and auto-passed.` : `${player.name} passed.`,
  );

  const nextPlayerId = eligibleAfterPlay(nextRoom, playerId);
  if (nextPlayerId) {
    return setTurn(nextRoom, nextPlayerId);
  }

  const leadPlayerId = nextRoom.currentTrick?.byPlayerId ?? playerId;
  const freshLeader = nextRoom.players.find((entry) => entry.id === leadPlayerId)?.finishedAt === null
    ? leadPlayerId
    : nextActivePlayerId(nextRoom.players, leadPlayerId);

  return appendLog(
    setTurn(
      {
        ...nextRoom,
        currentTrick: null,
        passedPlayerIds: [],
      },
      freshLeader,
    ),
    `Pile cleared. ${nextRoom.players.find((entry) => entry.id === freshLeader)?.name ?? "Next player"} leads.`,
  );
}

export function normalizeRoomState(room: RoomState): RoomState {
  const normalizedSettings: RoomSettings = {
    ...DEFAULT_ROOM_SETTINGS,
    ...(room.settings ?? {}),
  };

  const needsTurnTimer = room.status === "active" && Boolean(room.turnPlayerId) && (!room.turnStartedAt || !room.turnDeadlineAt);
  const turnTimes = needsTurnTimer
    ? {
        turnStartedAt: new Date().toISOString(),
        turnDeadlineAt: new Date(Date.now() + normalizedSettings.turnSeconds * 1000).toISOString(),
      }
    : {
        turnStartedAt: room.turnStartedAt ?? null,
        turnDeadlineAt: room.turnDeadlineAt ?? null,
      };

  return {
    ...room,
    passedPlayerIds: room.passedPlayerIds ?? [],
    winnerOrder: room.winnerOrder ?? [],
    previousWinnerPlayerId: room.previousWinnerPlayerId ?? null,
    handNumber: room.handNumber ?? 0,
    log: room.log ?? [],
    settings: normalizedSettings,
    lastEffect: normalizeRoomEffect(room.lastEffect, room.updatedAt ?? room.createdAt ?? new Date(0).toISOString()),
    playedHistory: room.playedHistory ?? [],
    players: (room.players ?? []).map((player) => ({
      ...player,
      hand: player.hand ?? [],
      finishedAt: player.finishedAt ?? null,
    })),
    ...turnTimes,
  };
}

export function resolveExpiredTurn(room: RoomState, now = Date.now()): RoomState {
  let nextRoom = room;

  while (
    nextRoom.status === "active" &&
    nextRoom.turnPlayerId &&
    nextRoom.turnDeadlineAt &&
    Date.parse(nextRoom.turnDeadlineAt) <= now
  ) {
    const player = nextRoom.players.find((entry) => entry.id === nextRoom.turnPlayerId && entry.finishedAt === null);
    if (!player) {
      nextRoom = setTurn(nextRoom, nextActivePlayerId(nextRoom.players, nextRoom.turnPlayerId));
      break;
    }

    if (nextRoom.currentTrick) {
      nextRoom = passTurn(nextRoom, player.id, "timeout");
      continue;
    }

    const openingCards = lowestOpeningPlay(nextRoom, player);
    nextRoom = appendLog(playCards(nextRoom, player.id, openingCards), `${player.name} timed out, so the table auto-played the lowest legal opener.`);
  }

  return nextRoom;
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
    playedHistory: room.playedHistory,
    turnStartedAt: room.turnStartedAt,
    turnDeadlineAt: room.turnDeadlineAt,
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

export function makeRoomSummary(room: RoomState): RoomSummary {
  return {
    code: room.code,
    status: room.status,
    playerCount: room.players.length,
    maxPlayers: 4,
    updatedAt: room.updatedAt,
    createdAt: room.createdAt,
    handNumber: room.handNumber,
    hostName: room.players.find((player) => player.id === room.hostPlayerId)?.name ?? "Host",
    isJoinable: room.status === "lobby" && room.players.length < 4,
    isObservable: room.status === "active" || room.players.length >= 4,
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
    playedHistory: [],
    turnStartedAt: null,
    turnDeadlineAt: null,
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
