"use client"

import { useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function LoginForm({ signup = false }: { signup?: boolean }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const [booking, setBooking] = useState(false)
  useEffect(() => { setBooking(new URLSearchParams(location.search).get("next") === "book") }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError("")
    try {
      const res = await fetch(signup ? "/api/auth/signup" : "/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.issues?.fieldErrors?.password?.[0] || data.error || "Please check your details.")
      }
      window.location.assign(booking ? "/book" : "/rides")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in. Try again.")
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold">{signup ? "Create an account" : "Sign in to RideX"}</h1>
        <p className="text-sm text-muted-foreground">Keep your trips and receipts in one place.</p>
      </div>
      {signup && (
        <div className="grid gap-2">
          <Label htmlFor="name">Name</Label>
          <Input name="name" id="name" autoComplete="name" required maxLength={100} />
        </div>
      )}
      <div className="grid gap-2">
        <Label htmlFor="email">Email</Label>
        <Input name="email" id="email" type="email" autoComplete="email" maxLength={254} required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Password</Label>
        <Input name="password" id="password" type="password" minLength={10} maxLength={128}
          autoComplete={signup ? "new-password" : "current-password"} required />
        {signup && <p className="text-xs text-muted-foreground">Use at least 10 characters.</p>}
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button disabled={busy} className="btn-pill h-11" type="submit">
        {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
      </Button>
      <Link href={(signup ? "/login" : "/signup") + (booking ? "?next=book" : "")} className="text-center text-sm text-primary">
        {signup ? "Already registered? Sign in" : "Create an account"}
      </Link>
    </form>
  )
}
