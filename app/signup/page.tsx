import SignUp from "@/components/ui/sign-up"
import { Logo } from "@/components/site-header"

export default function SignUpPage() {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <div className="flex justify-center md:justify-start">
          <Logo />
        </div>
        <main className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-xs">
            <SignUp />
          </div>
        </main>
      </div>
      <div className="relative isolate hidden overflow-hidden border-l border-border lg:block">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[linear-gradient(hsl(var(--border))_1px,transparent_1px),linear-gradient(90deg,hsl(var(--border))_1px,transparent_1px)] bg-[size:48px_48px] opacity-50"
        />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_40%_45%,hsl(var(--primary)/0.18),transparent_55%)]" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-10">
          <p className="font-display text-3xl font-semibold leading-tight">Every trip, every receipt, one account.</p>
          <p className="mt-3 max-w-sm text-muted-foreground">Book rides, follow your driver on the map and keep each on-chain payment signature with the trip.</p>
        </div>
      </div>
    </div>
  )
}
