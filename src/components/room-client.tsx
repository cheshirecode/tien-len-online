"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  cardBackImageUrl,
  cardImageUrl,
  cardLabel,
  classifyCombination,
  comboContainsTwo,
  comboLabel,
  comboTypeLabel,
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
type AudioEngine = {
  context: AudioContext;
  masterGain: GainNode;
};

type SfxPreferences = {
  enabled: boolean;
  volume: number;
};

type WindowWithWebkitAudio = Window & {
  webkitAudioContext?: typeof AudioContext;
};

const DEFAULT_SFX_VOLUME = 0.42;
const SFX_STORAGE_KEY = "tien-len:sfx";
const STALE_EFFECT_GRACE_MS = 1000;

const seatPositionClasses: Record<SeatPosition, string> = {
  bottom: "left-1/2 bottom-2 w-[min(24rem,calc(100%-1rem))] -translate-x-1/2 sm:bottom-3",
  right: "right-1 top-1/2 w-28 -translate-y-1/2 sm:right-3 sm:w-44",
  top: "left-1/2 top-2 w-[min(20rem,calc(100%-1rem))] -translate-x-1/2 sm:top-3",
  left: "left-1 top-1/2 w-28 -translate-y-1/2 sm:left-3 sm:w-44",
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

function effectKicker(effect: RoomEffect) {
  return effect.type === "chop-two" ? "Counter special" : "Special move";
}

function clampSfxVolume(value: number) {
  if (!Number.isFinite(value)) {
    return DEFAULT_SFX_VOLUME;
  }

  return Math.min(0.8, Math.max(0, value));
}

function getAudioContextConstructor() {
  if (typeof window === "undefined") {
    return null;
  }

  return window.AudioContext ?? (window as WindowWithWebkitAudio).webkitAudioContext ?? null;
}

function readStoredSfxPreferences(): SfxPreferences {
  if (typeof window === "undefined") {
    return { enabled: false, volume: DEFAULT_SFX_VOLUME };
  }

  try {
    const raw = window.localStorage.getItem(SFX_STORAGE_KEY);
    if (!raw) {
      return { enabled: false, volume: DEFAULT_SFX_VOLUME };
    }

    const parsed = JSON.parse(raw) as Partial<SfxPreferences>;
    return {
      enabled: Boolean(parsed.enabled),
      volume: clampSfxVolume(Number(parsed.volume ?? DEFAULT_SFX_VOLUME)),
    };
  } catch {
    window.localStorage.removeItem(SFX_STORAGE_KEY);
    return { enabled: false, volume: DEFAULT_SFX_VOLUME };
  }
}

function persistSfxPreferences(preferences: SfxPreferences) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    SFX_STORAGE_KEY,
    JSON.stringify({
      enabled: preferences.enabled,
      volume: clampSfxVolume(preferences.volume),
    }),
  );
}

function scheduleTone(
  context: AudioContext,
  destination: AudioNode,
  options: {
    type?: OscillatorType;
    start: number;
    duration: number;
    gain: number;
    attack?: number;
    frequencyStart: number;
    frequencyEnd?: number;
  },
) {
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();
  const attack = options.attack ?? 0.018;
  const end = options.start + options.duration;

  oscillator.type = options.type ?? "sine";
  oscillator.frequency.setValueAtTime(options.frequencyStart, options.start);
  if (options.frequencyEnd) {
    oscillator.frequency.exponentialRampToValueAtTime(options.frequencyEnd, end);
  }

  gainNode.gain.setValueAtTime(0.0001, options.start);
  gainNode.gain.linearRampToValueAtTime(options.gain, options.start + attack);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, end);

  oscillator.connect(gainNode);
  gainNode.connect(destination);
  oscillator.start(options.start);
  oscillator.stop(end + 0.04);
}

function scheduleNoise(
  context: AudioContext,
  destination: AudioNode,
  options: {
    start: number;
    duration: number;
    gain: number;
    filterFrequency: number;
    filterType: BiquadFilterType;
    crackle?: boolean;
  },
) {
  const frameCount = Math.max(1, Math.floor(context.sampleRate * options.duration));
  const buffer = context.createBuffer(1, frameCount, context.sampleRate);
  const data = buffer.getChannelData(0);

  for (let index = 0; index < frameCount; index += 1) {
    const random = Math.random() * 2 - 1;
    data[index] = options.crackle && Math.random() < 0.74 ? random * 0.18 : random;
  }

  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gainNode = context.createGain();
  const end = options.start + options.duration;

  source.buffer = buffer;
  filter.type = options.filterType;
  filter.frequency.setValueAtTime(options.filterFrequency, options.start);
  filter.Q.setValueAtTime(0.8, options.start);

  gainNode.gain.setValueAtTime(0.0001, options.start);
  gainNode.gain.linearRampToValueAtTime(options.gain, options.start + 0.035);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, end);

  source.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(destination);
  source.start(options.start);
  source.stop(end + 0.02);
}

function playSfxReady(engine: AudioEngine) {
  const start = engine.context.currentTime + 0.02;
  scheduleTone(engine.context, engine.masterGain, {
    start,
    duration: 0.18,
    gain: 0.03,
    frequencyStart: 523.25,
    frequencyEnd: 783.99,
  });
}

function playRankTwoSfx(effect: RoomEffect, engine: AudioEngine) {
  const start = engine.context.currentTime + 0.02;

  if (effect.type === "chop-two") {
    scheduleTone(engine.context, engine.masterGain, {
      type: "triangle",
      start,
      duration: 0.28,
      gain: 0.055,
      frequencyStart: 120,
      frequencyEnd: 68,
    });
    scheduleNoise(engine.context, engine.masterGain, {
      start: start + 0.03,
      duration: 0.18,
      gain: 0.026,
      filterFrequency: 1600,
      filterType: "bandpass",
      crackle: true,
    });
    scheduleTone(engine.context, engine.masterGain, {
      start: start + 0.16,
      duration: 0.34,
      gain: 0.022,
      frequencyStart: 392,
      frequencyEnd: 587.33,
    });
    scheduleTone(engine.context, engine.masterGain, {
      start: start + 0.28,
      duration: 0.38,
      gain: 0.018,
      frequencyStart: 493.88,
      frequencyEnd: 739.99,
    });
    return;
  }

  scheduleNoise(engine.context, engine.masterGain, {
    start,
    duration: 0.42,
    gain: 0.018,
    filterFrequency: 1050,
    filterType: "lowpass",
  });
  scheduleTone(engine.context, engine.masterGain, {
    type: "triangle",
    start: start + 0.02,
    duration: 0.34,
    gain: 0.03,
    frequencyStart: 180,
    frequencyEnd: 620,
  });
  scheduleTone(engine.context, engine.masterGain, {
    start: start + 0.18,
    duration: 0.5,
    gain: 0.026,
    frequencyStart: 523.25,
    frequencyEnd: 783.99,
  });
  scheduleTone(engine.context, engine.masterGain, {
    start: start + 0.25,
    duration: 0.46,
    gain: 0.018,
    frequencyStart: 659.25,
    frequencyEnd: 987.77,
  });
}

function visualSeatPosition(playerSeat: number, anchorSeat: number): SeatPosition {
  const offset = (playerSeat - anchorSeat + 4) % 4;
  return ["bottom", "right", "top", "left"][offset] as SeatPosition;
}

function formatCountdown(deadline: string | null, nowMs: number) {
  if (!deadline) {
    return null;
  }

  return Math.max(0, Math.ceil((Date.parse(deadline) - nowMs) / 1000));
}

function handFanStyle(index: number, total: number, selected: boolean) {
  const middle = (total - 1) / 2;
  const offset = index - middle;
  const baseY = Math.abs(offset) * 3;

  return {
    marginLeft: index === 0 ? 0 : -48,
    transform: `translateY(${selected ? -20 : baseY}px) rotate(${offset * 4}deg)`,
    zIndex: selected ? 200 + index : 100 + index,
  };
}

function cardMiniStack(cards: string[]) {
  return cards.slice(0, 6);
}

function CardBackFan({ count }: { count: number }) {
  const visible = Math.min(Math.max(count, 1), 5);

  return (
    <div className="relative h-14 w-20 sm:h-16 sm:w-24">
      {Array.from({ length: visible }).map((_, index) => (
        <Image
          key={index}
          src={cardBackImageUrl()}
          alt="Card back"
          width={48}
          height={64}
          unoptimized
          className="absolute top-0 h-14 w-10 rounded-[4px] object-cover shadow-lg sm:h-16 sm:w-12"
          style={{
            left: `${index * 10}px`,
            transform: `rotate(${(index - (visible - 1) / 2) * 7}deg)`,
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
  nowMs,
}: {
  player: PublicPlayerState;
  room: PublicRoomState;
  viewerPlayerId: string | null;
  seatPosition: SeatPosition;
  nowMs: number;
}) {
  const isTurn = room.turnPlayerId === player.id;
  const isPassed = room.passedPlayerIds.includes(player.id);
  const showCount = room.settings.showCardCounts;
  const secondsLeft = isTurn ? formatCountdown(room.turnDeadlineAt, nowMs) : null;

  return (
    <div
      className={`absolute ${seatPositionClasses[seatPosition]} border bg-slate-950/78 p-2 shadow-2xl backdrop-blur sm:p-3 ${
        isTurn ? "border-emerald-300/70 shadow-[0_0_0_1px_rgba(110,231,183,0.35)]" : "border-white/12"
      }`}
      style={{ borderRadius: 10 }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-white sm:text-base">
            {player.name}
            {player.id === viewerPlayerId ? " · You" : ""}
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] uppercase tracking-[0.2em] text-white/45 sm:text-[11px]">
            <span>Seat {player.seat + 1}</span>
            {isTurn ? <span className="text-emerald-300">Turn</span> : null}
            {isPassed ? <span className="text-amber-200">Passed</span> : null}
            {player.finishedAt ? <span className="text-sky-200">Out</span> : null}
          </div>
        </div>
        <div className="text-right">
          <div className="inline-flex min-w-[58px] items-center justify-center border border-white/10 bg-white/8 px-2 py-1 text-xs text-white/75" style={{ borderRadius: 8 }}>
            {showCount || player.isSelf ? `${player.cardCount}` : "?"}
          </div>
          {isTurn && secondsLeft !== null ? <div className="mt-1 text-xs font-semibold text-emerald-200">{secondsLeft}s</div> : null}
        </div>
      </div>
      {!player.isSelf ? (
        <div className="mt-2 flex justify-center sm:mt-3">
          <CardBackFan count={player.cardCount} />
        </div>
      ) : null}
      {isTurn ? <div className="turn-seat-pulse pointer-events-none absolute inset-0" style={{ borderRadius: 10 }} /> : null}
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
  const [asideOpen, setAsideOpen] = useState(false);
  const [activeEffect, setActiveEffect] = useState<RoomEffect | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [turnSecondsInput, setTurnSecondsInput] = useState("20");
  const [sfxEnabled, setSfxEnabled] = useState(false);
  const [sfxVolume, setSfxVolume] = useState(DEFAULT_SFX_VOLUME);
  const [sfxSupported, setSfxSupported] = useState(true);
  const [sfxUnlocked, setSfxUnlocked] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | "unsupported">(
    typeof window !== "undefined" && "Notification" in window ? window.Notification.permission : "unsupported",
  );
  const [lastNotifiedTurnStart, setLastNotifiedTurnStart] = useState<string | null>(null);
  const audioEngineRef = useRef<AudioEngine | null>(null);
  const consumedEffectIdsRef = useRef<Set<string>>(new Set());
  const effectsPrimedRef = useRef(false);
  const effectMountedAtMsRef = useRef(Date.now());
  const activeEffectTimerRef = useRef<number | null>(null);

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
  const secondsLeft = formatCountdown(room?.turnDeadlineAt ?? null, nowMs);
  const currentTurnName = room?.turnPlayerId ? room.players.find((player) => player.id === room.turnPlayerId)?.name ?? "Unknown" : null;
  const sfxButtonLabel = !sfxSupported ? "SFX unavailable" : sfxEnabled && sfxUnlocked ? "SFX on" : "Enable SFX";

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

  const ensureAudioEngine = useCallback(async () => {
    let engine = audioEngineRef.current;

    if (!engine) {
      const AudioContextConstructor = getAudioContextConstructor();
      if (!AudioContextConstructor) {
        setSfxSupported(false);
        setSfxUnlocked(false);
        return null;
      }

      const context = new AudioContextConstructor();
      const masterGain = context.createGain();
      masterGain.gain.value = sfxVolume;
      masterGain.connect(context.destination);
      engine = { context, masterGain };
      audioEngineRef.current = engine;
    }

    engine.masterGain.gain.setTargetAtTime(sfxVolume, engine.context.currentTime, 0.02);

    if (engine.context.state === "suspended") {
      await engine.context.resume();
    }

    const unlocked = engine.context.state === "running";
    setSfxUnlocked(unlocked);
    return unlocked ? engine : null;
  }, [sfxVolume]);

  const toggleSfx = useCallback(async () => {
    if (sfxEnabled && sfxUnlocked) {
      setSfxEnabled(false);
      persistSfxPreferences({ enabled: false, volume: sfxVolume });
      return;
    }

    const engine = await ensureAudioEngine();
    if (!engine) {
      return;
    }

    setSfxEnabled(true);
    persistSfxPreferences({ enabled: true, volume: sfxVolume });
    playSfxReady(engine);
  }, [ensureAudioEngine, sfxEnabled, sfxUnlocked, sfxVolume]);

  const handleSfxVolumeChange = (value: number) => {
    const nextVolume = clampSfxVolume(value);
    setSfxVolume(nextVolume);
    persistSfxPreferences({ enabled: sfxEnabled, volume: nextVolume });

    if (audioEngineRef.current) {
      audioEngineRef.current.masterGain.gain.setTargetAtTime(nextVolume, audioEngineRef.current.context.currentTime, 0.02);
    }
  };

  const playEffectSfx = useCallback(
    (effect: RoomEffect) => {
      const engine = audioEngineRef.current;
      if (!sfxEnabled || !sfxUnlocked || !engine || engine.context.state !== "running") {
        if (sfxEnabled && engine?.context.state === "suspended") {
          setSfxUnlocked(false);
        }
        return;
      }

      engine.masterGain.gain.setTargetAtTime(sfxVolume, engine.context.currentTime, 0.02);
      playRankTwoSfx(effect, engine);
    },
    [sfxEnabled, sfxUnlocked, sfxVolume],
  );

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth >= 1280) {
      setAsideOpen(true);
    }
  }, []);

  useEffect(() => {
    setSfxSupported(Boolean(getAudioContextConstructor()));
    const preferences = readStoredSfxPreferences();
    setSfxEnabled(preferences.enabled);
    setSfxVolume(preferences.volume);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !("matchMedia" in window)) {
      return;
    }

    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(query.matches);
    updatePreference();
    query.addEventListener("change", updatePreference);
    return () => query.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    consumedEffectIdsRef.current.clear();
    effectsPrimedRef.current = false;
    effectMountedAtMsRef.current = Date.now();
    if (activeEffectTimerRef.current) {
      window.clearTimeout(activeEffectTimerRef.current);
      activeEffectTimerRef.current = null;
    }
    setActiveEffect(null);
  }, [code]);

  useEffect(() => {
    return () => {
      if (activeEffectTimerRef.current) {
        window.clearTimeout(activeEffectTimerRef.current);
      }
    };
  }, []);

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
    }, 1200);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [loadRoom, playerId]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setHandOrder((current) => syncHandOrder(current, selfPlayer?.hand ?? []));
    setSelectedCards((current) => current.filter((cardId) => selfPlayer?.hand?.includes(cardId)));
  }, [selfPlayer?.hand]);

  useEffect(() => {
    if (!room) {
      return;
    }

    const effect = room.lastEffect;
    if (!effectsPrimedRef.current) {
      effectsPrimedRef.current = true;
      if (effect) {
        consumedEffectIdsRef.current.add(effect.id);
      }
      return;
    }

    if (!effect || consumedEffectIdsRef.current.has(effect.id)) {
      return;
    }

    consumedEffectIdsRef.current.add(effect.id);

    const createdAtMs = Date.parse(effect.createdAt);
    if (Number.isFinite(createdAtMs) && createdAtMs + STALE_EFFECT_GRACE_MS < effectMountedAtMsRef.current) {
      return;
    }

    setActiveEffect(effect);
    playEffectSfx(effect);

    const effectDuration = prefersReducedMotion ? 1800 : effect.type === "chop-two" ? 3400 : 2600;
    if (activeEffectTimerRef.current) {
      window.clearTimeout(activeEffectTimerRef.current);
    }
    activeEffectTimerRef.current = window.setTimeout(() => {
      setActiveEffect(null);
      activeEffectTimerRef.current = null;
    }, effectDuration);
  }, [room, room?.lastEffect?.id, playEffectSfx, prefersReducedMotion]);

  useEffect(() => {
    if (room?.settings.turnSeconds === undefined) {
      return;
    }

    setTurnSecondsInput(String(room.settings.turnSeconds));
  }, [room?.settings.turnSeconds]);

  useEffect(() => {
    if (!canAct || !room?.turnStartedAt) {
      return;
    }

    if (room.turnStartedAt === lastNotifiedTurnStart) {
      return;
    }

    setLastNotifiedTurnStart(room.turnStartedAt);
    if (notificationPermission === "granted" && typeof document !== "undefined" && document.hidden) {
      new Notification("Your turn in Tiến Lên", {
        body: `${currentTurnName ?? "You"} are on the clock. ${secondsLeft ?? room.settings.turnSeconds}s left.`,
      });
    }
  }, [canAct, currentTurnName, lastNotifiedTurnStart, notificationPermission, room, secondsLeft]);

  const persistIdentity = (nextPlayerId: string, nextName: string) => {
    setPlayerId(nextPlayerId);
    localStorage.setItem(roomStorageKey(code), JSON.stringify({ playerId: nextPlayerId, name: nextName }));
  };

  const requestTurnNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window) || window.Notification.permission !== "default") {
      setNotificationPermission(typeof window !== "undefined" && "Notification" in window ? window.Notification.permission : "unsupported");
      return;
    }

    const permission = await window.Notification.requestPermission();
    setNotificationPermission(permission);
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
      <div className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 px-4 py-8 text-white sm:px-6">
        <Link href="/" className="text-sm text-white/55 transition hover:text-white">
          ← Back
        </Link>
        <div className="rounded-xl border border-white/10 bg-white/6 p-5 backdrop-blur">
          <div className="text-sm uppercase tracking-[0.24em] text-emerald-200">Room {code}</div>
          <h1 className="mt-3 text-3xl font-semibold">Take a seat at the table</h1>
          <p className="mt-3 leading-7 text-white/65">The room still has open seats. Join now, or keep the room open as an observer later if the hand starts before you sit down.</p>
          <div className="mt-6 space-y-4">
            <input
              value={joinName}
              onChange={(event) => setJoinName(event.target.value)}
              placeholder="Your name"
              className="w-full rounded-md border border-white/10 bg-black/20 px-4 py-3 outline-none placeholder:text-white/30 focus:border-emerald-300/60"
            />
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void postAction(`/api/rooms/${code}/join`, { name: joinName.trim() || "Player", playerId })}
                disabled={isBusy}
                className="rounded-md bg-emerald-400 px-5 py-3 font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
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
                className="rounded-md border border-white/15 px-5 py-3 text-white/80 transition hover:bg-white/8"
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
    <div className="mx-auto flex min-h-screen max-w-[1600px] flex-col gap-4 px-3 py-3 text-white sm:px-4 lg:px-6">
      <header className="rounded-xl border border-white/10 bg-white/6 px-4 py-4 backdrop-blur">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="space-y-2">
            <Link href="/" className="text-sm text-white/55 transition hover:text-white">
              ← Back to lobby maker
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="text-sm uppercase tracking-[0.28em] text-emerald-200">Room {code}</div>
              <span className="rounded-md border border-white/12 bg-black/15 px-3 py-1 text-sm text-white/72">{statusText}</span>
              {isObserver ? <span className="rounded-md bg-sky-400/15 px-3 py-1 text-sm text-sky-200">Observer mode</span> : null}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Southern Tiến Lên virtual table</h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-white/65">
              <span className="rounded-md border border-white/10 bg-black/15 px-3 py-1">Players seated: {room.players.length}/4</span>
              <span className="rounded-md border border-white/10 bg-black/15 px-3 py-1">Hand {room.handNumber}</span>
              <span className="rounded-md border border-white/10 bg-black/15 px-3 py-1">Current requirement: {comboTypeLabel(room.currentTrick?.combo ?? null)}</span>
              {currentTurnName ? <span className="rounded-md border border-emerald-300/20 bg-emerald-400/10 px-3 py-1 text-emerald-200">On the clock: {currentTurnName}{secondsLeft !== null ? ` · ${secondsLeft}s` : ""}</span> : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (inviteLink) {
                  void navigator.clipboard.writeText(inviteLink);
                }
              }}
              className="rounded-md border border-white/15 px-4 py-2 text-sm text-white/80 transition hover:bg-white/8"
            >
              Copy invite link
            </button>
            <button
              type="button"
              onClick={() => void toggleSfx()}
              disabled={!sfxSupported}
              aria-pressed={sfxEnabled && sfxUnlocked}
              className={`rounded-md border px-4 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-45 ${
                sfxEnabled && sfxUnlocked
                  ? "border-amber-200/35 bg-amber-300/16 text-amber-100 hover:bg-amber-300/22"
                  : "border-white/15 text-white/80 hover:bg-white/8"
              }`}
            >
              {sfxButtonLabel}
            </button>
            {sfxEnabled ? (
              <label className="flex items-center gap-2 rounded-md border border-white/12 bg-black/15 px-3 py-2 text-sm text-white/65">
                <span className="sr-only">SFX volume</span>
                <span aria-hidden="true">Vol</span>
                <input
                  type="range"
                  min="0"
                  max="0.8"
                  step="0.02"
                  value={sfxVolume}
                  onChange={(event) => handleSfxVolumeChange(Number(event.target.value))}
                  className="h-1 w-20 accent-amber-200"
                />
              </label>
            ) : null}
            {viewerHasSeat && notificationPermission === "default" ? (
              <button
                type="button"
                onClick={() => void requestTurnNotifications()}
                className="rounded-md border border-white/15 px-4 py-2 text-sm text-white/80 transition hover:bg-white/8"
              >
                Enable turn alerts
              </button>
            ) : null}
            {viewerHasSeat && notificationPermission === "denied" ? (
              <span className="rounded-md border border-amber-300/20 bg-amber-300/10 px-3 py-2 text-sm text-amber-100">Turn alerts blocked in browser</span>
            ) : null}
            {room.hostPlayerId === playerId ? (
              <button
                type="button"
                onClick={() => void postAction(`/api/rooms/${code}/start`, { playerId })}
                disabled={isBusy || room.players.length < 2 || room.status === "active"}
                className="rounded-md bg-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {room.status === "finished" ? "Deal next hand" : "Start hand"}
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {error ? <div className="rounded-md border border-rose-300/25 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">{error}</div> : null}

      <section className={`grid gap-4 ${asideOpen ? "xl:grid-cols-[minmax(0,1fr)_22rem]" : "xl:grid-cols-[minmax(0,1fr)_3.5rem]"}`}>
        <main className="space-y-4">
          <div className="relative overflow-hidden rounded-xl border border-[#5f3b20]/50 bg-[radial-gradient(circle_at_top,rgba(255,222,173,0.12),transparent_30%),linear-gradient(180deg,#6f4c2d_0%,#3a2414_100%)] p-2 shadow-[0_32px_96px_rgba(0,0,0,0.42)] sm:p-4">
            <div className="pointer-events-none absolute inset-3 rounded-[999px] border border-black/15 opacity-80 shadow-[inset_0_10px_30px_rgba(255,255,255,0.04)]" />
            <div className="relative h-[480px] rounded-[999px] border border-emerald-300/20 bg-[radial-gradient(circle_at_center,rgba(26,122,88,0.9)_0%,rgba(8,49,37,0.96)_68%,rgba(5,26,20,1)_100%)] shadow-[inset_0_18px_70px_rgba(255,255,255,0.1),0_30px_70px_rgba(0,0,0,0.45)] sm:h-[560px] lg:h-[620px]">
              <div className="absolute inset-0 rounded-[999px] bg-[radial-gradient(circle_at_center,transparent_40%,rgba(0,0,0,0.28)_100%)]" />

              {room.players.map((player) => (
                <PlayerSeat
                  key={player.id}
                  player={player}
                  room={room}
                  viewerPlayerId={playerId}
                  seatPosition={visualSeatPosition(player.seat, anchorSeat)}
                  nowMs={nowMs}
                />
              ))}

              <div className={`absolute left-1/2 top-1/2 w-[min(94%,34rem)] -translate-x-1/2 -translate-y-1/2 border border-white/10 bg-slate-950/35 px-4 py-5 text-center backdrop-blur sm:px-6 sm:py-6 ${tableHasTwo ? "table-two-glow" : ""}`} style={{ borderRadius: 14 }}>
                <div className="text-xs uppercase tracking-[0.34em] text-white/40">Current table</div>
                <h2 className="mt-2 text-xl font-semibold text-white sm:text-2xl">{comboLabel(room.currentTrick?.combo ?? null)}</h2>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm text-white/60">
                  <span className="rounded-md border border-white/10 bg-white/6 px-3 py-1">Requirement: {comboTypeLabel(room.currentTrick?.combo ?? null)}</span>
                  {currentTurnName ? <span className="rounded-md border border-emerald-300/20 bg-emerald-400/10 px-3 py-1 text-emerald-200">Turn: {currentTurnName}{secondsLeft !== null ? ` · ${secondsLeft}s` : ""}</span> : null}
                </div>

                <div className="mt-5 flex min-h-28 flex-wrap items-center justify-center gap-2 sm:min-h-40 sm:gap-3">
                  {room.currentTrick?.cards.length ? (
                    room.currentTrick.cards.map((cardId, index) => (
                      <Image
                        key={`${cardId}-${index}`}
                        src={cardImageUrl(cardId)}
                        alt={cardLabel(cardId)}
                        width={102}
                        height={144}
                        unoptimized
                        className={`table-play-card h-24 w-[68px] object-cover shadow-2xl sm:h-36 sm:w-[6.4rem] ${
                          activeEffect?.type === "chop-two"
                            ? "chop-shake table-special-card-chop"
                            : activeEffect?.type === "play-two"
                              ? "table-special-card-two"
                              : ""
                        }`}
                        style={{ animationDelay: `${index * 80}ms`, borderRadius: 4 }}
                      />
                    ))
                  ) : (
                    <div className="rounded-md border border-dashed border-white/12 px-6 py-5 text-sm text-white/45">
                      Empty table. Whoever won the last pile leads the next one.
                    </div>
                  )}
                </div>
              </div>

              {activeEffect ? (
                <div className={`special-move-field ${activeEffect.type === "chop-two" ? "special-move-field-chop" : "special-move-field-two"}`} aria-hidden="true">
                  <div className="special-shockwave special-shockwave-a" />
                  <div className="special-shockwave special-shockwave-b" />
                  <div className="special-speed-lines" />
                </div>
              ) : null}

              {activeEffect ? (
                <div className={`effect-banner ${activeEffect.type === "chop-two" ? "effect-banner-chop" : "effect-banner-two"}`}>
                  <div className="effect-banner-noise" />
                  <div className="relative z-10 flex flex-col items-center gap-2 px-6 py-5 text-center text-white">
                    <div className="text-xs font-black uppercase text-white/75">{effectKicker(activeEffect)}</div>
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

          <div className="rounded-xl border border-white/10 bg-white/6 p-4 shadow-[0_24px_80px_rgba(0,0,0,0.28)] backdrop-blur sm:p-5">
            <div className="flex flex-col gap-4 border-b border-white/10 pb-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="text-sm uppercase tracking-[0.25em] text-white/35">Your hand</div>
                <div className="mt-2 text-2xl font-semibold text-white">{viewerHasSeat ? `${orderedHand.length} cards` : "Observer seat"}</div>
                <div className="mt-2 flex flex-wrap gap-2 text-sm text-white/60">
                  <span className="rounded-md border border-white/10 bg-black/15 px-3 py-1.5">Selection: {selectionText}</span>
                  {canAct ? <span className="rounded-md border border-emerald-300/20 bg-emerald-400/10 px-3 py-1.5 text-emerald-200">Your move</span> : null}
                  {draggedCardId ? <span className="rounded-md border border-white/10 bg-black/15 px-3 py-1.5">Drag to reorder</span> : null}
                </div>
              </div>

              {viewerHasSeat ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void postAction(`/api/rooms/${code}/play`, { playerId, cardIds: selectedCards })}
                    disabled={!canAct || !selectionCombo || isBusy}
                    className="rounded-md bg-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Play selected
                  </button>
                  <button
                    type="button"
                    onClick={() => void postAction(`/api/rooms/${code}/pass`, { playerId })}
                    disabled={!canAct || !room.currentTrick || isBusy}
                    className="rounded-md border border-white/15 px-4 py-2 text-sm text-white/85 transition hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Pass
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHandOrder(selfPlayer?.hand ?? []);
                      setSelectedCards([]);
                    }}
                    className="rounded-md border border-white/15 px-4 py-2 text-sm text-white/70 transition hover:bg-white/8"
                  >
                    Reset hand order
                  </button>
                </div>
              ) : (
                <div className="rounded-md border border-white/10 bg-black/15 px-4 py-2 text-sm text-white/65">
                  You are watching this table as an observer.
                </div>
              )}
            </div>

            {viewerHasSeat ? (
              <div className="mt-5 overflow-x-auto overflow-y-visible px-1 pt-6 pb-4">
                <div className="flex min-w-max items-end pr-12">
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
                        className={`group relative shrink-0 p-1 transition duration-200 ${draggedCardId === cardId ? "opacity-40" : "opacity-100"}`}
                        style={handFanStyle(index, orderedHand.length, selected)}
                      >
                        <Image
                          src={cardImageUrl(cardId)}
                          alt={cardLabel(cardId)}
                          width={128}
                          height={176}
                          unoptimized
                          className={`h-36 w-24 object-cover shadow-[0_18px_40px_rgba(0,0,0,0.45)] transition sm:h-44 sm:w-32 ${
                            selected ? "ring-3 ring-emerald-300/60" : "group-hover:-translate-y-1 group-hover:shadow-[0_22px_50px_rgba(0,0,0,0.5)]"
                          }`}
                          style={{ borderRadius: 4 }}
                        />
                        <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-md border border-white/12 bg-slate-950/90 px-2 py-1 text-[10px] uppercase tracking-[0.22em] text-white/60 sm:text-[11px]">
                          Drag
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-md border border-dashed border-white/10 px-5 py-6 text-sm text-white/50">
                Observers cannot see a private hand, but can watch the table, turn flow, played-card history, and the funny 2 animations.
              </div>
            )}
          </div>
        </main>

        <aside className={`rounded-xl border border-white/10 bg-white/6 backdrop-blur transition-all duration-300 ${asideOpen ? "p-4" : "flex items-start justify-center p-2"}`}>
          {asideOpen ? (
            <div className="flex h-full flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm uppercase tracking-[0.25em] text-white/35">Table tools</div>
                  <div className="mt-1 text-lg font-semibold text-white">Rules, settings, logs</div>
                </div>
                <button
                  type="button"
                  onClick={() => setAsideOpen(false)}
                  className="rounded-md border border-white/15 px-3 py-2 text-sm text-white/75 transition hover:bg-white/8"
                >
                  Collapse
                </button>
              </div>

              {room.hostPlayerId === playerId ? (
                <div className="rounded-lg border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-[0.25em] text-emerald-200">Host settings</div>
                  <div className="mt-3 space-y-3 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="font-medium text-white">Show card counts</div>
                        <div className="text-white/55">Show or hide opponent card counts.</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void postAction(`/api/rooms/${code}/settings`, { playerId, showCardCounts: !room.settings.showCardCounts })}
                        className={`rounded-md px-3 py-2 font-semibold transition ${
                          room.settings.showCardCounts
                            ? "bg-emerald-400 text-slate-950 hover:bg-emerald-300"
                            : "border border-white/15 bg-transparent text-white/85 hover:bg-white/8"
                        }`}
                      >
                        {room.settings.showCardCounts ? "On" : "Off"}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="font-medium text-white">Show all played cards</div>
                        <div className="text-white/55">Let everyone inspect the per-play history for the current hand.</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void postAction(`/api/rooms/${code}/settings`, { playerId, showPlayedCards: !room.settings.showPlayedCards })}
                        className={`rounded-md px-3 py-2 font-semibold transition ${
                          room.settings.showPlayedCards
                            ? "bg-emerald-400 text-slate-950 hover:bg-emerald-300"
                            : "border border-white/15 bg-transparent text-white/85 hover:bg-white/8"
                        }`}
                      >
                        {room.settings.showPlayedCards ? "On" : "Off"}
                      </button>
                    </div>

                    <div>
                      <div className="font-medium text-white">Turn timeout</div>
                      <div className="mt-1 text-white/55">Default 20s. The table auto-passes on live piles, and auto-opens the lowest legal lead if someone times out on an empty table.</div>
                      <div className="mt-3 flex items-center gap-2">
                        <input
                          type="number"
                          min={5}
                          max={120}
                          value={turnSecondsInput}
                          onChange={(event) => setTurnSecondsInput(event.target.value)}
                          className="w-24 rounded-md border border-white/10 bg-black/20 px-3 py-2 text-white outline-none focus:border-emerald-300/60"
                        />
                        <span className="text-white/55">seconds</span>
                        <button
                          type="button"
                          onClick={() => void postAction(`/api/rooms/${code}/settings`, { playerId, turnSeconds: Number(turnSecondsInput) || room.settings.turnSeconds })}
                          className="rounded-md bg-emerald-400 px-3 py-2 font-semibold text-slate-950 transition hover:bg-emerald-300"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="rounded-lg border border-white/10 bg-black/20 p-4">
                <div className="text-xs uppercase tracking-[0.25em] text-white/35">Rules in this build</div>
                <ul className="mt-4 space-y-2 text-sm leading-7 text-white/72">
                  <li>• The table keeps going until only one player is left standing.</li>
                  <li>• Whoever wins the last pile leads the next pile.</li>
                  <li>• Mixed-suit straights are allowed, and 2 cannot appear in them.</li>
                  <li>• Singles, pairs, triples, quads, straights, and double straights are legal.</li>
                  <li>• A single 2 can be chopped by any quad or any 3-pair+ double straight.</li>
                  <li>• Rooms can start with 2, 3, or 4 seated players.</li>
                </ul>
              </div>

              {room.settings.showPlayedCards ? (
                <div className="rounded-lg border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-[0.25em] text-white/35">Played-card history</div>
                  <div className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
                    {room.playedHistory.length ? (
                      room.playedHistory.map((entry) => (
                        <div key={entry.id} className="rounded-md border border-white/8 bg-white/6 px-3 py-3">
                          <div className="text-sm font-medium text-white">{entry.byPlayerName}</div>
                          <div className="text-xs uppercase tracking-[0.2em] text-white/45">{comboTypeLabel(entry.combo)} · Hand {entry.handNumber}</div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {cardMiniStack(entry.cards).map((cardId) => (
                              <Image
                                key={`${entry.id}-${cardId}`}
                                src={cardImageUrl(cardId)}
                                alt={cardLabel(cardId)}
                                width={48}
                                height={68}
                                unoptimized
                                className="h-16 w-11 object-cover shadow-md"
                                style={{ borderRadius: 4 }}
                              />
                            ))}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-sm text-white/45">No plays have been recorded in this hand yet.</div>
                    )}
                  </div>
                </div>
              ) : null}

              <div className="min-h-0 flex-1 rounded-lg border border-white/10 bg-black/20 p-4">
                <div className="text-xs uppercase tracking-[0.25em] text-white/35">Activity log</div>
                <div className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1 text-sm text-white/70">
                  {room.log.map((entry, index) => (
                    <div key={`${entry}-${index}`} className="rounded-md border border-white/8 bg-white/6 px-4 py-3">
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
              className="flex h-full min-h-28 items-center justify-center rounded-md border border-white/12 bg-black/20 px-3 text-xs uppercase tracking-[0.34em] text-white/65 transition hover:bg-white/8 [writing-mode:vertical-rl]"
            >
              Open panel
            </button>
          )}
        </aside>
      </section>
    </div>
  );
}
