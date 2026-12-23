import Link from "next/link"
import { Logo } from "@/components/site-header"

const cols = [
  { title: "Ride", links: [["/book", "Book a ride"], ["/tracking", "Track a ride"], ["/rides", "My rides"], ["/feedback", "Rate a ride"]] },
  { title: "Account", links: [["/login", "Sign in"], ["/signup", "Create an account"], ["/driver", "Drive with RideX"]] },
]

export function SiteFooter() {
  return (
    <footer className="border-t border-border/60">
      <div className="container grid gap-10 py-12 md:grid-cols-[2fr_1fr_1fr]">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-xs text-sm text-muted-foreground">Rides booked on the web, paid from your Solana wallet.</p>
        </div>
        {cols.map((c) => (
          <div key={c.title} className="space-y-3">
            <p className="text-sm font-medium">{c.title}</p>
            <ul className="space-y-1">
              {c.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="link-draw inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground md:min-h-0 md:py-1">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="container">
        <p className="border-t border-border/60 py-6 text-xs text-muted-foreground">© {new Date().getFullYear()} RideX</p>
      </div>
    </footer>
  )
}
