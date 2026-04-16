import { NextResponse } from "next/server";

import { createEmptyRoom, makePublicRoomState } from "@/lib/tien-len";
import { listRooms, roomExists, writeRoom } from "@/lib/room-store";

export const dynamic = "force-dynamic";

function createRoomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";

  for (let index = 0; index < 6; index += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }

  return code;
}

export async function GET() {
  try {
    return NextResponse.json({ rooms: await listRooms() });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unable to list rooms.",
      },
      { status: 400 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { name?: string };
    const name = body.name?.trim() || "Host";
    const playerId = crypto.randomUUID();

    let code = createRoomCode();
    while (await roomExists(code)) {
      code = createRoomCode();
    }

    const room = await writeRoom(createEmptyRoom(code, playerId, name));

    return NextResponse.json({
      code,
      playerId,
      room: makePublicRoomState(room, playerId),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unable to create room.",
      },
      { status: 400 },
    );
  }
}
