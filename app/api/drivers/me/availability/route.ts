import type { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { getRider } from "@/lib/auth"
import { availabilityInput, error, json, parseBody } from "@/lib/api"
import { ACTIVE_STATUSES } from "@/lib/ride-status"

export async function PATCH(req: NextRequest) {
  const rider = await getRider(req)
  if (!rider) return error("Unauthorized", 401)
  if (!rider.walletAddress) return error("Connect and verify your wallet to drive.", 403)
  const body = await parseBody(req, availabilityInput)
  if (body.res) return body.res
  const driver = await prisma.driver.findUnique({ where: { walletAddress: rider.walletAddress } })
  if (!driver) return error("Not registered as a driver", 404)
  const { isAvailable, lat, lng } = body.data
  const updated = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Driver" WHERE id = ${driver.id} FOR UPDATE`
    if (isAvailable && await tx.ride.count({ where: { driverId: driver.id, status: { in: ACTIVE_STATUSES } } })) return null
    return tx.driver.update({ where: { id: driver.id }, data: { isAvailable, lat, lng } })
  })
  return updated ? json({ driver: updated }) : error("Finish your active ride first", 409)
}
