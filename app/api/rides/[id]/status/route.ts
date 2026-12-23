import type { NextRequest } from "next/server"
import { z } from "zod"
import { RideStatus } from "@prisma/client"
import { prisma } from "@/lib/db"
import { error, json, parseBody, uniqueConflict } from "@/lib/api"
import { TRANSITIONS, loadRide } from "@/lib/rides"
import { driverAvailableAfter } from "@/lib/ride-status"

const CONFLICT = Symbol("conflict")

const schema = z.object({ status: z.nativeEnum(RideStatus) })

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const body = await parseBody(req, schema)
  if (body.res) return body.res
  const next = body.data.status
  // Any driver may see an unassigned ride in order to accept it.
  const r = await loadRide(req, (await params).id, { allowAnyDriver: next === "ACCEPTED" })
  if (r.res) return r.res
  const { ride, isRider, isDriver, driver } = r

  if (!TRANSITIONS[ride.status].includes(next)) return error(`Cannot go from ${ride.status} to ${next}`, 409)
  // Riders may only cancel; every other step is the driver's.
  if (next === "CANCELLED" ? !isRider && !isDriver : !isDriver) return error("Forbidden", 403)

  // Conditional updates guard against concurrent transitions: ride.driverId is null while REQUESTED,
  // so only one driver can claim it, and a driver can only claim while available (one ride at a time).
  const available = driverAvailableAfter(next)
  const driverId = next === "ACCEPTED" ? driver!.id : ride.driverId
  const ok = await prisma
    .$transaction(async (tx) => {
      const { count } = await tx.ride.updateMany({
        where: { id: ride.id, status: ride.status, driverId: ride.driverId },
        data: { status: next, ...(next === "ACCEPTED" && { driverId }) },
      })
      if (count === 0) throw CONFLICT
      if (driverId && available !== undefined) {
        const d = await tx.driver.updateMany({
          where: { id: driverId, ...(next === "ACCEPTED" && { isAvailable: true }) },
          data: { isAvailable: available },
        })
        if (d.count === 0) throw CONFLICT
      }
      return true
    })
    .catch((e) => {
      if (e === CONFLICT || uniqueConflict(e)) return false
      throw e
    })
  if (!ok) return error(next === "ACCEPTED" ? "Ride taken, or you are offline / on another ride" : "Ride changed, retry", 409)
  return json({ ride: await prisma.ride.findUnique({ where: { id: ride.id } }) })
}
