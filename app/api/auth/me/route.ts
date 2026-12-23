import type { NextRequest } from "next/server"
import { getRider, publicRider } from "@/lib/auth"
import { error, json } from "@/lib/api"

export async function GET(req: NextRequest) {
  const rider = await getRider(req)
  return rider ? json({ rider: publicRider(rider) }) : error("Unauthorized", 401)
}
