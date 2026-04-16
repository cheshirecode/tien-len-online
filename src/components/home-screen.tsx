"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { RoomSummary } from "@/lib/tien-len";

function roomStorageKey(code: string) {
  return `tien-len-room:${code.toUpperCase()}`;
}

function relativeTimeLabel(iso: string) {
  const diffMs = Date.now() - Date.parse(iso);
  const minutes = Math.max(1, Math.floor(diffMs / 60000));
  if (minutes < 60) {
    return `${minutes}m ago`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}h ago`;
  }

  return `${Math.floor(hours / 24)}d ago`;
}

export function HomeScreen() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isLoadingRooms, setIsLoadingRooms] = useState(true);

  const persistRoom = (code: string, playerId: string, playerName: string) => {
    localStorage.setItem(roomStorageKey(code), JSON.stringify({ playerId, name: playerName }));
  };

  const loadRooms = async () => {
    try {
      const response = await fetch("/api/rooms", { cache: "no-store" });
      const data = (await response.json()) as { rooms?: RoomSummary[]; error?: string };
      if (!response.ok || !data.rooms) {
        throw new Error(data.error || "Unable to load rooms.");
      }

      setRooms(data.rooms);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load rooms.");
    } finally {
      setIsLoadingRooms(false);
    }
  };

  useEffect(() => {
    void loadRooms();
    const timer = window.setInterval(() => {
      void loadRooms();
    }, 8000);

    return () => window.clearInterval(timer);
  }, []);

  const createRoom = async () => {
    setIsBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() || "Host" }),
      });
      const data = (await response.json()) as { code?: string; playerId?: string; error?: string };

      if (!response.ok || !data.code || !data.playerId) {
        throw new Error(data.error || "Unable to create a room.");
      }

      persistRoom(data.code, data.playerId, name.trim() || "Host");
      router.push(`/room/${data.code}`);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Unable to create a room.");
    } finally {
      setIsBusy(false);
    }
  };

  const openRoom = async (code: string, mode: "auto" | "observe" = "auto") => {
    setIsBusy(true);
    setError(null);

    try {
      const normalizedCode = code.trim().toUpperCase();
      if (!normalizedCode) {
        throw new Error("Enter a room code.");
      }

      if (mode === "observe") {
        router.push(`/room/${normalizedCode}`);
        return;
      }

      const roomResponse = await fetch(`/api/rooms/${normalizedCode}`, { cache: "no-store" });
      const roomData = (await roomResponse.json()) as {
        room?: { status: string; players: { id: string }[] };
        error?: string;
      };

      if (!roomResponse.ok || !roomData.room) {
        throw new Error(roomData.error || "Room not found.");
      }

      const canTakeSeat = roomData.room.status === "lobby" && roomData.room.players.length < 4;
      if (!canTakeSeat) {
        router.push(`/room/${normalizedCode}`);
        return;
      }

      const response = await fetch(`/api/rooms/${normalizedCode}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() || "Player" }),
      });
      const data = (await response.json()) as { playerId?: string; error?: string };

      if (!response.ok || !data.playerId) {
        throw new Error(data.error || "Unable to join room.");
      }

      persistRoom(normalizedCode, data.playerId, name.trim() || "Player");
      router.push(`/room/${normalizedCode}`);
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : "Unable to open room.");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-8 px-4 py-6 text-white sm:px-6 lg:px-8">
      <header className="space-y-5">
        <div className="inline-flex items-center rounded-md border border-white/15 bg-white/8 px-3 py-1 text-sm text-emerald-200">
          Southern rules · 2-4 players · room multiplayer
        </div>
        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
          <div className="space-y-5">
            <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Tiến Lên miền Nam, at a sharper virtual table.
            </h1>
            <p className="max-w-2xl text-lg leading-8 text-white/72">
              Create a room, invite friends, or jump into an existing table to join or observe. This build now supports 2 to 4 seated players, turn timers, observers, and a live room directory.
            </p>
            <div className="flex flex-wrap gap-2 text-sm text-white/60">
              <span className="rounded-md border border-white/10 bg-white/6 px-3 py-1.5">2-4 players</span>
              <span className="rounded-md border border-white/10 bg-white/6 px-3 py-1.5">Observers allowed</span>
              <span className="rounded-md border border-white/10 bg-white/6 px-3 py-1.5">Turn timer</span>
              <span className="rounded-md border border-white/10 bg-white/6 px-3 py-1.5">Played-card history option</span>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/6 p-5 backdrop-blur">
            <div className="space-y-4">
              <label className="block space-y-2">
                <span className="text-sm text-white/65">Your name</span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Jacob"
                  className="w-full rounded-md border border-white/10 bg-black/20 px-4 py-3 text-base outline-none ring-0 placeholder:text-white/30 focus:border-emerald-300/60"
                />
              </label>
              <button
                type="button"
                onClick={() => void createRoom()}
                disabled={isBusy}
                className="w-full rounded-md bg-emerald-400 px-4 py-3 text-base font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isBusy ? "Working…" : "Create room"}
              </button>
              <div className="flex items-center gap-3 text-xs uppercase tracking-[0.22em] text-white/35">
                <div className="h-px flex-1 bg-white/10" />
                or
                <div className="h-px flex-1 bg-white/10" />
              </div>
              <div className="flex gap-3">
                <input
                  value={roomCode}
                  onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
                  placeholder="ROOM CODE"
                  className="min-w-0 flex-1 rounded-md border border-white/10 bg-black/20 px-4 py-3 text-base uppercase outline-none placeholder:text-white/30 focus:border-emerald-300/60"
                />
                <button
                  type="button"
                  onClick={() => void openRoom(roomCode, "auto")}
                  disabled={isBusy || roomCode.trim().length < 4}
                  className="rounded-md border border-white/15 px-4 py-3 text-base font-medium text-white transition hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Go
                </button>
              </div>
              {error ? <p className="text-sm text-rose-300">{error}</p> : null}
            </div>
          </div>
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          ["1", "Start", "The first hand still opens with whoever holds 3♠. Later hands open from the previous hand winner."],
          ["2", "Climb", "Singles, pairs, triples, quads, straights, and double straights are legal. Passing still locks you out until the pile clears."],
          ["3", "Watch", "If a room is full or already in progress, people can still open it and observe the table live."],
        ].map(([step, title, body]) => (
          <article key={step} className="rounded-xl border border-white/10 bg-white/5 p-5 text-white/80">
            <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-md bg-white/10 text-sm font-semibold text-emerald-200">
              {step}
            </div>
            <h2 className="text-lg font-semibold text-white">{title}</h2>
            <p className="mt-2 text-sm leading-7 text-white/65">{body}</p>
          </article>
        ))}
      </section>

      <section className="rounded-xl border border-white/10 bg-white/6 p-5 backdrop-blur">
        <div className="flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-sm uppercase tracking-[0.24em] text-white/35">Open rooms</div>
            <h2 className="mt-1 text-2xl font-semibold text-white">Join a seat or observe a live table</h2>
          </div>
          <button
            type="button"
            onClick={() => void loadRooms()}
            className="rounded-md border border-white/15 px-3 py-2 text-sm text-white/75 transition hover:bg-white/8"
          >
            Refresh list
          </button>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rooms.map((room) => {
            const actionLabel = room.isJoinable ? "Join" : room.isObservable ? "Observe" : "Open";
            return (
              <article key={room.code} className="rounded-lg border border-white/10 bg-black/20 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs uppercase tracking-[0.24em] text-emerald-200">Room {room.code}</div>
                    <div className="mt-2 text-lg font-semibold text-white">{room.hostName}&apos;s table</div>
                  </div>
                  <span className="rounded-md border border-white/10 bg-white/6 px-2.5 py-1 text-xs text-white/70">
                    {room.status}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-sm text-white/60">
                  <span className="rounded-md border border-white/10 bg-white/6 px-2.5 py-1">{room.playerCount}/{room.maxPlayers} seated</span>
                  <span className="rounded-md border border-white/10 bg-white/6 px-2.5 py-1">Hand {room.handNumber || 0}</span>
                  <span className="rounded-md border border-white/10 bg-white/6 px-2.5 py-1">Updated {relativeTimeLabel(room.updatedAt)}</span>
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void openRoom(room.code, room.isJoinable ? "auto" : "observe")}
                    disabled={isBusy}
                    className="rounded-md bg-emerald-400 px-3 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {actionLabel}
                  </button>
                  <Link
                    href={`/room/${room.code}`}
                    className="rounded-md border border-white/15 px-3 py-2 text-sm text-white/75 transition hover:bg-white/8"
                  >
                    Open room
                  </Link>
                </div>
              </article>
            );
          })}
          {!rooms.length ? (
            <div className="rounded-lg border border-dashed border-white/10 px-4 py-6 text-sm text-white/50 md:col-span-2 xl:col-span-3">
              {isLoadingRooms ? "Loading rooms…" : "No active rooms right now. Create one and the table list will show it here."}
            </div>
          ) : null}
        </div>
      </section>

      <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-sm text-white/45">
        <span>Unused rooms expire automatically after a while, so stale tables clean themselves up.</span>
        <Link href="/room/DEMO00" className="text-white/55 transition hover:text-white">
          Shareable room URLs still work at /room/[code]
        </Link>
      </footer>
    </div>
  );
}
