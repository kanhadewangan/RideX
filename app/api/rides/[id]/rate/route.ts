import type { NextRequest } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/db"
import { error, json, parseBody } from "@/lib/api"
import { loadRide } from "@/lib/rides"

const schema = z.object({
  rating: z.number().int().min(1).max(5),
  feedback: z.string().trim().max(1000).optional(),
})

// The rider rates a completed ride once.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const body = await parseBody(req, schema)
  if (body.res) return body.res
  const r = await loadRide(req, (await params).id)
  if (r.res) return r.res
  if (!r.isRider) return error("Forbidden", 403)
  if (r.ride.status !== "COMPLETED") return error("Only completed rides can be rated", 409)

  const driverId = r.ride.driverId
  if (!driverId) return error("No driver assigned", 409)
  const saved = await prisma.$transaction(async (tx) => {
    // Ratings from separate rides can arrive together. Recompute under the same driver lock.
    await tx.$queryRaw`SELECT id FROM "Driver" WHERE id = ${driverId} FOR UPDATE`
    const { count } = await tx.ride.updateMany({
      where: { id: r.ride.id, rating: null, status: "COMPLETED" },
      data: { rating: body.data.rating, feedback: body.data.feedback || null },
    })
    if (!count) return false
    const { _avg } = await tx.ride.aggregate({ where: { driverId }, _avg: { rating: true } })
    await tx.driver.update({ where: { id: driverId }, data: { rating: _avg.rating! } })
    return true
  })
  return saved ? json({ ok: true }) : error("This ride is already rated", 409)
}
