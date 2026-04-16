import { NextResponse } from "next/server";

import { makePublicRoomState, playCards } from "@/lib/tien-len";
import { withRoomMutation } from "@/lib/room-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/play">) {
  try {
    const { code } = await context.params;
    const body = (await request.json()) as { playerId?: string; cardIds?: string[] };
    const playerId = body.playerId?.trim();
    const cardIds = body.cardIds ?? [];

    if (!playerId) {
      throw new Error("Missing player id.");
    }

    const result = await withRoomMutation(code, async (room) => ({
      room: playCards(room, playerId, cardIds),
      payload: null,
    }));

    return NextResponse.json({ room: makePublicRoomState(result.room, playerId) });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unable to play cards.",
      },
      { status: 400 },
    );
  }
}
