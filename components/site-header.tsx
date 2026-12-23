import type React from "react"
import { SessionButton } from "@/components/wallet/account"
import Link from "next/link"

const links = [
  { href: "/book", label: "Book a ride" },
  { href: "/tracking", label: "Track a ride" },
  { href: "/rides", label: "My rides" },
  { href: "/driver", label: "Drive" },
  { href: "/feedback", label: "Feedback" },
]

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-display text-2xl font-bold tracking-tight">
      <svg width="36" height="32" viewBox="0 0 36 32" aria-hidden>
        <path fill="#a883ff" d="M0 28 15 4h9L9 28z"/>
        <path fill="#54ebd6" d="M14 28 29 4h7L26 20l8 8H23l-2-3-2 3z"/>
      </svg>
      RideX
    </Link>
  )
}

/**
 * `right` is the slot for the wallet button; it sits before the Sign in link.
 * `overlay` (the landing): a fixed, opaque bar over the hero on the landing's `.wrap` lines.
 */
export function SiteHeader({ right, overlay = false }: { right?: React.ReactNode; overlay?: boolean }) {
  return (
    <header
      className={
        overlay
          ? "nav fixed inset-x-0 top-0 z-50 h-[var(--nav)] border-b border-white/10 bg-background/80 backdrop-blur-xl"
          : "sticky top-0 z-50 w-full border-b border-border/60 bg-background/70 backdrop-blur-md"
      }
    >
      <div className={overlay ? "wrap flex h-full items-center gap-1 sm:gap-6" : "container flex h-16 items-center gap-1 sm:gap-6"}>
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-6 lg:flex ml-auto">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="link-draw text-sm text-muted-foreground transition-colors hover:text-foreground">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-0 sm:gap-3">
          {right}
          <SessionButton />
          {/* on phones the wallet button takes this spot; the hero already has Book a ride */}
          <Link
            href="/book"
            className={`${right ? "hidden" : "inline-flex"} h-10 items-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:-translate-y-px hover:bg-primary/90 active:translate-y-0 active:scale-[0.97] lg:hidden`}
          >
            Book a ride
          </Link>
        </div>
      </div>
    </header>
  )
}
