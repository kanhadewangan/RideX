import type { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { getRider } from "@/lib/auth"
import { error } from "@/lib/api"

export { TRANSITIONS } from "@/lib/ride-status"

export const driverPublic = { select: { name: true, vehicle: true, plate: true, rating: true } }

// Loads the session rider, the driver profile tied to the same wallet (if any), and the ride.
// Returns 404 (not 403) to strangers so ride ids can't be probed.
export async function loadRide(req: NextRequest, id: string, { allowAnyDriver = false } = {}) {
  const rider = await getRider(req)
  if (!rider) return { res: error("Unauthorized", 401) } as const
  const [ride, driver] = await Promise.all([
    prisma.ride.findUnique({ where: { id }, include: { driver: driverPublic } }),
    rider.walletAddress ? prisma.driver.findUnique({ where: { walletAddress: rider.walletAddress } }) : null,
  ])
  const isRider = !!ride && ride.riderId === rider.id
  const isDriver = !!ride && !!driver && (ride.driverId === driver.id || (allowAnyDriver && !ride.driverId && ride.status === "REQUESTED" && !isRider))
  if (!ride || (!isRider && !isDriver)) return { res: error("Ride not found", 404) } as const
  return { ride, rider, driver, isRider, isDriver } as const
}

// Direct driver settlement is the local devnet default. Other networks require
// an explicitly configured treasury. Never take the payee from the requester.
export async function paymentRecipient(driverId: string | null) {
  if (!driverId) return null
  const treasury = process.env.NEXT_PUBLIC_RIDEX_TREASURY
  if (treasury) return treasury
  const rpc = process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.devnet.solana.com"
  if (new URL(rpc).hostname !== "api.devnet.solana.com") return null
  return (await prisma.driver.findUnique({ where: { id: driverId }, select: { walletAddress: true } }))?.walletAddress ?? null
}
