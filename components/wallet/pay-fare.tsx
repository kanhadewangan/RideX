"use client"

import { useState } from "react"
import { useConnection, useWallet } from "@solana/wallet-adapter-react"
import { PublicKey, SystemProgram, Transaction, TransactionInstruction } from "@solana/web3.js"
import { useAccount } from "./account"
import { Button } from "@/components/ui/button"
import { MEMO_PROGRAM, paymentMemo } from "@/lib/payment"
import { lamportsToSol } from "@/lib/fare"

type Trip = { id: string; recipient: string | null; fareLamports: string }

export function PayFare({ ride, onPaid }: { ride: Trip; onPaid: (paidAt: string) => void }) {
  const { connection } = useConnection()
  const { publicKey, sendTransaction } = useWallet()
  const account = useAccount()
  const key = "ridex:payment:" + ride.id
  const [pending, setPending] = useState(() => localStorage.getItem(key))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const recipient = ride.recipient
  const devnet = (process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.devnet.solana.com").includes("devnet")
  if (!recipient) return <p>Payment is unavailable. Contact RideX.</p>
  if (!publicKey || publicKey.toBase58() !== account?.walletAddress)
    return <p>Connect and verify your Solana wallet to pay the fare.</p>

  async function pay() {
    if (!publicKey || !recipient || busy) return
    setBusy(true)
    setError("")
    try {
      let signature = pending || localStorage.getItem(key)
      if (!signature) {
        // Check again before asking the wallet to transfer funds.
        const res = await fetch("/api/rides/" + ride.id, { cache: "no-store" })
        if (!res.ok) throw new Error("Please sign in again.")
        const { ride: latest } = await res.json()
        if (latest.paidAt) return onPaid(latest.paidAt)
        if (latest.recipient !== recipient || latest.fareLamports !== ride.fareLamports || publicKey.toBase58() === recipient)
          throw new Error("Payment details changed. Reload this page.")
        const block = await connection.getLatestBlockhash("confirmed")
        const tx = new Transaction({ feePayer: publicKey, blockhash: block.blockhash, lastValidBlockHeight: block.lastValidBlockHeight }).add(
          SystemProgram.transfer({ fromPubkey: publicKey, toPubkey: new PublicKey(recipient), lamports: BigInt(ride.fareLamports) }),
          new TransactionInstruction({ keys: [], programId: new PublicKey(MEMO_PROGRAM), data: Buffer.from(paymentMemo(ride.id)) }),
        )
        signature = await sendTransaction(tx, connection)
        setPending(signature)
        localStorage.setItem(key, signature)
      }
      // A lagging RPC must never cause a second transfer on retry.
      for (let attempt = 0; attempt < 6; attempt++) {
        const res = await fetch("/api/rides/" + ride.id + "/pay", {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ signature }),
        })
        const data = await res.json()
        if (res.ok) {
          localStorage.removeItem(key)
          return onPaid(data.ride.paidAt)
        }
        if (res.status !== 409 || attempt === 5) throw new Error(data.error)
        await new Promise((resolve) => setTimeout(resolve, 2000))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <p className="break-all text-xs text-muted-foreground">
        {devnet && "Devnet · "}{pending ? "Submitted transaction" : "Recipient"} · {pending || recipient}
      </p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button className="btn-pill h-11 w-full" onClick={pay} disabled={busy}>
        {busy ? "Confirming…" : pending ? "Retry confirmation" : "Pay " + lamportsToSol(ride.fareLamports) + " SOL"}
      </Button>
    </div>
  )
}
