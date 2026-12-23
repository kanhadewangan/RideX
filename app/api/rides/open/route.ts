import type { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { getRider } from "@/lib/auth"
import { error, json } from "@/lib/api"

// Only an available driver can see unassigned requests from other riders.
export async function GET(req: NextRequest) {
  const rider = await getRider(req)
  if (!rider) return error("Unauthorized", 401)
  if (!rider.walletAddress) return error("Connect and verify your wallet to drive.", 403)
  const driver = await prisma.driver.findUnique({ where: { walletAddress: rider.walletAddress } })
  if (!driver) return error("Not registered as a driver", 403)
  if (!driver.isAvailable) return json({ rides: [] })
  // shortcut: newest 20 globally, no distance filter — sort/filter by driver lat/lng once there are many drivers.
  const rides = await prisma.ride.findMany({
    where: { status: "REQUESTED", driverId: null, riderId: { not: rider.id } },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: {
      id: true, rideType: true, pickupAddress: true, pickupLat: true, pickupLng: true,
      dropoffAddress: true, dropoffLat: true, dropoffLng: true, distanceKm: true, fareLamports: true, createdAt: true,
    },
  })
  return json({ rides })
}
