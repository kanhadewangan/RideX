import type { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { getRider } from "@/lib/auth"
import { driverInput, error, json, parseBody } from "@/lib/api"

// Registers (or updates) the signed-in wallet as a driver.
export async function POST(req: NextRequest) {
  const rider = await getRider(req)
  if (!rider) return error("Unauthorized", 401)
  if (!rider.walletAddress) return error("Connect and verify your wallet to drive.", 403)
  const body = await parseBody(req, driverInput)
  if (body.res) return body.res
  const driver = await prisma.driver.upsert({
    where: { walletAddress: rider.walletAddress },
    create: { walletAddress: rider.walletAddress, ...body.data },
    update: body.data,
  })
  return json({ driver })
}
