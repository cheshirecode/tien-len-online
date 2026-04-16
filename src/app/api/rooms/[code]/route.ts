import { NextResponse } from "next/server";

import { makePublicRoomState } from "@/lib/tien-len";
import { readRoom } from "@/lib/room-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: RouteContext<"/api/rooms/[code]">) {
  const { code } = await context.params;
  const url = new URL(request.url);
  const playerId = url.searchParams.get("playerId");
  const room = await readRoom(code);

  if (!room) {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  return NextResponse.json({ room: makePublicRoomState(room, playerId) });
}
