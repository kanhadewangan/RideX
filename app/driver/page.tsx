"use client"

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import { ArrowRight } from "lucide-react"

import { SiteHeader } from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"
import { useAccount } from "@/components/wallet/account"
import { WalletButton } from "@/components/wallet/wallet-button"
import { PageIntro, RouteLines } from "@/components/page-intro"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { lamportsToSol } from "@/lib/fare"
import { nextDriverStatus, type Status } from "@/lib/ride-status"

type Driver = { name: string; vehicle: string; plate: string; isAvailable: boolean }
type Ride = {
  id: string
  status: Status
  pickupAddress: string
  dropoffAddress: string
  distanceKm: number
  fareLamports: string
}

const POLL_MS = 5000
const TRACK_MS = 5000
const STEP_LABEL: Partial<Record<Status, string>> = {
  ARRIVING: "I'm arriving",
  IN_PROGRESS: "Start trip",
  COMPLETED: "Complete trip",
}

async function api(url: string, method = "GET", body?: unknown) {
  const res = await fetch(url, {
    method,
    cache: "no-store",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, data }
}

const Route = ({ ride }: { ride: Ride }) => (
  <div className="min-w-0 space-y-1">
    <RouteLines from={ride.pickupAddress} to={ride.dropoffAddress} />
    <p className="pl-5 text-sm text-muted-foreground">
      {ride.distanceKm.toFixed(1)} km · {lamportsToSol(ride.fareLamports)} SOL
    </p>
  </div>
)

export default function DriverPage() {
  const account = useAccount()
  // undefined = loading, null = not registered
  const [driver, setDriver] = useState<Driver | null | undefined>(undefined)
  const [active, setActive] = useState<Ride | null>(null)
  const [open, setOpen] = useState<Ride[]>([])
  const [msg, setMsg] = useState<string | null>(null)
  const [lastTrip, setLastTrip] = useState<{ paidAt: string | null; fareLamports: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async () => {
    if (account === undefined) return
    if (!account?.walletAddress) {
      setDriver(undefined)
      setActive(null)
      setOpen([])
      setMsg("Connect and verify your Solana wallet to drive.")
      return
    }
    const me = await api("/api/drivers/me")
    if (me.status === 401) return setMsg("Connect your wallet to drive")
    if (me.status === 404) { setMsg(null); setDriver(null); return }
    if (!me.ok) return setMsg(me.data.error ?? "Failed to load")
    setMsg(null)
    setDriver(me.data.driver)
    setActive(me.data.activeRide)
    setLastTrip(me.data.lastTrip)
    const o = await api("/api/rides/open")
    if (o.ok) setOpen(o.data.rides)
  }, [account])

  useEffect(() => {
    refresh()
    const t = setInterval(refresh, POLL_MS)
    return () => clearInterval(t)
  }, [refresh])

  // Stream position while a ride is active, at most once per TRACK_MS.
  const activeId = active?.id
  const lastSent = useRef(0)
  useEffect(() => {
    if (!activeId || !navigator.geolocation) return
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (Date.now() - lastSent.current < TRACK_MS) return
        lastSent.current = Date.now()
        api(`/api/rides/${activeId}/track`, "POST", { lat: coords.latitude, lng: coords.longitude })
      },
      (e) => setMsg(`Location unavailable: ${e.message}`),
      { enableHighAccuracy: true },
    )
    return () => navigator.geolocation.clearWatch(watch)
  }, [activeId])

  async function act(fn: () => Promise<{ ok: boolean; data: { error?: string } }>) {
    setBusy(true)
    try {
      const r = await fn()
      if (!r.ok) return setMsg(r.data.error ?? "Request failed")
      await refresh()
    } catch {
      setMsg("Connection lost. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  async function register(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    await act(() => api("/api/drivers", "POST", { name: f.get("name"), vehicle: f.get("vehicle"), plate: f.get("plate") }))
  }

  const setStatus = (id: string, status: Status) => act(() => api(`/api/rides/${id}/status`, "PATCH", { status }))
  const next = active && nextDriverStatus(active.status)

  const card = "rounded-3xl border border-border bg-card p-6 md:p-8"
  const btn =
    "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 font-medium text-primary-foreground transition hover:-translate-y-px hover:bg-primary/90 active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50"

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader right={<WalletButton />} />
      <main className="relative isolate flex-1 py-12 md:py-20">
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.12),transparent_65%)]" />
        <div className="container grid gap-10 lg:grid-cols-[1fr_560px] lg:gap-16">
          <div className="space-y-8">
            <PageIntro eyebrow="Paid in SOL" title="Drive with RideX">
              Go online and accept a request. Riders approve their SOL payment at drop-off.
            </PageIntro>
            {driver && lastTrip && (
              <p className="text-sm text-muted-foreground" role="status">
                Last ride · {lamportsToSol(lastTrip.fareLamports)} SOL · {lastTrip.paidAt ? "Payment confirmed" : "Payment pending"}
              </p>
            )}
            {driver && (
              <div className="flex flex-wrap items-center gap-4 rounded-3xl border border-border bg-card p-5">
                <Switch
                  id="available"
                  checked={driver.isAvailable}
                  disabled={busy || !!active}
                  onCheckedChange={(isAvailable) => act(() => api("/api/drivers/me/availability", "PATCH", { isAvailable }))}
                />
                <Label htmlFor="available" className="flex items-center gap-2 text-base">
                  <span className={`h-2 w-2 rounded-full ${driver.isAvailable ? "bg-primary motion-safe:animate-pulse" : "bg-muted-foreground"}`} />
                  {driver.isAvailable ? "Online" : "Offline"}
                </Label>
                <span className="text-sm text-muted-foreground sm:ml-auto">
                  {driver.name} · {driver.vehicle} · {driver.plate}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-4">
            {msg && (
              <div className={card} role="status">
                <p className="text-muted-foreground">{msg}</p>
              </div>
            )}
            {!msg && driver === undefined && (
              <div className={card}>
                <p className="text-muted-foreground">Loading your driver profile…</p>
              </div>
            )}

            {driver === null && (
              <form onSubmit={register} className={`${card} space-y-5`}>
                <h2 className="text-2xl font-semibold">Register your car</h2>
                {[
                  ["name", "Name"],
                  ["vehicle", "Vehicle"],
                  ["plate", "Plate"],
                ].map(([id, label]) => (
                  <div key={id} className="space-y-2">
                    <Label htmlFor={id}>{label}</Label>
                    <Input id={id} name={id} required maxLength={id === "plate" ? 20 : 100} className="h-12 rounded-2xl" />
                  </div>
                ))}
                <button type="submit" disabled={busy} className={`${btn} w-full`}>
                  Register car <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}

            {driver && active && (
              <div className={`${card} space-y-6 border-primary/50`}>
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-2xl font-semibold">Current ride</h2>
                  <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                    {active.status.replace("_", " ").toLowerCase()}
                  </span>
                </div>
                <Route ride={active} />
                {next && (
                  <button disabled={busy} className={`${btn} w-full`} onClick={() => setStatus(active.id, next)}>
                    {STEP_LABEL[next]} <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}

            {driver && !active && (
              <section className={`${card} space-y-4`}>
                <h2 className="text-2xl font-semibold">Open requests</h2>
                {!driver.isAvailable && <p className="text-muted-foreground">Go online to see ride requests.</p>}
                {driver.isAvailable && open.length === 0 && <p className="text-muted-foreground">No requests right now. This list refreshes every 5 seconds.</p>}
                <ul className="space-y-3">
                  {open.map((r) => (
                    <li key={r.id} className="flex flex-col gap-4 rounded-2xl border border-border bg-background/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <Route ride={r} />
                      <button disabled={busy} className={`${btn} h-11 shrink-0`} onClick={() => setStatus(r.id, "ACCEPTED")}>
                        Accept ride
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
