import { NextResponse } from "next/server";

import { makePublicRoomState, passTurn } from "@/lib/tien-len";
import { withRoomMutation } from "@/lib/room-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/pass">) {
  try {
    const { code } = await context.params;
    const body = (await request.json()) as { playerId?: string };
    const playerId = body.playerId?.trim();

    if (!playerId) {
      throw new Error("Missing player id.");
    }

    const result = await withRoomMutation(code, async (room) => ({
      room: passTurn(room, playerId),
      payload: null,
    }));

    return NextResponse.json({ room: makePublicRoomState(result.room, playerId) });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unable to pass.",
      },
      { status: 400 },
    );
  }
}
