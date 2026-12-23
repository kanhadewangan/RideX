"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, ExternalLink } from "lucide-react"

import { SiteHeader } from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"
import { useAccount } from "@/components/wallet/account"
import { WalletButton } from "@/components/wallet/wallet-button"
import { PageIntro, RouteLines } from "@/components/page-intro"
import { lamportsToSol } from "@/lib/fare"
import type { Status } from "@/lib/ride-status"

type Ride = {
  id: string
  status: Status
  pickupAddress: string
  dropoffAddress: string
  fareLamports: string
  paymentTxSignature: string | null
  rating: number | null
  createdAt: string
}

const cluster = process.env.NEXT_PUBLIC_SOLANA_RPC?.includes("mainnet") ? "" : "?cluster=devnet"
const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}${cluster}`

const statusTone = (s: Status) =>
  s === "COMPLETED"
    ? "border-primary/30 bg-primary/10 text-primary"
    : s === "CANCELLED"
      ? "border-destructive/40 bg-destructive/10 text-destructive"
      : "border-[hsl(var(--signal)/0.4)] bg-[hsl(var(--signal)/0.1)] text-[hsl(var(--signal))]"

const btn =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium transition hover:-translate-y-px active:translate-y-0 active:scale-[0.97]"

export default function RidesPage() {
  const account = useAccount()
  const [rides, setRides] = useState<Ride[] | null>(null)
  const [cursor, setCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (account === undefined) return
    const controller = new AbortController()
    setErr(null)
    setRides(null)
    setCursor(null)

    fetch("/api/rides", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok) throw new Error(res.status === 401 ? "Sign in to see your rides." : data.error)
        setCursor(data.nextCursor)
        setRides(data.rides)
      })
      .catch((e) => { if (!controller.signal.aborted) setErr(e.message) })
    return () => controller.abort()
  }, [account])

  async function more() {
    if (!cursor || loading) return
    setLoading(true)
    setErr(null)
    try {
      const res = await fetch("/api/rides?after=" + encodeURIComponent(cursor), { cache: "no-store" })
      if (!res.ok) throw new Error()
      const data = await res.json()
      setRides((previous) => [...(previous ?? []), ...data.rides])
      setCursor(data.nextCursor)
    } catch {
      setErr("Could not load more rides. Try again.")
    } finally {
      setLoading(false)
    }
  }

  const empty = !rides || rides.length === 0

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader right={<WalletButton />} />
      <main className="relative isolate flex-1 py-12 md:py-20">
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.12),transparent_65%)]" />
        <div className="container space-y-10">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <PageIntro eyebrow="Trip history" title="My rides">
              Every trip with its fare in SOL and the Solana transaction that paid it.
            </PageIntro>
            <Link href="/book" className={`${btn} h-12 bg-primary px-6 text-base text-primary-foreground hover:bg-primary/90`}>
              Book a ride <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {empty ? (
            <div className="grid min-h-[280px] place-items-center rounded-3xl border border-dashed border-border bg-card/50 p-8 text-center">
              <p className="text-muted-foreground" role="status">
                {err ?? (rides ? "No rides yet. Your first trip shows up here once it is booked." : "Loading your rides…")}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {rides.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-col gap-5 rounded-3xl border border-border bg-card p-5 transition hover:-translate-y-0.5 hover:border-primary/40 md:flex-row md:items-center md:gap-8 md:p-6"
                >
                  <div className="flex shrink-0 items-center gap-3 md:w-56 md:flex-col md:items-start">
                    <span className={`rounded-full border px-3 py-1 text-xs font-medium ${statusTone(r.status)}`}>
                      {r.status.replace("_", " ").toLowerCase()}
                    </span>
                    <time dateTime={r.createdAt} className="text-sm text-muted-foreground">
                      {new Date(r.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                    </time>
                  </div>
                  <div className="min-w-0 flex-1">
                    <RouteLines from={r.pickupAddress} to={r.dropoffAddress} />
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2 md:justify-end">
                    <span className="mr-2 font-display text-lg font-semibold">{lamportsToSol(r.fareLamports)} SOL</span>
                    {r.paymentTxSignature && (
                      <a href={explorerTx(r.paymentTxSignature)} target="_blank" rel="noreferrer" className={`${btn} text-muted-foreground hover:bg-secondary hover:text-foreground`}>
                        Receipt <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {r.status === "COMPLETED" && !r.paymentTxSignature ? (
                      <Link href={`/tracking?id=${r.id}`} className={`${btn} bg-primary text-primary-foreground`}>Pay fare</Link>
                    ) : r.status === "COMPLETED" && r.rating === null ? (
                      <Link href={`/feedback?id=${r.id}`} className={`${btn} border border-border hover:bg-secondary`}>
                        Rate ride
                      </Link>
                    ) : (
                      <Link href={`/tracking?id=${r.id}`} className={`${btn} border border-border hover:bg-secondary`}>
                        Track ride
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {!empty && err && <p role="alert">{err}</p>}
          {cursor && <button className={btn} disabled={loading} onClick={more}>{loading ? "Loading…" : "Show older rides"}</button>}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
