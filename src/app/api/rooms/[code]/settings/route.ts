import { NextResponse } from "next/server";

import { makePublicRoomState, updateRoomSettings } from "@/lib/tien-len";
import { withRoomMutation } from "@/lib/room-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: RouteContext<"/api/rooms/[code]/settings">) {
  try {
    const { code } = await context.params;
    const body = (await request.json()) as { playerId?: string; showCardCounts?: boolean; showPlayedCards?: boolean; turnSeconds?: number };
    const playerId = body.playerId?.trim();

    if (!playerId) {
      throw new Error("Missing player id.");
    }

    const result = await withRoomMutation(code, async (room) => {
      if (room.hostPlayerId !== playerId) {
        throw new Error("Only the host can change room settings.");
      }

      return {
        room: updateRoomSettings(room, {
          ...(body.showCardCounts === undefined ? {} : { showCardCounts: Boolean(body.showCardCounts) }),
          ...(body.showPlayedCards === undefined ? {} : { showPlayedCards: Boolean(body.showPlayedCards) }),
          ...(body.turnSeconds === undefined ? {} : { turnSeconds: Number(body.turnSeconds) }),
        }),
        payload: null,
      };
    });

    return NextResponse.json({ room: makePublicRoomState(result.room, playerId) });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unable to update room settings.",
      },
      { status: 400 },
    );
  }
}
