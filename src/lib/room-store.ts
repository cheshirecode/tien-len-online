import { BlobNotFoundError, get, head, put } from "@vercel/blob";

import type { RoomState } from "@/lib/tien-len";

const ROOM_PREFIX = "rooms/";

function ensureToken() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error("Missing BLOB_READ_WRITE_TOKEN. Create a Vercel Blob store and add its read/write token.");
  }
}

function roomPath(code: string) {
  return `${ROOM_PREFIX}${code.toUpperCase()}.json`;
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

  const result = await get(roomPath(code), {
    access: "private",
    useCache: false,
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });

  if (!result || result.statusCode !== 200) {
    return null;
  }

  const json = await new Response(result.stream).text();
  return JSON.parse(json) as RoomState;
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
  const savedRoom = await writeRoom(nextRoom);

  return {
    room: savedRoom,
    payload,
  };
}
