"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  cardLabel,
  classifyCombination,
  comboLabel,
  type Combination,
  type PublicRoomState,
  type PublicPlayerState,
} from "@/lib/tien-len";

function roomStorageKey(code: string) {
  return `tien-len-room:${code.toUpperCase()}`;
}

type RoomClientProps = {
  code: string;
};

function PlayerBadge({ player, room, viewerId }: { player: PublicPlayerState; room: PublicRoomState; viewerId: string | null }) {
  const isTurn = room.turnPlayerId === player.id;
  const isPassed = room.passedPlayerIds.includes(player.id);
  const position = player.seat + 1;

  return (
    <div className="rounded-3xl border border-white/10 bg-white/6 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs uppercase tracking-[0.25em] text-white/35">Seat {position}</div>
          <div className="mt-1 text-lg font-semibold text-white">
            {player.name}
            {player.id === viewerId ? " · You" : ""}
          </div>
        </div>
        <div className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-sm text-white/75">
          {player.cardCount} cards
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        {isTurn ? <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-emerald-200">Turn</span> : null}
        {isPassed ? <span className="rounded-full bg-amber-400/15 px-3 py-1 text-amber-200">Passed</span> : null}
        {player.finishedAt ? <span className="rounded-full bg-sky-400/15 px-3 py-1 text-sky-200">Out</span> : null}
        {room.winnerOrder[0] === player.id ? <span className="rounded-full bg-fuchsia-400/15 px-3 py-1 text-fuchsia-200">Winner</span> : null}
      </div>
    </div>
  );
}

export function RoomClient({ code }: RoomClientProps) {
  const [room, setRoom] = useState<PublicRoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [joinName, setJoinName] = useState("");
  const [selectedCards, setSelectedCards] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const selectionCombo = useMemo<Combination | null>(() => classifyCombination(selectedCards), [selectedCards]);
  const selfPlayer = room?.players.find((player) => player.id === playerId) ?? null;
  const canAct = Boolean(
    room &&
      playerId &&
      room.status === "active" &&
      room.turnPlayerId === playerId &&
      !room.passedPlayerIds.includes(playerId) &&
      !selfPlayer?.finishedAt,
  );

  const loadRoom = useCallback(async (currentPlayerId: string | null) => {
    const response = await fetch(`/api/rooms/${code}?playerId=${currentPlayerId ?? ""}`, {
      cache: "no-store",
    });
    const data = (await response.json()) as { room?: PublicRoomState; error?: string };

    if (!response.ok || !data.room) {
      throw new Error(data.error || "Unable to load room.");
    }

    setRoom(data.room);
  }, [code]);

  useEffect(() => {
    const raw = localStorage.getItem(roomStorageKey(code));
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { playerId?: string; name?: string };
        setPlayerId(parsed.playerId ?? null);
        setJoinName(parsed.name ?? "");
      } catch {
        localStorage.removeItem(roomStorageKey(code));
      }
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
    }, 1500);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [code, loadRoom, playerId]);

  useEffect(() => {
    if (!selfPlayer?.hand) {
      setSelectedCards([]);
      return;
    }

    setSelectedCards((current) => current.filter((cardId) => selfPlayer.hand?.includes(cardId)));
  }, [selfPlayer?.hand]);

  const persistIdentity = (nextPlayerId: string, nextName: string) => {
    setPlayerId(nextPlayerId);
    localStorage.setItem(roomStorageKey(code), JSON.stringify({ playerId: nextPlayerId, name: nextName }));
  };

  const joinRoom = async () => {
    setIsBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/rooms/${code}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: joinName.trim() || "Player",
          playerId,
        }),
      });
      const data = (await response.json()) as { playerId?: string; room?: PublicRoomState; error?: string };

      if (!response.ok || !data.playerId || !data.room) {
        throw new Error(data.error || "Unable to join room.");
      }

      persistIdentity(data.playerId, joinName.trim() || "Player");
      setRoom(data.room);
      setError(null);
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : "Unable to join room.");
    } finally {
      setIsBusy(false);
    }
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
      const data = (await response.json()) as { room?: PublicRoomState; error?: string };

      if (!response.ok || !data.room) {
        throw new Error(data.error || "Action failed.");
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

  if (!playerId) {
    return (
      <div className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 px-6 py-10 text-white">
        <Link href="/" className="text-sm text-white/55 transition hover:text-white">
          ← Back
        </Link>
        <div className="rounded-[2rem] border border-white/10 bg-white/6 p-6 backdrop-blur">
          <div className="text-sm uppercase tracking-[0.25em] text-emerald-200">Room {code}</div>
          <h1 className="mt-3 text-3xl font-semibold">Join the table</h1>
          <p className="mt-3 leading-7 text-white/65">Enter your name to take a seat in this 4-player Southern Tiến Lên room.</p>
          <div className="mt-6 space-y-4">
            <input
              value={joinName}
              onChange={(event) => setJoinName(event.target.value)}
              placeholder="Your name"
              className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 outline-none placeholder:text-white/30 focus:border-emerald-300/60"
            />
            <button
              type="button"
              onClick={() => void joinRoom()}
              disabled={isBusy}
              className="w-full rounded-2xl bg-emerald-400 px-4 py-3 font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isBusy ? "Joining…" : "Join room"}
            </button>
            {error ? <p className="text-sm text-rose-300">{error}</p> : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-6 px-4 py-6 text-white sm:px-6 lg:px-8">
      <header className="rounded-[2rem] border border-white/10 bg-white/6 p-6 backdrop-blur">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3">
            <Link href="/" className="text-sm text-white/55 transition hover:text-white">
              ← Back to lobby maker
            </Link>
            <div>
              <div className="text-sm uppercase tracking-[0.25em] text-emerald-200">Room {code}</div>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight">Southern Tiến Lên</h1>
              <p className="mt-2 max-w-2xl text-sm leading-7 text-white/65">
                3♠ opens the first hand. Mixed-suit straights are allowed. 2 cannot be part of a straight.
                Bombs can chop 2s under Southern-style thresholds.
              </p>
            </div>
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
            {room?.hostPlayerId === playerId ? (
              <button
                type="button"
                onClick={() => void postAction(`/api/rooms/${code}/start`, { playerId })}
                disabled={isBusy || room?.players.length !== 4}
                className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {room?.status === "finished" ? "Deal next hand" : "Start hand"}
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {error ? <div className="rounded-2xl border border-rose-300/25 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">{error}</div> : null}

      <section className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {room?.players.map((player) => (
              <PlayerBadge key={player.id} player={player} room={room} viewerId={playerId} />
            ))}
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-white/6 p-5 backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <div className="text-sm uppercase tracking-[0.25em] text-white/35">Table</div>
                <div className="mt-2 text-2xl font-semibold">{room ? comboLabel(room.currentTrick?.combo ?? null) : "Loading…"}</div>
              </div>
              <div className="flex flex-wrap gap-2 text-sm text-white/75">
                <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5">Status: {room?.status ?? "loading"}</span>
                <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5">Hand {room?.handNumber ?? 0}</span>
                {room?.turnPlayerId ? (
                  <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5">
                    Turn: {room.players.find((player) => player.id === room.turnPlayerId)?.name}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="mt-5 rounded-3xl border border-dashed border-white/10 bg-black/15 p-5">
              <div className="text-sm text-white/45">Current cards</div>
              <div className="mt-3 flex flex-wrap gap-2">
                {room?.currentTrick?.cards.length ? (
                  room.currentTrick.cards.map((cardId) => (
                    <span key={cardId} className="rounded-2xl border border-white/10 bg-white/8 px-4 py-3 text-lg font-semibold">
                      {cardLabel(cardId)}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-white/45">Empty table. The current player can lead anything legal.</span>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-white/6 p-5 backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <div className="text-sm uppercase tracking-[0.25em] text-white/35">Your hand</div>
                <div className="mt-2 text-xl font-semibold">{selfPlayer?.hand?.length ?? 0} cards</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void postAction(`/api/rooms/${code}/play`, { playerId, cardIds: selectedCards })}
                  disabled={!canAct || !selectionCombo || isBusy}
                  className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Play selected
                </button>
                <button
                  type="button"
                  onClick={() => void postAction(`/api/rooms/${code}/pass`, { playerId })}
                  disabled={!canAct || !room?.currentTrick || isBusy}
                  className="rounded-full border border-white/15 px-4 py-2 text-sm text-white/85 transition hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Pass
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCards([])}
                  className="rounded-full border border-white/15 px-4 py-2 text-sm text-white/60 transition hover:bg-white/8"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2 text-sm text-white/65">
              <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5">Selection: {selectionCombo ? comboLabel(selectionCombo) : "None"}</span>
              {canAct ? <span className="rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3 py-1.5 text-emerald-200">Your move</span> : null}
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              {(selfPlayer?.hand ?? []).map((cardId) => {
                const selected = selectedCards.includes(cardId);

                return (
                  <button
                    key={cardId}
                    type="button"
                    onClick={() => {
                      setSelectedCards((current) =>
                        current.includes(cardId) ? current.filter((entry) => entry !== cardId) : [...current, cardId],
                      );
                    }}
                    className={`rounded-2xl border px-4 py-4 text-left text-lg font-semibold transition ${
                      selected
                        ? "-translate-y-1 border-emerald-300 bg-emerald-400/15 text-emerald-100"
                        : "border-white/10 bg-black/20 text-white hover:bg-white/8"
                    }`}
                  >
                    {cardLabel(cardId)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-[2rem] border border-white/10 bg-white/6 p-5 backdrop-blur">
            <div className="text-sm uppercase tracking-[0.25em] text-white/35">Rules in this build</div>
            <ul className="mt-4 space-y-3 text-sm leading-7 text-white/72">
              <li>• Southern 4-player deal: 52 cards, 13 each.</li>
              <li>• Singles, pairs, triples, quads, straights, and double straights are legal.</li>
              <li>• Straights are mixed-suit and 2 cannot appear in them.</li>
              <li>• A single 2 can be chopped by any quad or any 3-pair+ double straight.</li>
              <li>• Two 2s can be chopped by any 4-pair+ double straight.</li>
              <li>• Three 2s can be chopped by any 5-pair+ double straight.</li>
              <li>• Passing locks you out until the pile clears.</li>
            </ul>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-white/6 p-5 backdrop-blur">
            <div className="text-sm uppercase tracking-[0.25em] text-white/35">Activity</div>
            <div className="mt-4 space-y-3 text-sm text-white/68">
              {(room?.log ?? []).map((entry, index) => (
                <div key={`${entry}-${index}`} className="rounded-2xl border border-white/8 bg-black/15 px-4 py-3">
                  {entry}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-white/6 p-5 text-sm leading-7 text-white/60 backdrop-blur">
            Invite exactly 4 players for the best experience in this build. If you refresh the page, your local player id is reused so you can rejoin your seat.
          </div>
        </aside>
      </section>
    </div>
  );
}
