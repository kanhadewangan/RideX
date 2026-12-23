import type { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { error, json, parseBody, trackInput } from "@/lib/api"
import { loadRide } from "@/lib/rides"
import { ACTIVE_STATUSES } from "@/lib/ride-status"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const r = await loadRide(req, (await params).id)
  if (r.res) return r.res
  if (!r.isDriver) return error("Forbidden", 403)
  if (!ACTIVE_STATUSES.includes(r.ride.status)) return error("Ride is not active", 409)
  const body = await parseBody(req, trackInput)
  if (body.res) return body.res
  const { lat, lng } = body.data
  const point = await prisma.$transaction(async (tx) => {
    // Serialize GPS updates with trip completion and cancellation.
    const [active] = await tx.$queryRaw<{ status: string }[]>`SELECT "status" FROM "Ride"
      WHERE id = ${r.ride.id} AND "driverId" = ${r.driver!.id} FOR UPDATE`
    if (!active || !ACTIVE_STATUSES.some((state) => state === active.status)) return null
    await tx.driver.update({ where: { id: r.driver!.id }, data: { lat, lng } })
    return tx.rideTrackPoint.create({ data: { rideId: r.ride.id, lat, lng } })
  })
  return point ? json({ point }, 201) : error("Ride is not active", 409)
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const r = await loadRide(req, (await params).id)
  if (r.res) return r.res
  // shortcut: last 500 points only — add ?since= paging if rides get long.
  const points = await prisma.rideTrackPoint.findMany({
    where: { rideId: r.ride.id },
    orderBy: [{ recordedAt: "desc" }, { id: "desc" }],
    take: 500,
    select: { lat: true, lng: true, recordedAt: true },
  })
  return json({ points: points.reverse() })
}
