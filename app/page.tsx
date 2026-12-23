"use client"

import { useRef } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRideMotion } from "@/components/landing/use-ride-motion"
import { ArrowRight, LocateFixed, Wallet, Route, MapPin } from "lucide-react"

import { Logo, SiteHeader } from "@/components/site-header"
import { WalletButton } from "@/components/wallet/wallet-button"
import { AccountFragment, Receipt, RateFragment, RouteMap, TrackFragment } from "@/components/landing/visuals"
import "@/components/landing/landing.css"

const btn =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 font-medium transition hover:-translate-y-px active:translate-y-0 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
const btnPrimary = `${btn} bg-primary text-primary-foreground hover:bg-primary/90`
const btnGhost = `${btn} border border-border bg-transparent hover:bg-secondary`

const steps = [
  { title: "Set your pickup", body: "Type an address or drop a pin, pick a car, and see the fare before you confirm." },
  { title: "Watch the car come to you", body: "Your driver moves on a live map, with an arrival time that counts down to the curb." },
  { title: "Pay from your wallet", body: "At drop-off, approve one transaction in your Solana wallet. The receipt keeps its signature." },
]

const cards = [
  { href: "/tracking", title: "Live ride tracking", body: "Driver, plate and arrival time on one live map you can share.", Visual: TrackFragment },
  { href: "/feedback", title: "Driver ratings", body: "Stars and a note for your driver after every finished trip.", Visual: RateFragment },
  { href: "/signup", title: "Your RideX account", body: "Keep your trips and receipts in one place, wallet attached.", Visual: AccountFragment },
]

const footerCols = [
  { title: "Ride", links: [["/book", "Book a ride"], ["/tracking", "Track a ride"], ["/rides", "My rides"], ["/feedback", "Rate a ride"]] },
  { title: "Account", links: [["/login", "Sign in"], ["/signup", "Create an account"], ["/driver", "Drive with RideX"]] },
]

export default function HomePage() {
  const page = useRef<HTMLDivElement>(null)
  useRideMotion(page)

  return (
    <div ref={page} className="ride-home">
      <div className="scroll-progress" aria-hidden />
      <SiteHeader overlay right={<WalletButton />} />
      <main id="top" tabIndex={-1} className="lp">
        <section className="hero relative isolate overflow-hidden">
          <div className="night-drive" aria-hidden>
            <Image priority width={1536} height={1024} src="/assets/night.jpg" alt="" />
            <div className="headlight" />
          </div>
          <div className="wrap">
            <div className="hero-text">
              <div className="chain"><span aria-hidden><i/><i/><i/></span>Powered by Solana</div>
              <h1>
                <span className="hero-line">Ride the city.</span>{" "}
                <span className="hero-line">Pay in SOL.</span>
              </h1>
              <p>Book a ride, track your driver live, and pay straight from your Solana wallet when you arrive.</p>
              <div className="ride-actions">
                <Link href="/book" className={btnPrimary}>Book a ride <ArrowRight size={19}/></Link>
                <Link href="/tracking" className={btnGhost}><LocateFixed size={18}/> Track a ride</Link>
              </div>
            </div>
          </div>
        </section>
        <div className="wrap ride-strip">
          {[
            {Icon: MapPin, title: "Upfront fares", detail: "See your price before booking", href: "/book"},
            {Icon: Route, title: "Live tracking", detail: "Follow your driver on the map", href: "/tracking"},
            {Icon: Wallet, title: "Solana payments", detail: "Approve the fare in your wallet", href: "#pay"},
          ].map(({Icon, title, detail, href}) => (
            <Link key={href} href={href} data-section-link={href.startsWith("#") || undefined}>
              <Icon aria-hidden size={26}/>
              <div><strong>{title}</strong><p>{detail}</p></div>
            </Link>
          ))}
        </div>

        {/* How it works: steps beside the route */}
        <section id="how" tabIndex={-1}>
          <div className="wrap lp-grid gap-y-8">
              <div className="col-span-12 md:col-span-5">
                <h2 className="text-[30px] font-semibold leading-tight md:text-5xl">How RideX works</h2>
                <ol className="mt-6 space-y-6 md:mt-12 md:space-y-8">
                  {steps.map((s, i) => (
                    <li key={s.title}>
                      <h3 className="text-xl font-medium">
                        <span className="mr-2 text-primary">0{i + 1}</span>
                        {s.title}
                      </h3>
                      <p className="mt-2 text-muted-foreground">{s.body}</p>
                    </li>
                  ))}
                </ol>
              </div>
            <div className="col-span-12 md:col-span-6 md:col-start-7">
              <RouteMap />
            </div>
          </div>
        </section>

        <section id="pay" tabIndex={-1} className="bg-card">
          <div className="wrap lp-grid gap-y-8">
              <div className="payment-copy col-span-12 md:col-span-5">
                <h2 className="text-[30px] font-semibold leading-tight md:text-5xl">Pay from your wallet at drop-off</h2>
                <p className="mt-6 text-muted-foreground sm:text-lg">
                  Connect Phantom, Solflare or Backpack once. When the ride ends, RideX asks your wallet to sign the fare and
                  shows the confirmed transaction on your receipt.
                </p>
                <Link href="/signup" className={`${btnGhost} mt-8 max-sm:hidden`}>
                  Create an account
                </Link>
              </div>
              <div className="col-span-12 md:col-span-6 md:col-start-7">
                <Receipt />
              </div>
          </div>
        </section>

        {/* Linked cards, each with its own fragment */}
        <section id="after" tabIndex={-1}>
          <div className="wrap">
            <h2 className="text-[30px] font-semibold leading-tight md:text-5xl">Everything after you book</h2>
            <div className="mt-8 grid grid-cols-1 gap-3 md:mt-12 md:grid-cols-3 md:gap-6">
              {cards.map(({ href, title, body, Visual }) => (
                <Link
                  key={href}
                  href={href}
                  className="group flex min-w-0 flex-col rounded-[20px] border border-border bg-card p-6 transition hover:-translate-y-0.5 hover:border-primary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <h3 className="text-xl font-medium">{title}</h3>
                  <p className="mb-6 mt-2 text-muted-foreground">{body}</p>
                  <Visual />
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="closing">
        <svg className="footer-road" viewBox="0 0 1000 210" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="road-light">
              <stop stopColor="#b78bff" stopOpacity="0" />
              <stop offset=".45" stopColor="#9969ff" />
              <stop offset="1" stopColor="#54efea" />
            </linearGradient>
          </defs>
          {[0, 8, 22].map((shift) => (
            <path key={shift} d={`M0 195 C410 195 410 ${shift} 1000 ${shift + 15}`} pathLength="1"
              fill="none" stroke="url(#road-light)" strokeDasharray="1" strokeDashoffset="0" />
          ))}
        </svg>
        <div className="wrap">
          <div className="last-stop">
            <h2>Where to <span>next?</span></h2>
            <div>
              <Link href="/book" className={btnPrimary}>Book a ride <ArrowRight size={18}/></Link>
            </div>
          </div>
          <div className="footer-links">
            <div>
              <Logo />
              <p className="mt-4 max-w-64 text-muted-foreground">City rides paid directly from your Solana wallet.</p>
            </div>
            {footerCols.map(({title, links}) => (
              <div key={title}>
                <h3 className="mb-3 font-semibold">{title}</h3>
                {links.map(([href, label]) => (
                  <Link key={href} href={href} className="block py-2 text-sm text-muted-foreground hover:text-primary">{label}</Link>
                ))}
              </div>
            ))}
            <div>
              <h3 className="mb-3 font-semibold">Explore</h3>
              <Link data-section-link href="#how">How it works</Link>
              <Link data-section-link href="#pay">Solana payments</Link>
              <Link data-section-link href="#after">Ride features</Link>
            </div>
          </div>
          <div className="footer-base">
            <small>© {new Date().getFullYear()} RideX</small>
            <Link data-section-link href="#top">Back to top ↑</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
