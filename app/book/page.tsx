"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { MapPin, Wallet, ChevronRight, ArrowLeft, Check } from "lucide-react"
import Link from "next/link"
import { useAccount } from "@/components/wallet/account"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { WalletButton } from "@/components/wallet/wallet-button"
import { SiteHeader } from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"
import { LAMPORTS_PER_SOL, RIDE_TYPES, type LatLng, type RideTypeName } from "@/lib/fare"

type Quote = { distanceKm: number; fareLamports: string }

const RIDE_OPTIONS: Record<RideTypeName, { label: string; blurb: string }> = {
  ECONOMY: { label: "Economy", blurb: "Affordable, everyday rides" },
  COMFORT: { label: "Comfort", blurb: "Newer cars with extra legroom" },
  PREMIUM: { label: "Premium", blurb: "Luxury vehicles with top-rated drivers" },
}

// fareLamports arrives as a string (serialized BigInt)
const formatSol = (lamports: string) =>
  `${(Number(BigInt(lamports)) / LAMPORTS_PER_SOL).toLocaleString("en-US", { maximumFractionDigits: 9 })} SOL`
const STEPS = ["Route", "Car", "Confirm"]
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// shortcut: free OpenStreetMap Nominatim geocoder from the browser (rate-limited, no SLA) — swap for a keyed geocoding API in production.
async function geocode(address: string): Promise<LatLng> {
  const pair = address.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/)
  if (pair) return { lat: Number(pair[1]), lng: Number(pair[2]) }
  const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(address)}`)
  const [hit] = res.ok ? await res.json() : []
  if (!hit) throw new Error(`Could not find "${address}"`)
  return { lat: Number(hit.lat), lng: Number(hit.lon) }
}

async function api<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`)
  return data
}

export default function BookPage() {
  const [step, setStep] = useState(1)
  const [rideDetails, setRideDetails] = useState({
    pickup: "",
    destination: "",
    rideType: "ECONOMY" as RideTypeName,
  })
  const [coords, setCoords] = useState<{ pickup: LatLng; dropoff: LatLng } | null>(null)
  const [quotes, setQuotes] = useState<Partial<Record<RideTypeName, Quote>>>({})
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState("")
  const [errorMsg, setErrorMsg] = useState("")
  const account = useAccount()

  useEffect(() => {
    // Restore the selected route after the email sign-in round trip.
    const draft = sessionStorage.getItem("ridex:booking")
    if (draft) {
      sessionStorage.removeItem("ridex:booking")
      const saved = JSON.parse(draft)
      if (saved.expires > Date.now()) {
        setRideDetails(saved.rideDetails)
        setCoords(saved.coords)
        setQuotes(saved.quotes)
        setStep(3)
      }
    }
  }, [])

  const saveDraft = () => {
    sessionStorage.setItem("ridex:booking", JSON.stringify({ rideDetails, coords, quotes, expires: Date.now() + 600000 }))
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setRideDetails((prev) => ({ ...prev, [name]: value }))
  }

  const handleRideTypeChange = (value: string) => {
    setRideDetails((prev) => ({ ...prev, rideType: value as RideTypeName }))
  }

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setErrorMsg("")
    try {
      await fn()
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
      setStatus("")
    }
  }

  const handleNextStep = () => {
    if (step !== 1) return setStep((prev) => prev + 1)
    run(async () => {
      setStatus("Finding locations...")
      const pickup = await geocode(rideDetails.pickup)
      await sleep(1050)
      const dropoff = await geocode(rideDetails.destination)
      const entries = await Promise.all(
        RIDE_TYPES.map(async (rideType) => [rideType, await api<Quote>("/api/rides/quote", { rideType, pickup, dropoff })] as const),
      )
      setCoords({ pickup, dropoff })
      setQuotes(Object.fromEntries(entries))
      setStep(2)
    })
  }

  const handlePrevStep = () => {
    setStep((prev) => prev - 1)
  }

  const handleBookRide = () =>
    run(async () => {
      if (!account || !coords) throw new Error("Sign in and choose your locations first.")
      setStatus("Requesting ride…")
      const res = await fetch("/api/rides", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          rideType: rideDetails.rideType, ...coords,
          pickupAddress: rideDetails.pickup, dropoffAddress: rideDetails.destination,
        }),
      })
      const data = await res.json()
      if (res.status === 409 && data.rideId) {
        window.location.assign("/tracking?id=" + data.rideId)
        return
      }
      if (!res.ok) throw new Error(data.error ?? "Could not request ride")
      window.location.assign("/tracking?id=" + data.ride.id)
    })

  const selectedQuote = quotes[rideDetails.rideType]

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader right={<WalletButton />} />
      <main className="relative isolate flex-1 py-12 md:py-20">
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.12),transparent_65%)]" />
        <div className="container grid gap-10 lg:grid-cols-[1fr_minmax(0,560px)] lg:gap-16">
          <div className="space-y-8 lg:sticky lg:top-28 lg:self-start">
            <div className="space-y-4">
              <p className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Fare quoted in SOL
              </p>
              <h1 className="text-balance text-4xl font-semibold leading-[1.05] md:text-5xl">Book a ride</h1>
              <p className="max-w-md text-muted-foreground">
                Enter where you are and where you&apos;re going. Choose a car now and pay in SOL at drop-off.
              </p>
            </div>
            <ol className="flex gap-2 lg:flex-col lg:gap-3" aria-label="Booking steps">
              {STEPS.map((label, i) => {
                const n = i + 1
                return (
                  <li key={label} aria-current={step === n ? "step" : undefined} className="flex flex-1 items-center gap-3 lg:flex-none">
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border text-xs font-medium transition-colors ${
                        step > n
                          ? "border-primary bg-primary text-primary-foreground"
                          : step === n
                            ? "border-primary text-primary"
                            : "border-border text-muted-foreground"
                      }`}
                    >
                      {step > n ? <Check className="h-4 w-4" /> : n}
                    </span>
                    <span className={`text-sm ${step >= n ? "text-foreground" : "text-muted-foreground"}`}>{label}</span>
                  </li>
                )
              })}
            </ol>
          </div>

          <div className="space-y-4">
            {errorMsg && (
              <p role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {errorMsg}
              </p>
            )}

            <section className="rounded-3xl border border-border bg-card p-6 md:p-8">
              {step === 1 && (
                <div className="space-y-6">
                  <h2 className="text-2xl font-semibold">Where to?</h2>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="pickup">Pickup</Label>
                      <div className="relative">
                        <span aria-hidden className="absolute left-4 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-primary" />
                        <Input
                          id="pickup"
                          name="pickup"
                          placeholder="Address or latitude, longitude"
                          className="h-12 rounded-xl pl-10"
                          value={rideDetails.pickup}
                          disabled={busy}
                          onChange={handleInputChange}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="destination">Destination</Label>
                      <div className="relative">
                        <MapPin aria-hidden className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-signal" />
                        <Input
                          id="destination"
                          name="destination"
                          placeholder="Address or latitude, longitude"
                          className="h-12 rounded-xl pl-10"
                          value={rideDetails.destination}
                          disabled={busy}
                          onChange={handleInputChange}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button
                      className="btn-pill h-11 px-6"
                      onClick={handleNextStep}
                      disabled={busy || !rideDetails.pickup || !rideDetails.destination}
                    >
                      {busy ? status || "Working..." : "See fares"} <ChevronRight />
                    </Button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-6">
                  <div className="space-y-1">
                    <h2 className="text-2xl font-semibold">Choose a car</h2>
                    <p className="text-sm text-muted-foreground">
                      {selectedQuote
                        ? `${selectedQuote.distanceKm.toFixed(1)} km · about ${Math.max(1, Math.round((selectedQuote.distanceKm / 30) * 60))} min`
                        : "—"}
                      {/* duration: rough city average of 30 km/h */}
                    </p>
                  </div>
                  <RadioGroup value={rideDetails.rideType} onValueChange={handleRideTypeChange} className="gap-3">
                    {RIDE_TYPES.map((type) => (
                      <Label
                        key={type}
                        htmlFor={type}
                        className={`flex cursor-pointer items-center gap-4 rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:border-primary/50 ${
                          rideDetails.rideType === type ? "border-primary bg-primary/5" : "border-border"
                        }`}
                      >
                        <RadioGroupItem value={type} id={type} />
                        <span className="flex-1">
                          <span className="block font-medium">{RIDE_OPTIONS[type].label}</span>
                          <span className="block text-sm font-normal text-muted-foreground">{RIDE_OPTIONS[type].blurb}</span>
                        </span>
                        <span className="font-display font-semibold tabular-nums">
                          {quotes[type] ? formatSol(quotes[type].fareLamports) : "—"}
                        </span>
                      </Label>
                    ))}
                  </RadioGroup>
                  <div className="flex justify-between gap-3">
                    <Button variant="ghost" className="btn-pill h-11 px-5" onClick={handlePrevStep}>
                      <ArrowLeft /> Back
                    </Button>
                    <Button className="btn-pill h-11 px-6" onClick={handleNextStep}>
                      Continue <ChevronRight />
                    </Button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-6">
                  <h2 className="text-2xl font-semibold">Confirm your ride</h2>
                  <div className="flex items-center justify-between gap-4 rounded-2xl border border-border p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-primary/40 text-primary">
                        <Wallet className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-medium">Payment at drop-off</p>
                        <p className="text-sm text-muted-foreground">
                          {account ? "Approve the fare with your Solana wallet after the trip." : "Sign in or connect your wallet to request a ride."}
                        </p>
                      </div>
                    </div>

                  </div>

                  <dl className="space-y-3 rounded-2xl bg-secondary p-4 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">From</dt>
                      <dd className="truncate text-right">{rideDetails.pickup}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">To</dt>
                      <dd className="truncate text-right">{rideDetails.destination}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{RIDE_OPTIONS[rideDetails.rideType].label}</dt>
                      <dd>{selectedQuote ? `${selectedQuote.distanceKm.toFixed(1)} km` : "—"}</dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-4 border-t border-border pt-3">
                      <dt className="font-medium">Total</dt>
                      <dd className="font-display text-xl font-semibold tabular-nums text-primary">
                        {selectedQuote ? formatSol(selectedQuote.fareLamports) : "—"}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex justify-between gap-3">
                    <Button variant="ghost" className="btn-pill h-11 px-5" onClick={handlePrevStep}>
                      <ArrowLeft /> Back
                    </Button>
                    {account ? (
                      <Button className="btn-pill h-11 px-6" onClick={handleBookRide} disabled={busy}>
                        {busy ? status || "Working…" : "Request ride"}
                      </Button>
                    ) : (
                      <Button asChild className="btn-pill h-11 px-6"><Link href="/login?next=book" onClick={saveDraft}>Sign in</Link></Button>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
