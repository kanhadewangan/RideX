import { Car, Check, MapPin, Navigation, Star, Wallet } from "lucide-react"

export function RouteMap() {
  const route = "M80 353 H178 Q202 353 202 329 V254 Q202 230 226 230 H351 Q375 230 375 206 V122 Q375 98 399 98 H520"
  return (
    <div className="route-map">
      <svg viewBox="0 0 600 450" className="w-full" role="img" aria-label="Example route from pickup to drop-off">
        <defs>
          <pattern id="streets" width="86" height="66" x="30" y="32" patternUnits="userSpaceOnUse">
            <rect x="4" y="4" width="78" height="58" rx="7" fill="#121327" stroke="#2b2b47" />
          </pattern>
          <linearGradient id="route-color">
            <stop stopColor="#bc87ff" />
            <stop offset=".5" stopColor="#7fafff" />
            <stop offset="1" stopColor="#5fffd5" />
          </linearGradient>
        </defs>
        <rect width="600" height="450" fill="url(#streets)" opacity=".8" />
        <path d="M-20 188 L142 26 Q160 8 185 -15 M260 470 L640 230" stroke="#22243b" strokeWidth="12" fill="none" />
        <g fill="none" strokeLinecap="round">
          <path d={route} stroke="#4c506f" strokeDasharray="4 9" strokeWidth="4" />
          <path className="route-line" d={route} pathLength="1" strokeDasharray="1" strokeDashoffset="0"
            stroke="url(#route-color)" strokeWidth="6" />
          <path className="route-dot" d={route} pathLength="1" strokeDasharray=".001 1" strokeDashoffset="-.999"
            stroke="#fff" strokeWidth="13" />
        </g>
        {[
          { x: 80, y: 353, color: "#bc87ff", label: "Pickup" },
          { x: 520, y: 98, color: "#5fffd5", label: "Drop-off" },
        ].map(({ x, y, color, label }) => (
          <g key={label} transform={`translate(${x} ${y})`}>
            <circle r="25" fill={color} opacity=".16" />
            <circle r="13" fill="#080915" stroke={color} strokeWidth="4" />
            <circle r="5" fill={color} />
            <rect x="-59" y="-76" width="118" height="42" rx="13" fill="#080915" stroke="#444460" />
            <text y="-48" textAnchor="middle" fontSize="20" fontWeight="600" fill="white">{label}</text>
          </g>
        ))}
      </svg>
    </div>
  )
}

/** A confirmed trip receipt with its Solana transaction signature. */
export function Receipt() {
  const rows = [
    ["From", "Union Square"],
    ["To", "Mission Dolores"],
    ["Distance", "3.4 km · 14 min", "max-sm:hidden"],
    ["Fare", "0.084 SOL"],
    ["Network fee", "0.000005 SOL"],
  ]
  return (
    <div className="receipt w-full min-w-0 rounded-[20px] border border-border bg-background p-5 md:p-8">
      <div className="flex items-center justify-between gap-4">
        <p className="font-display text-lg font-medium">Sample receipt</p>
        <span className="confirmed rounded-full bg-primary/15 px-3 py-1 text-sm font-medium text-primary">Confirmed</span>
      </div>
      <dl className="mt-6 divide-y divide-border">
        {rows.map(([k, v, cls = ""]) => (
          <div key={k} className={`flex justify-between gap-4 py-3 md:py-4 ${cls}`}>
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="text-right font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="signature mt-4 rounded-2xl bg-secondary p-4">
        <p className="text-sm text-muted-foreground">Transaction signature</p>
        <p className="mt-1 break-all font-mono text-sm">4sGjMW1sUnHzSxGspuhpqLDx6wiyjNtZAMdL4VZHirAn</p>
      </div>
      <div className="mt-4 flex items-center gap-2 text-muted-foreground max-sm:hidden">
        <Star className="h-4 w-4 fill-signal text-signal" /> Rate your driver
      </div>
    </div>
  )
}

const panel = "relative mt-auto h-64 overflow-hidden md:h-56 rounded-2xl border border-border bg-background"

/** Track a ride: the car on its way along the route. */
export function TrackFragment() {
  return (
    <div data-ui className={panel}>
      <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
        {[40, 100, 160, 220, 280].map((x) => (
          <line key={`v${x}`} x1={x} y1="0" x2={x} y2="200" stroke="hsl(var(--border))" strokeWidth="6" />
        ))}
        {[40, 100, 160].map((y) => (
          <line key={`h${y}`} x1="0" y1={y} x2="320" y2={y} stroke="hsl(var(--border))" strokeWidth="6" />
        ))}
        <path d="M40 160 H160 V100 H280 V40" fill="none" stroke="hsl(var(--primary))" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="280" cy="40" r="9" fill="hsl(var(--primary))" />
      </svg>
      <span className="absolute left-[46%] top-[44%] grid h-8 w-8 place-items-center rounded-full bg-foreground text-background">
        <Car className="h-4 w-4" />
      </span>
      <div className="absolute inset-x-3 bottom-3 flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2">
        <Navigation className="h-4 w-4 text-primary" />
        <span className="text-sm">Driver on the way</span>
      </div>
    </div>
  )
}

/** Driver ratings: stars and a note. */
export function RateFragment() {
  return (
    <div data-ui className={`${panel} flex flex-col justify-center gap-5 p-5`}>
      <div className="rating-stars flex gap-1.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <Star key={i} className={`h-7 w-7 ${i < 4 ? "fill-signal text-signal" : "text-border"}`} />
        ))}
      </div>
      <p className="text-sm font-medium text-signal">Great</p>
      <div className="h-10 rounded-xl border border-border bg-card px-3 py-2 text-sm text-muted-foreground">Smooth ride, thanks</div>
    </div>
  )
}

/** Create an account: the wallet attached and the trips kept. */
export function AccountFragment() {
  return (
    <div data-ui className={`${panel} flex flex-col gap-3 p-5`}>
      <div className="flex items-center gap-3 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2">
        <Wallet className="h-4 w-4 text-primary" />
        <span className="font-mono text-sm">4sGj…HirAn</span>
        <Check className="ml-auto h-4 w-4 text-primary" />
      </div>
      {[
        ["Union Square", "Mission Dolores"],
        ["Ferry Building", "Dogpatch"],
      ].map(([a, b]) => (
        <div key={a} className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2 text-sm">
          <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="truncate">
            {a} to {b}
          </span>
        </div>
      ))}
    </div>
  )
}
