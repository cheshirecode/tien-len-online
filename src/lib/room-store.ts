import { BlobNotFoundError, del, get, head, list, put } from "@vercel/blob";

import { makeRoomSummary, normalizeRoomState, resolveExpiredTurn, type RoomState, type RoomSummary } from "@/lib/tien-len";

const ROOM_PREFIX = "rooms/";
const ROOM_EXPIRY_MS = {
  lobby: 1000 * 60 * 60 * 6,
  active: 1000 * 60 * 60 * 24,
  finished: 1000 * 60 * 60 * 3,
} as const;

function ensureToken() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error("Missing BLOB_READ_WRITE_TOKEN. Create a Vercel Blob store and add its read/write token.");
  }
}

function roomPath(code: string) {
  return `${ROOM_PREFIX}${code.toUpperCase()}.json`;
}

function roomExpiryMs(room: RoomState) {
  return ROOM_EXPIRY_MS[room.status];
}

function isExpiredRoom(room: RoomState, now = Date.now()) {
  return Date.parse(room.updatedAt) + roomExpiryMs(room) <= now;
}

async function deleteRoomPath(pathname: string) {
  ensureToken();
  await del(pathname, { token: process.env.BLOB_READ_WRITE_TOKEN });
}

export async function roomExists(code: string) {
  ensureToken();

  try {
    await head(roomPath(code), { token: process.env.BLOB_READ_WRITE_TOKEN });
    return true;
  } catch (error) {
    if (error instanceof BlobNotFoundError) {
      return false;
    }

    throw error;
  }
}

export async function readRoom(code: string) {
  ensureToken();

  const path = roomPath(code);
  const result = await get(path, {
    access: "private",
    useCache: false,
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });

  if (!result || result.statusCode !== 200) {
    return null;
  }

  const json = await new Response(result.stream).text();
  const parsed = JSON.parse(json) as RoomState;
  const hydrated = normalizeRoomState(parsed);
  if (isExpiredRoom(hydrated)) {
    await deleteRoomPath(path);
    return null;
  }

  const normalized = resolveExpiredTurn(hydrated);
  if (JSON.stringify(normalized) !== JSON.stringify(parsed)) {
    return writeRoom(normalized);
  }

  return normalized;
}

export async function writeRoom(room: RoomState) {
  ensureToken();

  const updatedRoom = {
    ...room,
    code: room.code.toUpperCase(),
    updatedAt: new Date().toISOString(),
  } satisfies RoomState;

  await put(roomPath(updatedRoom.code), JSON.stringify(updatedRoom, null, 2), {
    access: "private",
    allowOverwrite: true,
    contentType: "application/json",
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });

  return updatedRoom;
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
  ensureToken();

  const rooms: RoomSummary[] = [];
  let cursor: string | undefined;

  do {
    const result = await list({
      prefix: ROOM_PREFIX,
      cursor,
      limit: 200,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });

    for (const blob of result.blobs) {
      const room = await readRoom(blob.pathname.replace(/^rooms\//, "").replace(/\.json$/, ""));
      if (room) {
        rooms.push(makeRoomSummary(room));
      }
    }

    cursor = result.hasMore ? result.cursor : undefined;
  } while (cursor);

  return rooms.sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt));
}
