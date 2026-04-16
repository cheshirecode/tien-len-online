import { NextResponse } from "next/server";

import { addPlayerToRoom, makePublicRoomState } from "@/lib/tien-len";
import { withRoomMutation } from "@/lib/room-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/join">) {
  try {
    const { code } = await context.params;
    const body = (await request.json()) as { name?: string; playerId?: string };
    const name = body.name?.trim() || "Player";
    const playerId = body.playerId?.trim() || crypto.randomUUID();

    const result = await withRoomMutation(code, async (room) => {
      const nextRoom = addPlayerToRoom(room, playerId, name);
      return {
        room: nextRoom,
        payload: {
          playerId,
        },
      };
    });

    return NextResponse.json({
      playerId: result.payload.playerId,
      room: makePublicRoomState(result.room, playerId),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unable to join room.",
      },
      { status: 400 },
    );
  }
}
