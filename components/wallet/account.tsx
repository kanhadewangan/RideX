"use client"

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { useWallet } from "@solana/wallet-adapter-react"
import bs58 from "bs58"
import { LogOut, LogIn } from "lucide-react"
import { toast, Toaster } from "sonner"

type Account = { id: string; name: string | null; walletAddress: string | null }
const AccountContext = createContext<Account | null | undefined>(undefined)
export const useAccount = () => useContext(AccountContext)

async function auth(action: string, body?: object) {
  const res = await fetch("/api/auth/" + action, {
    method: body ? "POST" : "GET", cache: "no-store",
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (res.status === 401 && action === "me") return { rider: null }
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? "Unable to sign in")
  return data
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>()
  const { publicKey, signMessage } = useWallet()
  const wallet = publicKey?.toBase58()

  useEffect(() => {
    let cancelled = false
    auth("me").then(({ rider }) => {
      if (!cancelled) setAccount(rider)
    }).catch(() => {
      if (!cancelled) setAccount(null)
    })
    return () => { cancelled = true }
  }, [])

  // Only a genuine disconnect of a previously active wallet should revoke its session.
  const previous = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (previous.current && !wallet && previous.current === account?.walletAddress) {
      setAccount(null)
      auth("logout", {}).then(() => window.location.assign("/")).catch(() => toast.error("Could not sign out."))
    }
    previous.current = wallet
  }, [wallet, account])

  // One signature prompt across all buttons and client-side navigation.
  useEffect(() => {
    if (account === undefined || !wallet || account?.walletAddress === wallet) return
    let cancelled = false
    async function verify() {
      if (account?.walletAddress) throw new Error("Sign out before switching wallets.")
      if (!signMessage) throw new Error("Choose a wallet that supports message signing.")
      const { message } = await auth("nonce", { wallet })
      if (cancelled) return
      const signature = await signMessage(new TextEncoder().encode(message))
      if (cancelled) return
      const { rider } = await auth("verify", { wallet, signature: bs58.encode(signature) })
      if (!cancelled) setAccount(rider)
    }
    verify().catch((err) => {
      if (!cancelled) toast.error(err instanceof Error ? err.message : "Wallet sign-in failed.")
    })
    return () => { cancelled = true }
  }, [wallet, signMessage, account])

  return (
    <AccountContext.Provider value={account}>
      {children}
      <Toaster theme="dark" />
    </AccountContext.Provider>
  )
}

export function SessionButton() {
  const account = useAccount()
  const { disconnect } = useWallet()
  const [busy, setBusy] = useState(false)
  const style = "inline-flex h-10 items-center justify-center rounded-full px-2 text-sm font-medium hover:bg-secondary sm:px-4"
  async function logout() {
    setBusy(true)
    try {
      await auth("logout", {})
      await disconnect().catch(() => {})
      window.location.assign("/")
    } catch {
      setBusy(false)
      toast.error("Could not sign out. Please try again.")
    }
  }
  return account ? (
    <button className={style} aria-label="Sign out" title={account.name ?? "Sign out"} disabled={busy} onClick={logout}>
      <LogOut size={18} className="sm:hidden" /><span className="hidden sm:inline">Sign out</span>
    </button>
  ) : (
    <Link href="/login" className={style} aria-label="Sign in">
      <LogIn size={18} className="sm:hidden" /><span className="hidden sm:inline">Sign in</span>
    </Link>
  )
}
