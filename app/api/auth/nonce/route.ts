import { randomBytes } from "node:crypto"
import type { NextRequest } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/db"
import { getRider, isWalletAddress, nonceMessage } from "@/lib/auth"
import { error, json, parseBody } from "@/lib/api"

const schema = z.object({ wallet: z.string().refine(isWalletAddress, "Invalid wallet address") })

export async function POST(req: NextRequest) {
  const body = await parseBody(req, schema)
  if (body.res) return body.res
  const { wallet } = body.data
  const rider = await getRider(req)
  if (rider?.walletAddress && rider.walletAddress !== wallet) return error("Sign out before switching wallets", 409)
  const riderId = rider?.id ?? null
  const nonce = randomBytes(16).toString("hex")
  const expiresAt = new Date(Date.now() + 5 * 60_000)
  await prisma.$transaction([
    prisma.authNonce.deleteMany({ where: { expiresAt: { lte: new Date() } } }),
    prisma.authNonce.upsert({
      where: { walletAddress: wallet },
      create: { walletAddress: wallet, nonce, expiresAt, riderId },
      update: { nonce, expiresAt, riderId },
    }),
  ])
  return json({ nonce, message: nonceMessage(wallet, nonce, riderId) })
}
