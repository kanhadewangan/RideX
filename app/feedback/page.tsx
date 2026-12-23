"use client"

import { useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { ArrowRight, Check, Star } from "lucide-react"

import { SiteHeader } from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"
import { useAccount } from "@/components/wallet/account"
import { WalletButton } from "@/components/wallet/wallet-button"
import { PageIntro, RouteLines } from "@/components/page-intro"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { lamportsToSol } from "@/lib/fare"
import type { Status } from "@/lib/ride-status"

type Ride = {
  id: string
  status: Status
  pickupAddress: string
  dropoffAddress: string
  fareLamports: string
  rating: number | null
  createdAt: string
  driver: { name: string; vehicle: string; plate: string } | null
}

const btn =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 font-medium transition hover:-translate-y-px active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50"
const LABELS = ["", "Poor", "Fair", "Good", "Great", "Excellent"]

export default function FeedbackPage() {
  const account = useAccount()
  // undefined = loading, null = nothing to rate
  const [ride, setRide] = useState<Ride | null | undefined>(undefined)
  const [err, setErr] = useState<string | null>(null)
  const [rating, setRating] = useState(0)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (account === undefined) return
    const controller = new AbortController()
    setErr(null)
    setRide(undefined)

    const id = new URLSearchParams(window.location.search).get("id")
    fetch(id ? "/api/rides/" + encodeURIComponent(id) : "/api/rides", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok) throw new Error(res.status === 401 ? "Sign in to rate a ride." : data.error)
        const rides: Ride[] = id ? (data.ride?.isRider ? [data.ride] : []) : data.rides
        setRide(rides.find((r) => (id ? r.id === id : r.status === "COMPLETED" && r.rating === null)) ?? null)
      })
      .catch((e) => { if (!controller.signal.aborted) setErr(e.message) })
    return () => controller.abort()
  }, [account])

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!ride || !rating) return
    setBusy(true)
    setErr(null)
    const feedback = String(new FormData(e.currentTarget).get("feedback") ?? "")
    const res = await fetch(`/api/rides/${ride.id}/rate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ rating, feedback }),
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (res.ok) setDone(true)
    else setErr(data.error ?? "Could not save your rating")
  }

  const rateable = ride && ride.status === "COMPLETED" && ride.rating === null

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader right={<WalletButton />} />
      <main className="relative isolate flex-1 py-12 md:py-20">
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.12),transparent_65%)]" />
        <div className="container grid gap-10 lg:grid-cols-[1fr_560px] lg:gap-16">
          <PageIntro eyebrow="Ride rating" title={done ? "Thanks for the rating" : "Rate your last ride"}>
            {done
              ? "Your driver sees the stars. Notes go to the RideX team."
              : "Stars for the driver, and a note if something stood out. One rating per ride."}
          </PageIntro>

          <div className="rounded-3xl border border-border bg-card p-6 md:p-8">
            {err && !ride && <p className="text-muted-foreground">{err}</p>}
            {!err && ride === undefined && <p className="text-muted-foreground">Loading your rides…</p>}
            {ride === null && (
              <div className="space-y-6">
                <p className="text-muted-foreground">No finished ride is waiting for a rating.</p>
                <Link href="/rides" className={`${btn} border border-border hover:bg-secondary`}>
                  See my rides
                </Link>
              </div>
            )}

            {ride && (
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-secondary font-display font-semibold">
                    {(ride.driver?.name ?? "?").slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium">{ride.driver?.name ?? "No driver assigned"}</p>
                    {ride.driver && (
                      <p className="text-sm text-muted-foreground">
                        {ride.driver.vehicle} · {ride.driver.plate}
                      </p>
                    )}
                  </div>
                  <span className="ml-auto shrink-0 font-medium">{lamportsToSol(ride.fareLamports)} SOL</span>
                </div>
                <RouteLines from={ride.pickupAddress} to={ride.dropoffAddress} />
                <div className="h-px bg-border" />

                {done || ride.rating !== null ? (
                  <p className="flex items-center gap-2 text-primary">
                    <Check className="h-5 w-5" /> Rated {done ? rating : ride.rating} of 5
                  </p>
                ) : !rateable ? (
                  <p className="text-muted-foreground">You can rate this ride once it is finished.</p>
                ) : (
                  <form onSubmit={submit} className="space-y-6">
                    <fieldset>
                      <legend className="text-sm font-medium">Your rating</legend>
                      <div className="mt-3 flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            aria-label={`${n} star${n > 1 ? "s" : ""}`}
                            aria-pressed={rating === n}
                            onClick={() => setRating(n)}
                            className="grid h-11 w-11 place-items-center rounded-full transition hover:-translate-y-px hover:bg-secondary active:scale-90"
                          >
                            <Star className={`h-7 w-7 ${n <= rating ? "fill-signal text-signal" : "text-muted-foreground"}`} />
                          </button>
                        ))}
                        <span className="ml-3 text-sm text-muted-foreground" aria-live="polite">
                          {LABELS[rating]}
                        </span>
                      </div>
                    </fieldset>
                    <div className="space-y-2">
                      <Label htmlFor="feedback">Note for the RideX team (optional)</Label>
                      <Textarea id="feedback" name="feedback" maxLength={1000} rows={3} className="rounded-2xl" />
                    </div>
                    {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
                    <button type="submit" disabled={!rating || busy} className={`${btn} w-full bg-primary text-primary-foreground hover:bg-primary/90`}>
                      {busy ? "Saving…" : "Send rating"} <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
