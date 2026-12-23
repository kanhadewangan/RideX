import type { NextRequest } from "next/server"
import { z } from "zod"
import bs58 from "bs58"
import { prisma } from "@/lib/db"
import { error, json, parseBody, uniqueConflict } from "@/lib/api"
import { loadRide, paymentRecipient } from "@/lib/rides"
import { isWalletAddress } from "@/lib/auth"
import { matchesPayment } from "@/lib/payment"

const schema = z.object({
  signature: z.string().refine((s) => {
    try {
      return s.length <= 88 && bs58.decode(s).length === 64
    } catch {
      return false
    }
  }, "Invalid transaction signature"),
})

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const body = await parseBody(req, schema)
  if (body.res) return body.res
  const { signature } = body.data
  const r = await loadRide(req, (await params).id)
  if (r.res) return r.res
  const { ride, rider, isRider } = r
  if (!isRider) return error("Forbidden", 403)
  if (ride.status !== "COMPLETED") return error("Payment is due after drop-off", 409)
  if (ride.paidAt) return ride.paymentTxSignature === signature ? json({ ride }) : error("Ride already paid", 409)
  if (!rider.walletAddress) return error("Verify your wallet first", 403)
  const recipient = await paymentRecipient(ride.driverId)
  if (!recipient || !isWalletAddress(recipient)) return error("Payments are not configured", 503)

  try {
    const response = await fetch(process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.devnet.solana.com", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0", id: 1, method: "getTransaction",
        params: [signature, { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 0 }],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) return error("Solana RPC unavailable", 503)
    const { result, error: rpcError } = await response.json()
    if (rpcError) return error("Unable to verify transaction", 503)
    if (!result) return error("Payment not confirmed yet", 409)
    if (!matchesPayment(result, { ...ride, payer: rider.walletAddress, recipient, signature }))
      return error("Payment does not match this ride", 400)
  } catch {
    return error("Unable to verify the Solana transaction. Retry confirmation.", 503)
  }

  try {
    const updated = await prisma.ride.updateMany({
      where: { id: ride.id, paidAt: null, status: "COMPLETED" },
      data: { paymentTxSignature: signature, paidAt: new Date() },
    })
    const saved = await prisma.ride.findUnique({ where: { id: ride.id } })
    if (!updated.count && saved?.paymentTxSignature !== signature) return error("Ride already paid", 409)
    return json({ ride: saved })
  } catch (e) {
    if (uniqueConflict(e)) return error("Transaction already used", 409)
    throw e
  }
}
