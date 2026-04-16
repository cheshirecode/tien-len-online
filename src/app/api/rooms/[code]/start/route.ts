import { NextResponse } from "next/server";

import { makePublicRoomState, startHand } from "@/lib/tien-len";
import { withRoomMutation } from "@/lib/room-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/start">) {
  try {
    const { code } = await context.params;
    const body = (await request.json()) as { playerId?: string };
    const playerId = body.playerId?.trim();

    if (!playerId) {
      throw new Error("Missing player id.");
    }

    const result = await withRoomMutation(code, async (room) => {
      if (room.hostPlayerId !== playerId) {
        throw new Error("Only the host can start the hand.");
      }

      if (room.status === "active") {
        throw new Error("Finish the current hand before dealing a new one.");
      }

      if (room.players.length !== 4) {
        throw new Error("Southern Tiến Lên needs 4 players in this build.");
      }

      return {
        room: startHand(room),
        payload: null,
      };
    });

    return NextResponse.json({ room: makePublicRoomState(result.room, playerId) });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unable to start hand.",
      },
      { status: 400 },
    );
  }
}
