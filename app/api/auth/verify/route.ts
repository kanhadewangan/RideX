import type { NextRequest } from "next/server"
import nacl from "tweetnacl"
import bs58 from "bs58"
import { z } from "zod"
import { prisma } from "@/lib/db"
import { getRider, isWalletAddress, nonceMessage, startSession } from "@/lib/auth"
import { error, parseBody, uniqueConflict } from "@/lib/api"

const schema = z.object({
  wallet: z.string().refine(isWalletAddress, "Invalid wallet address"),
  signature: z.string().min(64).max(88),
})

export async function POST(req: NextRequest) {
  const body = await parseBody(req, schema)
  if (body.res) return body.res
  const { wallet, signature } = body.data
  const [current, pending] = await Promise.all([
    getRider(req),
    prisma.authNonce.findUnique({ where: { walletAddress: wallet } }),
  ])
  if (!pending || pending.expiresAt <= new Date() || pending.riderId !== (current?.id ?? null))
    return error("Nonce missing or expired. Sign again.", 401)

  const message = new TextEncoder().encode(nonceMessage(wallet, pending.nonce, pending.riderId))
  try {
    if (!nacl.sign.detached.verify(message, bs58.decode(signature), bs58.decode(wallet)))
      return error("Invalid signature", 401)
  } catch {
    return error("Invalid signature", 401)
  }

  try {
    const rider = await prisma.$transaction(async (tx) => {
      const consumed = await tx.authNonce.deleteMany({
        where: { walletAddress: wallet, nonce: pending.nonce, expiresAt: { gt: new Date() } },
      })
      if (!consumed.count) return null
      if (!current) return tx.rider.upsert({ where: { walletAddress: wallet }, create: { walletAddress: wallet }, update: {} })
      if (current.walletAddress === wallet) return current
      const linked = await tx.rider.updateMany({
        where: { id: current.id, walletAddress: null }, data: { walletAddress: wallet },
      })
      return linked.count ? { ...current, walletAddress: wallet } : null
    })
    if (!rider) return error("Session changed or challenge already used", 401)
    return startSession(req, rider)
  } catch (err) {
    if (uniqueConflict(err)) return error("This wallet belongs to another account. Sign out first.", 409)
    throw err
  }
}
