import type { NextRequest } from "next/server"
import { json } from "@/lib/api"
import { loadRide, paymentRecipient } from "@/lib/rides"

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const r = await loadRide(req, (await params).id)
  if (r.res) return r.res
  const { ride, isRider } = r
  const recipient = isRider && ride.status === "COMPLETED" && !ride.paidAt ? await paymentRecipient(ride.driverId) : null
  return json({ ride: { ...ride, feedback: isRider ? ride.feedback : undefined, isRider, recipient } })
}
