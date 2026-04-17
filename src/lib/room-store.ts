import { getSupabaseAdminClient } from "@/lib/supabase-admin";
import { makeRoomSummary, normalizeRoomState, resolveExpiredTurn, type RoomState, type RoomSummary } from "@/lib/tien-len";

const ROOM_EXPIRY_MS = {
  lobby: 1000 * 60 * 60 * 6,
  active: 1000 * 60 * 60 * 24,
  finished: 1000 * 60 * 60 * 3,
} as const;

type RoomRow = {
  code: string;
  state: RoomState;
  created_at: string;
  updated_at: string;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getSupabase(): any {
  return getSupabaseAdminClient();
}

function roomExpiryMs(room: RoomState) {
  return ROOM_EXPIRY_MS[room.status];
}

function isExpiredRoom(room: RoomState, now = Date.now()) {
  return Date.parse(room.updatedAt) + roomExpiryMs(room) <= now;
}

function rowToRoom(row: RoomRow): RoomState {
  return normalizeRoomState({
    ...row.state,
    code: row.code.toUpperCase(),
    createdAt: row.state?.createdAt ?? row.created_at,
    updatedAt: row.updated_at,
  });
}

async function deleteRooms(codes: string[]) {
  if (!codes.length) {
    return;
  }

  const supabase = getSupabase();
  const { error } = await supabase.from("game_rooms").delete().in("code", codes.map((code) => code.toUpperCase()));
  if (error) {
    throw new Error(error.message);
  }
}

export async function roomExists(code: string) {
  const supabase = getSupabase();
  const { data, error } = await supabase.from("game_rooms").select("code").eq("code", code.toUpperCase()).maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return Boolean(data);
}

export async function readRoom(code: string) {
  const supabase = getSupabase();
  const { data, error } = await supabase.from("game_rooms").select("code, state, created_at, updated_at").eq("code", code.toUpperCase()).maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    return null;
  }

  const hydrated = rowToRoom(data as RoomRow);
  if (isExpiredRoom(hydrated)) {
    await deleteRooms([hydrated.code]);
    return null;
  }

  const normalized = resolveExpiredTurn(hydrated);
  if (JSON.stringify(normalized) !== JSON.stringify(hydrated)) {
    return writeRoom(normalized);
  }

  return normalized;
}

export async function writeRoom(room: RoomState) {
  const supabase = getSupabase();

  const updatedRoom = {
    ...room,
    code: room.code.toUpperCase(),
    updatedAt: new Date().toISOString(),
  } satisfies RoomState;

  const payload = {
    code: updatedRoom.code,
    state: updatedRoom,
    created_at: updatedRoom.createdAt,
    updated_at: updatedRoom.updatedAt,
  };

  const { data, error } = await supabase
    .from("game_rooms")
    .upsert(payload, { onConflict: "code" })
    .select("code, state, created_at, updated_at")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return rowToRoom(data as RoomRow);
}

export async function withRoomMutation<T>(
  code: string,
  mutator: (room: RoomState) => Promise<{ room: RoomState; payload: T }> | { room: RoomState; payload: T },
) {
  const room = await readRoom(code);
  if (!room) {
    throw new Error("Room not found.");
  }

  const { room: nextRoom, payload } = await mutator(room);
  const savedRoom = await writeRoom(resolveExpiredTurn(nextRoom));

  return {
    room: savedRoom,
    payload,
  };
}

export async function listRooms(): Promise<RoomSummary[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("game_rooms")
    .select("code, state, created_at, updated_at")
    .order("updated_at", { ascending: false })
    .limit(200);

  if (error) {
    throw new Error(error.message);
  }

  const rooms: RoomState[] = (data ?? []).map((row: unknown) => rowToRoom(row as RoomRow));
  const expiredCodes = rooms.filter((room) => isExpiredRoom(room)).map((room) => room.code);
  if (expiredCodes.length) {
    await deleteRooms(expiredCodes);
  }

  return rooms
    .filter((room) => !expiredCodes.includes(room.code))
    .map((room) => makeRoomSummary(room))
    .sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt));
}
