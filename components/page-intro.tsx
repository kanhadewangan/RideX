import type React from "react"

/** The app pages' opening: the mint eyebrow pill, the display h1 and a muted lede (as on /book and /tracking). */
export function PageIntro({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <p className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
        <span className="h-1.5 w-1.5 rounded-full bg-primary" /> {eyebrow}
      </p>
      <h1 className="text-balance text-4xl font-semibold leading-[1.05] md:text-5xl">{title}</h1>
      {children && <div className="max-w-xl text-muted-foreground md:text-lg">{children}</div>}
    </div>
  )
}

/** The pickup (mint) to drop-off (amber) pair of lines used on ride cards. */
export function RouteLines({ from, to }: { from: string; to: string }) {
  return (
    <ul className="min-w-0 space-y-1.5">
      <li className="flex items-center gap-3">
        <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-primary" />
        <span className="sr-only">From</span>
        <span className="truncate">{from}</span>
      </li>
      <li className="flex items-center gap-3">
        <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-[hsl(var(--signal))]" />
        <span className="sr-only">To</span>
        <span className="truncate">{to}</span>
      </li>
    </ul>
  )
}
