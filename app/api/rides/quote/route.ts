import { quoteFare } from "@/lib/fare"
import { error, json, parseBody, quoteInput } from "@/lib/api"

export async function POST(req: Request) {
  const body = await parseBody(req, quoteInput)
  if (body.res) return body.res
  const { rideType, pickup, dropoff } = body.data
  const fare = quoteFare(rideType, pickup, dropoff)
  if (!fare.distanceKm) return error("Pickup and destination must be different", 400)
  return json({ rideType, ...fare })
}
