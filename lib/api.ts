import { Prisma } from "@prisma/client"
import { NextResponse } from "next/server"
import { z } from "zod"
import { RIDE_TYPES } from "@/lib/fare"

// NextResponse.json can't serialize BigInt (fareLamports) — send it as a string.
export const json = (data: unknown, status = 200) =>
  new NextResponse(JSON.stringify(data, (_, v) => (typeof v === "bigint" ? v.toString() : v)), {
    status,
    headers: { "content-type": "application/json", "cache-control": "private, no-store" },
  })

export const uniqueConflict = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002"

export const error = (message: string, status: number) => json({ error: message }, status)

export async function parseBody<T extends z.ZodTypeAny>(req: Request, schema: T) {
  if (req.headers.get("sec-fetch-site") === "cross-site") return { res: error("Cross-site request blocked", 403) } as const
  if (req.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return { res: error("Expected application/json", 415) } as const
  }
  const body = await req.json().catch(() => undefined)
  const result = schema.safeParse(body)
  return result.success
    ? ({ data: result.data as z.infer<T> } as const)
    : ({ res: json({ error: "Invalid input", issues: result.error.flatten() }, 400) } as const)
}

const point = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
export const quoteInput = z.object({ rideType: z.enum(RIDE_TYPES), pickup: point, dropoff: point })
export const rideInput = quoteInput.extend({
  pickupAddress: z.string().trim().min(1).max(300),
  dropoffAddress: z.string().trim().min(1).max(300),
})
export const trackInput = point

export const driverInput = z.object({
  name: z.string().trim().min(1).max(100),
  vehicle: z.string().trim().min(1).max(100),
  plate: z.string().trim().min(1).max(20),
})
export const availabilityInput = z.object({
  isAvailable: z.boolean(),
  lat: point.shape.lat.optional(),
  lng: point.shape.lng.optional(),
})
