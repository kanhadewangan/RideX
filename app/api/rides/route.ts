import type { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { getRider } from "@/lib/auth"
import { quoteFare } from "@/lib/fare"
import { error, json, parseBody, rideInput, uniqueConflict } from "@/lib/api"
import { driverPublic } from "@/lib/rides"

export async function POST(req: NextRequest) {
  const rider = await getRider(req)
  if (!rider) return error("Unauthorized", 401)
  const body = await parseBody(req, rideInput)
  if (body.res) return body.res
  const { rideType, pickup, dropoff, pickupAddress, dropoffAddress } = body.data
  // Fare is always computed server-side.
  const { distanceKm, fareLamports } = quoteFare(rideType, pickup, dropoff)
  if (distanceKm === 0) return error("Pickup and destination must be different", 400)
  try {
    const ride = await prisma.ride.create({
      data: {
        riderId: rider.id,
        rideType,
        pickupAddress,
        pickupLat: pickup.lat,
        pickupLng: pickup.lng,
        dropoffAddress,
        dropoffLat: dropoff.lat,
        dropoffLng: dropoff.lng,
        distanceKm,
        fareLamports,
      },
    })
    return json({ ride }, 201)
  } catch (err) {
    if (!uniqueConflict(err)) throw err
    const active = await prisma.ride.findFirst({
      where: { riderId: rider.id, status: { in: ["REQUESTED", "ACCEPTED", "ARRIVING", "IN_PROGRESS"] } },
      select: { id: true },
    })
    return json({ error: "You already have an active ride", rideId: active?.id }, 409)
  }
}

export async function GET(req: NextRequest) {
  const rider = await getRider(req)
  if (!rider) return error("Unauthorized", 401)
  const after = req.nextUrl.searchParams.get("after")
  if (after && !(await prisma.ride.findFirst({ where: { id: after, riderId: rider.id }, select: { id: true } })))
    return error("Invalid cursor", 400)
  const rides = await prisma.ride.findMany({
    where: { riderId: rider.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...(after ? { cursor: { id: after }, skip: 1 } : {}),
    take: 51,
    include: { driver: driverPublic },
  })
  return json({ rides: rides.slice(0, 50), nextCursor: rides.length > 50 ? rides[49].id : null })
}
