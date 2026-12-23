// Pure, dependency-free: imported by API routes and client pages alike.
export const RIDE_TYPES = ["ECONOMY", "COMFORT", "PREMIUM"] as const
export type RideTypeName = (typeof RIDE_TYPES)[number]
export type LatLng = { lat: number; lng: number }

export const LAMPORTS_PER_SOL = 1_000_000_000

// Devnet pricing in lamports.
const RATES: Record<RideTypeName, { base: number; perKm: number }> = {
  ECONOMY: { base: 5_000_000, perKm: 1_000_000 },
  COMFORT: { base: 8_000_000, perKm: 1_500_000 },
  PREMIUM: { base: 15_000_000, perKm: 2_500_000 },
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function quoteFare(rideType: RideTypeName, pickup: LatLng, dropoff: LatLng) {
  const distanceKm = Math.round(haversineKm(pickup, dropoff) * 1000) / 1000
  const { base, perKm } = RATES[rideType]
  return { distanceKm, fareLamports: BigInt(base + Math.round(distanceKm * perKm)) }
}

export const lamportsToSol = (lamports: bigint | string | number) => Number(lamports) / LAMPORTS_PER_SOL
