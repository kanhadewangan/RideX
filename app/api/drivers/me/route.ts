import type { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { getRider } from "@/lib/auth"
import { error, json } from "@/lib/api"
import { ACTIVE_STATUSES } from "@/lib/ride-status"

// The signed-in wallet's driver profile plus its current active ride (if any).
export async function GET(req: NextRequest) {
  const rider = await getRider(req)
  if (!rider) return error("Unauthorized", 401)
  if (!rider.walletAddress) return error("Connect and verify your wallet to drive.", 403)
  const driver = await prisma.driver.findUnique({ where: { walletAddress: rider.walletAddress } })
  if (!driver) return error("Not registered as a driver", 404)
  const activeRide = await prisma.ride.findFirst({
    where: { driverId: driver.id, status: { in: ACTIVE_STATUSES } },
    orderBy: { updatedAt: "desc" },
  })
  const lastTrip = await prisma.ride.findFirst({
    where: { driverId: driver.id, status: "COMPLETED" },
    orderBy: { createdAt: "desc" },
    select: { id: true, fareLamports: true, paidAt: true, paymentTxSignature: true },
  })
  return json({ driver, activeRide, lastTrip })
}
