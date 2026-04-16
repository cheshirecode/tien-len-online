"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

function roomStorageKey(code: string) {
  return `tien-len-room:${code.toUpperCase()}`;
}

export function HomeScreen() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const persistRoom = (code: string, playerId: string, playerName: string) => {
    localStorage.setItem(roomStorageKey(code), JSON.stringify({ playerId, name: playerName }));
  };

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

  const joinRoom = async () => {
    setIsBusy(true);
    setError(null);

    try {
      const normalizedCode = roomCode.trim().toUpperCase();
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
      setError(joinError instanceof Error ? joinError.message : "Unable to join room.");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-10 px-6 py-10 text-white sm:px-8 lg:px-12">
      <header className="space-y-5">
        <div className="inline-flex items-center rounded-full border border-white/15 bg-white/8 px-4 py-1 text-sm text-emerald-200">
          Southern rules · 4 players · room multiplayer
        </div>
        <div className="grid gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:items-end">
          <div className="space-y-5">
            <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Tiến Lên miền Nam, built for the web.
            </h1>
            <p className="max-w-2xl text-lg leading-8 text-white/72">
              Create a room, invite three friends, and play a Southern-style Tiến Lên hand with 52 cards,
              13 cards per player, bombs, straights, and 3♠ opening the first hand.
            </p>
            <div className="flex flex-wrap gap-3 text-sm text-white/60">
              <span className="rounded-full border border-white/10 bg-white/6 px-3 py-1.5">Mixed-suit straights</span>
              <span className="rounded-full border border-white/10 bg-white/6 px-3 py-1.5">2 is highest</span>
              <span className="rounded-full border border-white/10 bg-white/6 px-3 py-1.5">Bombs can chop 2s</span>
            </div>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/6 p-6 backdrop-blur">
            <div className="space-y-4">
              <label className="block space-y-2">
                <span className="text-sm text-white/65">Your name</span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Jacob"
                  className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-base outline-none ring-0 placeholder:text-white/30 focus:border-emerald-300/60"
                />
              </label>
              <button
                type="button"
                onClick={() => void createRoom()}
                disabled={isBusy}
                className="w-full rounded-2xl bg-emerald-400 px-4 py-3 text-base font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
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
                  className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-base uppercase outline-none placeholder:text-white/30 focus:border-emerald-300/60"
                />
                <button
                  type="button"
                  onClick={() => void joinRoom()}
                  disabled={isBusy || roomCode.trim().length < 4}
                  className="rounded-2xl border border-white/15 px-4 py-3 text-base font-medium text-white transition hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Join
                </button>
              </div>
              {error ? <p className="text-sm text-rose-300">{error}</p> : null}
            </div>
          </div>
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          ["1", "Start", "The first hand starts with whoever holds 3♠. After that, the previous hand winner opens."],
          ["2", "Climb", "Play singles, pairs, triples, quads, straights, and double straights. Passing locks you out until the pile clears."],
          ["3", "Finish", "Be the first player to empty your hand. Bombs can chop 2s, using Southern-rule thresholds."],
        ].map(([step, title, body]) => (
          <article key={step} className="rounded-3xl border border-white/10 bg-white/5 p-5 text-white/80">
            <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-sm font-semibold text-emerald-200">
              {step}
            </div>
            <h2 className="text-lg font-semibold text-white">{title}</h2>
            <p className="mt-2 text-sm leading-7 text-white/65">{body}</p>
          </article>
        ))}
      </section>

      <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-sm text-white/45">
        <span>Researched against Southern-rule references including CardGames.io, Pagat, Wikipedia, and Pig Hunters.</span>
        <Link href="/room/DEMO00" className="text-white/55 transition hover:text-white">
          Shareable room URLs work at /room/[code]
        </Link>
      </footer>
    </div>
  );
}
