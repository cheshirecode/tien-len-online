"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  cardBackImageUrl,
  cardImageUrl,
  cardLabel,
  classifyCombination,
  comboContainsTwo,
  comboLabel,
  type Combination,
  type PublicPlayerState,
  type PublicRoomState,
  type RoomEffect,
} from "@/lib/tien-len";

function roomStorageKey(code: string) {
  return `tien-len-room:${code.toUpperCase()}`;
}

type RoomClientProps = {
  code: string;
};

type SeatPosition = "bottom" | "right" | "top" | "left";

const seatPositionClasses: Record<SeatPosition, string> = {
  bottom: "left-1/2 bottom-4 w-[min(26rem,calc(100%-2rem))] -translate-x-1/2",
  right: "right-4 top-1/2 w-52 -translate-y-1/2",
  top: "left-1/2 top-4 w-[min(22rem,calc(100%-2rem))] -translate-x-1/2",
  left: "left-4 top-1/2 w-52 -translate-y-1/2",
};

function syncHandOrder(currentOrder: string[], nextHand: string[]) {
  const kept = currentOrder.filter((cardId) => nextHand.includes(cardId));

  for (const cardId of nextHand) {
    if (!kept.includes(cardId)) {
      kept.push(cardId);
    }
  }

  return kept;
}

function reorderCards(items: string[], fromId: string, toId: string) {
  const fromIndex = items.indexOf(fromId);
  const toIndex = items.indexOf(toId);

  if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) {
    return items;
  }

  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

function effectEmoji(effect: RoomEffect) {
  return effect.type === "chop-two" ? "💥⚡🐷" : "🐷✨";
}

function effectTitle(effect: RoomEffect) {
  return effect.type === "chop-two" ? "CHẶT HEO!" : "HEO LÊN BÀN!";
}

function visualSeatPosition(playerSeat: number, anchorSeat: number): SeatPosition {
  const offset = (playerSeat - anchorSeat + 4) % 4;
  return ["bottom", "right", "top", "left"][offset] as SeatPosition;
}

function CardBackFan({ count }: { count: number }) {
  const visible = Math.min(Math.max(count, 1), 4);

  return (
    <div className="relative h-16 w-24">
      {Array.from({ length: visible }).map((_, index) => (
        <Image
          key={index}
          src={cardBackImageUrl()}
          alt="Card back"
          width={48}
          height={64}
          unoptimized
          className="absolute top-0 h-16 w-12 rounded-lg object-cover shadow-lg"
          style={{
            left: `${index * 14}px`,
            transform: `rotate(${(index - (visible - 1) / 2) * 5}deg)`,
          }}
        />
      ))}
    </div>
  );
}

function PlayerSeat({
  player,
  room,
  viewerPlayerId,
  seatPosition,
}: {
  player: PublicPlayerState;
  room: PublicRoomState;
  viewerPlayerId: string | null;
  seatPosition: SeatPosition;
}) {
  const isTurn = room.turnPlayerId === player.id;
  const isPassed = room.passedPlayerIds.includes(player.id);
  const showCount = room.settings.showCardCounts;

  return (
    <div
      className={`absolute ${seatPositionClasses[seatPosition]} rounded-3xl border border-white/12 bg-slate-950/72 p-3 shadow-2xl backdrop-blur ${
        isTurn ? "ring-2 ring-emerald-300/70" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-base font-semibold text-white">
            {player.name}
            {player.id === viewerPlayerId ? " · You" : ""}
          </div>
          <div className="mt-1 flex flex-wrap gap-2 text-[11px] uppercase tracking-[0.22em] text-white/40">
            <span>Seat {player.seat + 1}</span>
            {isTurn ? <span className="text-emerald-300">Turn</span> : null}
            {isPassed ? <span className="text-amber-200">Passed</span> : null}
            {player.finishedAt ? <span className="text-sky-200">Out</span> : null}
          </div>
        </div>
        <div className="text-right text-sm text-white/72">
          <div className="rounded-full border border-white/12 bg-white/8 px-3 py-1">
            {showCount ? `${player.cardCount} cards` : player.isSelf ? `${player.cardCount} cards` : "Cards hidden"}
          </div>
        </div>
      </div>
      {!player.isSelf ? (
        <div className="mt-3 flex justify-center">
          <CardBackFan count={player.cardCount} />
        </div>
      ) : null}
    </div>
  );
}

export function RoomClient({ code }: RoomClientProps) {
  const [room, setRoom] = useState<PublicRoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [joinName, setJoinName] = useState("");
  const [selectedCards, setSelectedCards] = useState<string[]>([]);
  const [handOrder, setHandOrder] = useState<string[]>([]);
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [asideOpen, setAsideOpen] = useState(true);
  const [activeEffect, setActiveEffect] = useState<RoomEffect | null>(null);
  const [seenEffectId, setSeenEffectId] = useState<string | null>(null);

  const selectionCombo = useMemo<Combination | null>(() => classifyCombination(selectedCards), [selectedCards]);
  const selfPlayer = room?.players.find((player) => player.id === playerId) ?? null;
  const viewerHasSeat = Boolean(selfPlayer);
  const anchorSeat = selfPlayer?.seat ?? 0;
  const orderedHand = useMemo(() => syncHandOrder(handOrder, selfPlayer?.hand ?? []), [handOrder, selfPlayer?.hand]);
  const canAct = Boolean(
    room &&
      playerId &&
      selfPlayer &&
      room.status === "active" &&
      room.turnPlayerId === playerId &&
      !room.passedPlayerIds.includes(playerId) &&
      !selfPlayer.finishedAt,
  );
  const canJoinSeat = Boolean(room && !viewerHasSeat && room.status === "lobby" && room.players.length < 4);
  const isObserver = Boolean(room && !viewerHasSeat && !canJoinSeat);
  const tableHasTwo = Boolean(room?.currentTrick && comboContainsTwo(room.currentTrick.combo));

  const loadRoom = useCallback(
    async (currentPlayerId: string | null) => {
      const response = await fetch(`/api/rooms/${code}?playerId=${currentPlayerId ?? ""}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as { room?: PublicRoomState; error?: string };

      if (!response.ok || !data.room) {
        throw new Error(data.error || "Unable to load room.");
      }

      setRoom(data.room);
    },
    [code],
  );

  useEffect(() => {
    const raw = localStorage.getItem(roomStorageKey(code));
    if (!raw) {
      return;
    }

    try {
      const parsed = JSON.parse(raw) as { playerId?: string; name?: string };
      setPlayerId(parsed.playerId ?? null);
      setJoinName(parsed.name ?? "");
    } catch {
      localStorage.removeItem(roomStorageKey(code));
    }
  }, [code]);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      try {
        await loadRoom(playerId);
        if (!cancelled) {
          setError(null);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Unable to load room.");
        }
      }
    };

    void run();
    const timer = window.setInterval(() => {
      void run();
    }, 1400);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [loadRoom, playerId]);

  useEffect(() => {
    setHandOrder((current) => syncHandOrder(current, selfPlayer?.hand ?? []));
    setSelectedCards((current) => current.filter((cardId) => selfPlayer?.hand?.includes(cardId)));
  }, [selfPlayer?.hand]);

  useEffect(() => {
    if (!room?.lastEffect || room.lastEffect.id === seenEffectId) {
      return;
    }

    setSeenEffectId(room.lastEffect.id);
    setActiveEffect(room.lastEffect);
    const timer = window.setTimeout(() => setActiveEffect(null), room.lastEffect.type === "chop-two" ? 3400 : 2600);
    return () => window.clearTimeout(timer);
  }, [room?.lastEffect, seenEffectId]);

  const persistIdentity = (nextPlayerId: string, nextName: string) => {
    setPlayerId(nextPlayerId);
    localStorage.setItem(roomStorageKey(code), JSON.stringify({ playerId: nextPlayerId, name: nextName }));
  };

  const postAction = async (path: string, body: Record<string, unknown>) => {
    setIsBusy(true);
    setError(null);

    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json()) as { room?: PublicRoomState; error?: string; playerId?: string };

      if (!response.ok || !data.room) {
        throw new Error(data.error || "Action failed.");
      }

      if (data.playerId) {
        persistIdentity(data.playerId, joinName.trim() || "Player");
      }

      setRoom(data.room);
      setSelectedCards([]);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Action failed.");
    } finally {
      setIsBusy(false);
    }
  };

  const inviteLink = typeof window === "undefined" ? "" : `${window.location.origin}/room/${code}`;
  const statusText = room?.status === "finished" ? "Hand finished" : room?.status === "active" ? "Hand in progress" : "Waiting in lobby";
  const selectionText = selectionCombo ? comboLabel(selectionCombo) : selectedCards.length > 0 ? "Invalid combo" : "None";

  if (!room) {
    return <div className="mx-auto flex min-h-screen max-w-5xl items-center justify-center px-6 text-white/70">Loading room…</div>;
  }

  if (canJoinSeat) {
    return (
      <div className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 px-6 py-10 text-white">
        <Link href="/" className="text-sm text-white/55 transition hover:text-white">
          ← Back
        </Link>
        <div className="rounded-[2rem] border border-white/10 bg-white/6 p-6 backdrop-blur">
          <div className="text-sm uppercase tracking-[0.25em] text-emerald-200">Room {code}</div>
          <h1 className="mt-3 text-3xl font-semibold">Take a seat at the table</h1>
          <p className="mt-3 leading-7 text-white/65">The room still has open seats. Join now, or just copy the invite link and share it.</p>
          <div className="mt-6 space-y-4">
            <input
              value={joinName}
              onChange={(event) => setJoinName(event.target.value)}
              placeholder="Your name"
              className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 outline-none placeholder:text-white/30 focus:border-emerald-300/60"
            />
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void postAction(`/api/rooms/${code}/join`, { name: joinName.trim() || "Player", playerId })}
                disabled={isBusy}
                className="rounded-2xl bg-emerald-400 px-5 py-3 font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isBusy ? "Joining…" : "Join room"}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (inviteLink) {
                    void navigator.clipboard.writeText(inviteLink);
                  }
                }}
                className="rounded-2xl border border-white/15 px-5 py-3 text-white/80 transition hover:bg-white/8"
              >
                Copy invite link
              </button>
            </div>
            {error ? <p className="text-sm text-rose-300">{error}</p> : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-[1600px] flex-col gap-4 px-4 py-4 text-white sm:px-6 lg:px-8">
      <header className="rounded-[2rem] border border-white/10 bg-white/6 px-5 py-4 backdrop-blur">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="space-y-2">
            <Link href="/" className="text-sm text-white/55 transition hover:text-white">
              ← Back to lobby maker
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-sm uppercase tracking-[0.28em] text-emerald-200">Room {code}</div>
              <span className="rounded-full border border-white/12 bg-black/15 px-3 py-1 text-sm text-white/72">{statusText}</span>
              {isObserver ? <span className="rounded-full bg-sky-400/15 px-3 py-1 text-sm text-sky-200">Observer mode</span> : null}
            </div>
            <h1 className="text-3xl font-semibold tracking-tight">Southern Tiến Lên virtual table</h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (inviteLink) {
                  void navigator.clipboard.writeText(inviteLink);
                }
              }}
              className="rounded-full border border-white/15 px-4 py-2 text-sm text-white/80 transition hover:bg-white/8"
            >
              Copy invite link
            </button>
            {room.hostPlayerId === playerId ? (
              <button
                type="button"
                onClick={() => void postAction(`/api/rooms/${code}/start`, { playerId })}
                disabled={isBusy || room.players.length !== 4 || room.status === "active"}
                className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {room.status === "finished" ? "Deal next hand" : "Start hand"}
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {error ? <div className="rounded-2xl border border-rose-300/25 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">{error}</div> : null}

      <section className={`grid gap-4 ${asideOpen ? "xl:grid-cols-[minmax(0,1fr)_24rem]" : "xl:grid-cols-[minmax(0,1fr)_4rem]"}`}>
        <main className="space-y-4">
          <div className="relative overflow-hidden rounded-[2.5rem] border border-[#5f3b20]/50 bg-[radial-gradient(circle_at_top,rgba(255,222,173,0.12),transparent_30%),linear-gradient(180deg,#6f4c2d_0%,#3a2414_100%)] p-4 shadow-[0_40px_120px_rgba(0,0,0,0.42)] sm:p-6">
            <div className="pointer-events-none absolute inset-6 rounded-[999px] border border-black/15 opacity-80 shadow-[inset_0_10px_30px_rgba(255,255,255,0.04)]" />
            <div className="relative h-[520px] rounded-[999px] border border-emerald-300/20 bg-[radial-gradient(circle_at_center,rgba(26,122,88,0.9)_0%,rgba(8,49,37,0.96)_68%,rgba(5,26,20,1)_100%)] shadow-[inset_0_18px_70px_rgba(255,255,255,0.1),0_30px_70px_rgba(0,0,0,0.45)] sm:h-[620px]">
              <div className="absolute inset-0 rounded-[999px] bg-[radial-gradient(circle_at_center,transparent_40%,rgba(0,0,0,0.28)_100%)]" />

              {room.players.map((player) => (
                <PlayerSeat
                  key={player.id}
                  player={player}
                  room={room}
                  viewerPlayerId={playerId}
                  seatPosition={visualSeatPosition(player.seat, anchorSeat)}
                />
              ))}

              <div className={`absolute left-1/2 top-1/2 w-[min(92%,38rem)] -translate-x-1/2 -translate-y-1/2 rounded-[2rem] border border-white/10 bg-slate-950/34 px-6 py-7 text-center backdrop-blur ${tableHasTwo ? "table-two-glow" : ""}`}>
                <div className="text-xs uppercase tracking-[0.34em] text-white/40">Current table</div>
                <h2 className="mt-3 text-2xl font-semibold text-white">{comboLabel(room.currentTrick?.combo ?? null)}</h2>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-sm text-white/60">
                  <span className="rounded-full border border-white/10 bg-white/6 px-3 py-1">Hand {room.handNumber}</span>
                  {room.turnPlayerId ? (
                    <span className="rounded-full border border-white/10 bg-white/6 px-3 py-1">
                      Turn: {room.players.find((player) => player.id === room.turnPlayerId)?.name}
                    </span>
                  ) : null}
                </div>

                <div className="mt-6 flex min-h-36 flex-wrap items-center justify-center gap-3 sm:min-h-44">
                  {room.currentTrick?.cards.length ? (
                    room.currentTrick.cards.map((cardId, index) => (
                      <Image
                        key={`${cardId}-${index}`}
                        src={cardImageUrl(cardId)}
                        alt={cardLabel(cardId)}
                        width={102}
                        height={144}
                        unoptimized
                        className={`table-play-card h-28 w-20 rounded-xl object-cover shadow-2xl sm:h-36 sm:w-[6.4rem] ${
                          activeEffect?.type === "chop-two" ? "chop-shake" : ""
                        }`}
                        style={{ animationDelay: `${index * 80}ms` }}
                      />
                    ))
                  ) : (
                    <div className="rounded-3xl border border-dashed border-white/12 px-6 py-5 text-sm text-white/45">
                      Empty table. Whoever won the last pile leads the next one.
                    </div>
                  )}
                </div>
              </div>

              {activeEffect ? (
                <div className={`effect-banner ${activeEffect.type === "chop-two" ? "effect-banner-chop" : "effect-banner-two"}`}>
                  <div className="effect-banner-noise" />
                  <div className="relative z-10 flex flex-col items-center gap-2 px-6 py-5 text-center text-white">
                    <div className="text-4xl sm:text-5xl">{effectEmoji(activeEffect)}</div>
                    <div className="text-xl font-black tracking-[0.18em] sm:text-3xl">{effectTitle(activeEffect)}</div>
                    <div className="text-sm uppercase tracking-[0.25em] text-white/75">{activeEffect.actorName}</div>
                    <div className="max-w-md text-sm leading-7 text-white/80">{activeEffect.message}</div>
                  </div>
                  <div className="effect-confetti effect-confetti-a">🃏</div>
                  <div className="effect-confetti effect-confetti-b">💥</div>
                  <div className="effect-confetti effect-confetti-c">🐷</div>
                  <div className="effect-confetti effect-confetti-d">⚡</div>
                </div>
              ) : null}
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-white/6 p-4 shadow-[0_24px_80px_rgba(0,0,0,0.28)] backdrop-blur sm:p-5">
            <div className="flex flex-col gap-4 border-b border-white/10 pb-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="text-sm uppercase tracking-[0.25em] text-white/35">Your hand</div>
                <div className="mt-2 text-2xl font-semibold text-white">{viewerHasSeat ? `${orderedHand.length} cards` : "Observer seat"}</div>
                <div className="mt-2 flex flex-wrap gap-2 text-sm text-white/60">
                  <span className="rounded-full border border-white/10 bg-black/15 px-3 py-1.5">Selection: {selectionText}</span>
                  {canAct ? <span className="rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3 py-1.5 text-emerald-200">Your move</span> : null}
                  {draggedCardId ? <span className="rounded-full border border-white/10 bg-black/15 px-3 py-1.5">Drag to reorder</span> : null}
                </div>
              </div>

              {viewerHasSeat ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void postAction(`/api/rooms/${code}/play`, { playerId, cardIds: selectedCards })}
                    disabled={!canAct || !selectionCombo || isBusy}
                    className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Play selected
                  </button>
                  <button
                    type="button"
                    onClick={() => void postAction(`/api/rooms/${code}/pass`, { playerId })}
                    disabled={!canAct || !room.currentTrick || isBusy}
                    className="rounded-full border border-white/15 px-4 py-2 text-sm text-white/85 transition hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Pass
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHandOrder(selfPlayer?.hand ?? []);
                      setSelectedCards([]);
                    }}
                    className="rounded-full border border-white/15 px-4 py-2 text-sm text-white/70 transition hover:bg-white/8"
                  >
                    Reset hand order
                  </button>
                </div>
              ) : (
                <div className="rounded-full border border-white/10 bg-black/15 px-4 py-2 text-sm text-white/65">
                  You are watching this table as an observer.
                </div>
              )}
            </div>

            {viewerHasSeat ? (
              <div className="mt-5 overflow-x-auto pb-3">
                <div className="flex min-w-max items-end gap-2 pr-4 sm:gap-3">
                  {orderedHand.map((cardId, index) => {
                    const selected = selectedCards.includes(cardId);

                    return (
                      <button
                        key={cardId}
                        type="button"
                        draggable
                        onDragStart={() => setDraggedCardId(cardId)}
                        onDragEnd={() => setDraggedCardId(null)}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={() => {
                          if (!draggedCardId) {
                            return;
                          }
                          setHandOrder((current) => reorderCards(current, draggedCardId, cardId));
                          setDraggedCardId(null);
                        }}
                        onClick={() => {
                          setSelectedCards((current) =>
                            current.includes(cardId) ? current.filter((entry) => entry !== cardId) : [...current, cardId],
                          );
                        }}
                        className={`group relative shrink-0 rounded-[1.35rem] p-1 transition duration-200 ${
                          selected ? "-translate-y-4 rotate-[-2deg]" : "hover:-translate-y-2"
                        } ${draggedCardId === cardId ? "opacity-40" : "opacity-100"}`}
                        style={{ marginLeft: index === 0 ? 0 : -18 }}
                      >
                        <Image
                          src={cardImageUrl(cardId)}
                          alt={cardLabel(cardId)}
                          width={128}
                          height={176}
                          unoptimized
                          className={`h-44 w-32 rounded-[1rem] object-cover shadow-[0_18px_40px_rgba(0,0,0,0.45)] transition ${
                            selected ? "ring-4 ring-emerald-300/60" : "group-hover:shadow-[0_22px_50px_rgba(0,0,0,0.5)]"
                          }`}
                        />
                        <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-white/12 bg-slate-950/90 px-3 py-1 text-[11px] uppercase tracking-[0.25em] text-white/60">
                          Drag
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-3xl border border-dashed border-white/10 px-5 py-6 text-sm text-white/50">
                Observers cannot see a private hand, but can watch the table, the turn flow, and the funny 2 animations.
              </div>
            )}
          </div>
        </main>

        <aside className={`rounded-[2rem] border border-white/10 bg-white/6 backdrop-blur transition-all duration-300 ${asideOpen ? "p-4" : "flex items-start justify-center p-2"}`}>
          {asideOpen ? (
            <div className="flex h-full flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm uppercase tracking-[0.25em] text-white/35">Table tools</div>
                  <div className="mt-1 text-lg font-semibold text-white">Rules, settings, and logs</div>
                </div>
                <button
                  type="button"
                  onClick={() => setAsideOpen(false)}
                  className="rounded-full border border-white/15 px-3 py-2 text-sm text-white/75 transition hover:bg-white/8"
                >
                  Collapse
                </button>
              </div>

              {room.hostPlayerId === playerId ? (
                <div className="rounded-[1.5rem] border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-[0.25em] text-emerald-200">Host settings</div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-medium text-white">Show card counts</div>
                      <div className="text-sm text-white/55">Toggle whether players can see opponent card counts around the table.</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void postAction(`/api/rooms/${code}/settings`, { playerId, showCardCounts: !room.settings.showCardCounts })}
                      className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                        room.settings.showCardCounts
                          ? "bg-emerald-400 text-slate-950 hover:bg-emerald-300"
                          : "border border-white/15 bg-transparent text-white/85 hover:bg-white/8"
                      }`}
                    >
                      {room.settings.showCardCounts ? "On" : "Off"}
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="rounded-[1.5rem] border border-white/10 bg-black/20 p-4">
                <div className="text-xs uppercase tracking-[0.25em] text-white/35">Rules in this build</div>
                <ul className="mt-4 space-y-3 text-sm leading-7 text-white/72">
                  <li>• The table keeps going until only one player is left standing.</li>
                  <li>• Whoever wins the last pile leads the next pile.</li>
                  <li>• Mixed-suit straights are allowed, and 2 cannot appear in them.</li>
                  <li>• Singles, pairs, triples, quads, straights, and double straights are legal.</li>
                  <li>• A single 2 can be chopped by any quad or any 3-pair+ double straight.</li>
                  <li>• Two 2s need 4 pairs in sequence, and three 2s need 5 pairs in sequence.</li>
                </ul>
              </div>

              <div className="min-h-0 flex-1 rounded-[1.5rem] border border-white/10 bg-black/20 p-4">
                <div className="text-xs uppercase tracking-[0.25em] text-white/35">Activity log</div>
                <div className="mt-4 space-y-3 overflow-y-auto pr-1 text-sm text-white/70">
                  {room.log.map((entry, index) => (
                    <div key={`${entry}-${index}`} className="rounded-2xl border border-white/8 bg-white/6 px-4 py-3">
                      {entry}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAsideOpen(true)}
              className="flex h-full min-h-28 items-center justify-center rounded-[1.5rem] border border-white/12 bg-black/20 px-3 text-xs uppercase tracking-[0.34em] text-white/65 transition hover:bg-white/8 [writing-mode:vertical-rl]"
            >
              Open panel
            </button>
          )}
        </aside>
      </section>
    </div>
  );
}
