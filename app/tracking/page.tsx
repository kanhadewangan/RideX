"use client"

import { useState, useEffect } from "react"
import { Car, X, Star } from "lucide-react"
import { LAMPORTS_PER_SOL } from "@/lib/fare"
import { PayFare } from "@/components/wallet/pay-fare"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { useAccount } from "@/components/wallet/account"
import { WalletButton } from "@/components/wallet/wallet-button"
import { SiteHeader } from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"
import { haversineKm, type LatLng } from "@/lib/fare"

type RideStatus = "REQUESTED" | "ACCEPTED" | "ARRIVING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED"
type Ride = {
  id: string
  status: RideStatus
  pickupAddress: string
  dropoffAddress: string
  pickupLat: number
  pickupLng: number
  dropoffLat: number
  dropoffLng: number
  distanceKm: number
  fareLamports: string
  paidAt: string | null
  recipient: string | null
  isRider: boolean
  driver: { name: string; vehicle: string; plate: string; rating: number } | null
}

const HEADLINE: Record<RideStatus, string> = {
  REQUESTED: "Looking for a driver",
  ACCEPTED: "Your driver is on the way",
  ARRIVING: "Your driver is arriving",
  IN_PROGRESS: "You're on your way to the destination",
  COMPLETED: "You've arrived at your destination",
  CANCELLED: "This ride was cancelled",
}
const ACTIVE: RideStatus[] = ["REQUESTED", "ACCEPTED", "ARRIVING", "IN_PROGRESS"]
const AVG_KMH = 30
const POLL_MS = 4000

// fareLamports arrives as a string (serialized BigInt)
const formatSol = (lamports: string) =>
  `${(Number(BigInt(lamports)) / LAMPORTS_PER_SOL).toLocaleString("en-US", { maximumFractionDigits: 9 })} SOL`

// Pickup, drop-off and the driver's reported track, fitted into one frame (no map tiles).
function RouteMap({ ride, points }: { ride: Ride; points: LatLng[] }) {
  const pickup = { lat: ride.pickupLat, lng: ride.pickupLng }
  const dropoff = { lat: ride.dropoffLat, lng: ride.dropoffLng }
  const all = [pickup, dropoff, ...points]
  const k = Math.cos((pickup.lat * Math.PI) / 180)
  const xs = all.map((p) => p.lng * k)
  const ys = all.map((p) => -p.lat)
  const [minX, minY] = [Math.min(...xs), Math.min(...ys)]
  const span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY) || 1e-6
  const W = 100, H = 62, pad = 10
  const s = Math.min(W - 2 * pad, H - 2 * pad) / span
  const ox = (W - (Math.max(...xs) - minX) * s) / 2, oy = (H - (Math.max(...ys) - minY) * s) / 2
  const xy = (p: LatLng) => [ox + (p.lng * k - minX) * s, oy + (-p.lat - minY) * s] as const
  const [px, py] = xy(pickup), [dx, dy] = xy(dropoff)
  const car = points.at(-1) && xy(points.at(-1)!)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" role="img" aria-label="Route from pickup to destination">
      <line x1={px} y1={py} x2={dx} y2={dy} stroke="hsl(var(--muted-foreground))" strokeWidth={0.4} strokeDasharray="1.2 1.2" />
      {points.length > 1 && (
        <polyline points={points.map((p) => xy(p).join(",")).join(" ")} fill="none" stroke="hsl(var(--primary))" strokeWidth={0.8} strokeLinecap="round" strokeLinejoin="round" />
      )}
      <circle cx={px} cy={py} r={1.6} fill="hsl(var(--primary))" />
      <circle cx={dx} cy={dy} r={1.6} fill="hsl(var(--signal))" />
      {car && (
        <g>
          <circle cx={car[0]} cy={car[1]} r={3} fill="hsl(var(--primary) / 0.2)" className="motion-safe:animate-pulse" />
          <circle cx={car[0]} cy={car[1]} r={1.3} fill="hsl(var(--foreground))" />
        </g>
      )}
    </svg>
  )
}

async function getJson(url: string) {
  const res = await fetch(url, { cache: "no-store" })
  const data = await res.json()
  if (!res.ok) throw new Error(res.status === 401 ? "Sign in to see your ride" : data.error ?? "Request failed")
  return data
}

// Progress bar + remaining minutes from status and the driver's last reported position.
function eta(ride: Ride, last: LatLng | undefined) {
  const pickup = { lat: ride.pickupLat, lng: ride.pickupLng }
  const dropoff = { lat: ride.dropoffLat, lng: ride.dropoffLng }
  switch (ride.status) {
    case "IN_PROGRESS": {
      const left = last ? haversineKm(last, dropoff) : ride.distanceKm
      const done = ride.distanceKm > 0 ? 1 - Math.min(1, left / ride.distanceKm) : 0
      return { progress: 30 + 70 * done, minutes: (left / AVG_KMH) * 60 }
    }
    case "ACCEPTED":
    case "ARRIVING":
      return { progress: ride.status === "ACCEPTED" ? 15 : 25, minutes: last ? (haversineKm(last, pickup) / AVG_KMH) * 60 : null }
    case "COMPLETED":
      return { progress: 100, minutes: 0 }
    default:
      return { progress: 5, minutes: null }
  }
}

export default function TrackingPage() {
  const account = useAccount()
  const [ride, setRide] = useState<Ride | null>(null)
  const [points, setPoints] = useState<LatLng[]>([])
  const [errorMsg, setErrorMsg] = useState("")
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false)

  useEffect(() => {
    if (account === undefined) return
    if (!account) { setRide(null); setErrorMsg("Sign in to see your ride."); return }
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      try {
        // No ?id= → track the rider's most recent ride.
        const id = new URLSearchParams(window.location.search).get("id") ?? (await getJson("/api/rides")).rides[0]?.id
        if (!id) throw new Error("You have no rides yet")
        const [{ ride }, { points }] = await Promise.all([getJson(`/api/rides/${id}`), getJson(`/api/rides/${id}/track`)])
        if (stopped) return
        setRide(ride)
        setPoints(points)
        setErrorMsg("")
        if (!ACTIVE.includes(ride.status)) return
      } catch (e) {
        if (!stopped) setErrorMsg(e instanceof Error ? e.message : String(e))
      }
      if (!stopped) timer = setTimeout(poll, POLL_MS)
    }
    poll()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [account])

  const handleCancelRide = async () => {
    if (!ride) return
    const res = await fetch(`/api/rides/${ride.id}/status`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "CANCELLED" }),
    })
    setCancelDialogOpen(false)
    if (res.ok) window.location.href = "/"
    else setErrorMsg((await res.json()).error ?? "Could not cancel ride")
  }

  const handleCompleteRide = () => {
    window.location.href = "/feedback?id=" + ride?.id
  }

  const rideStatus = ride?.status
  const { progress, minutes } = ride ? eta(ride, points.at(-1)) : { progress: 0, minutes: null }
  const canCancel = rideStatus === "REQUESTED" || rideStatus === "ACCEPTED" || rideStatus === "ARRIVING"
  const initials = ride?.driver?.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader right={<WalletButton />} />
      <main className="flex-1 py-12 md:py-16">
        <div className="container space-y-8">
          <div className="space-y-3">
            <p className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              <span className={`h-1.5 w-1.5 rounded-full bg-primary ${rideStatus && ACTIVE.includes(rideStatus) ? "motion-safe:animate-pulse" : ""}`} />
              {rideStatus && ACTIVE.includes(rideStatus) ? "Live · updates every 4 s" : "Ride status"}
            </p>
            <h1 className="text-balance text-4xl font-semibold leading-[1.05] md:text-5xl">
              {rideStatus ? HEADLINE[rideStatus] : "Track your ride"}
            </h1>
            {ride && !ride.paidAt && rideStatus === "REQUESTED" && (
              <p className="text-muted-foreground">Your request is open. Payment is due after drop-off.</p>
            )}
            {errorMsg && (
              <p role="alert" className="max-w-xl rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {errorMsg}
              </p>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
            <div className="relative isolate aspect-[100/62] w-full overflow-hidden rounded-3xl border border-border bg-card">
              <div
                aria-hidden
                className="absolute inset-0 -z-10 bg-[linear-gradient(hsl(var(--border))_1px,transparent_1px),linear-gradient(90deg,hsl(var(--border))_1px,transparent_1px)] bg-[size:32px_32px] opacity-50"
              />
              <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_50%_50%,hsl(var(--primary)/0.10),transparent_60%)]" />
              {ride ? (
                <RouteMap ride={ride} points={points} />
              ) : (
                <div className="grid h-full place-items-center text-sm text-muted-foreground">{errorMsg ? "No ride to show" : "Loading your ride..."}</div>
              )}
            </div>

            <section className="flex flex-col gap-6 rounded-3xl border border-border bg-card p-6">
              <div className="space-y-3">
                <Progress value={progress} className="h-1.5" />
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="h-2 w-2 rounded-full bg-primary" /> Pickup
                    </p>
                    <p className="mt-1 truncate">{ride?.pickupAddress ?? "—"}</p>
                  </div>
                  <div className="min-w-0 text-right">
                    <p className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
                      Destination <span className="h-2 w-2 rounded-full bg-signal" />
                    </p>
                    <p className="mt-1 truncate">{ride?.dropoffAddress ?? "—"}</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 rounded-2xl bg-secondary p-4">
                <Avatar className="h-12 w-12 border border-border">
                  <AvatarFallback className="bg-background font-medium">{initials ?? <Car className="h-5 w-5" />}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-medium">{ride?.driver?.name ?? "Waiting for a driver"}</p>
                  {ride?.driver && (
                    <p className="flex items-center gap-1 truncate text-sm text-muted-foreground">
                      <Star className="h-3.5 w-3.5 fill-signal text-signal" />
                      <span className="text-foreground">{ride.driver.rating.toFixed(1)}</span>
                      <span className="truncate">
                        · {ride.driver.vehicle} · {ride.driver.plate}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-xs text-muted-foreground">Arrives in</dt>
                  <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">
                    {rideStatus === "COMPLETED" ? "Arrived" : minutes == null ? "—" : `${Math.max(1, Math.round(minutes))} min`}
                  </dd>
                </div>
                <div className="text-right">
                  <dt className="text-xs text-muted-foreground">Fare{ride?.paidAt ? " · paid" : ""}</dt>
                  <dd className="mt-1 font-display text-2xl font-semibold tabular-nums text-primary">
                    {ride ? formatSol(ride.fareLamports) : "—"}
                  </dd>
                </div>
              </dl>

              <div className="mt-auto">
                {!ride || ride.status !== "COMPLETED" ? (
                  <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
                    <DialogTrigger asChild>
                      <Button variant="outline" className="btn-pill h-11 w-full text-destructive hover:text-destructive" disabled={!canCancel}>
                        <X /> Cancel ride
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Cancel this ride?</DialogTitle>
                        <DialogDescription>You can&apos;t undo this.</DialogDescription>
                      </DialogHeader>
                      <DialogFooter className="gap-2">
                        <Button variant="outline" className="btn-pill" onClick={() => setCancelDialogOpen(false)}>
                          Keep ride
                        </Button>
                        <Button variant="destructive" className="btn-pill" onClick={handleCancelRide}>
                          Cancel ride
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                ) : !ride.isRider ? (
                  <p>{ride.paidAt ? "Payment confirmed" : "Waiting for the rider to pay"}</p>
                ) : !ride.paidAt ? (
                  <PayFare key={ride.id} ride={ride} onPaid={(paidAt) => setRide({ ...ride, paidAt })} />
                ) : (
                  <Button onClick={handleCompleteRide} className="btn-pill h-11 w-full">
                    Rate your ride
                  </Button>
                )}
              </div>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
