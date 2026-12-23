import { createHash, randomBytes } from "node:crypto"
import bs58 from "bs58"
import type { NextRequest } from "next/server"
import type { Rider } from "@prisma/client"
import { json } from "@/lib/api"
import { prisma } from "@/lib/db"

export const SESSION_COOKIE = "ridex_session"
const MAX_AGE_S = 7 * 24 * 60 * 60

export const isWalletAddress = (s: string) => {
  if (s.length < 32 || s.length > 44) return false
  try {
    return bs58.decode(s).length === 32
  } catch {
    return false
  }
}

export const nonceMessage = (wallet: string, nonce: string, account: string | null) =>
  (account ? "Link this wallet to my RideX account " + account : "Sign in to RideX") +
  "\nWallet: " + wallet + "\nNonce: " + nonce

const digest = (token: string) => createHash("sha256").update(token).digest("hex")
const tokenHash = (req: NextRequest) => digest(req.cookies.get(SESSION_COOKIE)?.value ?? "")

export const publicRider = ({ id, name, walletAddress }: Rider) => ({ id, name, walletAddress })

export async function startSession(req: NextRequest, rider: Rider, status = 200) {
  const token = randomBytes(32).toString("base64url")
  const expiresAt = new Date(Date.now() + MAX_AGE_S * 1000)
  await prisma.$transaction([
    prisma.session.deleteMany({ where: { OR: [{ tokenHash: tokenHash(req) }, { expiresAt: { lte: new Date() } }] } }),
    prisma.session.create({ data: { tokenHash: digest(token), riderId: rider.id, expiresAt } }),
  ])
  const res = json({ rider: publicRider(rider) }, status)
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_S,
  })
  return res
}

export async function getRider(req: NextRequest) {
  if (!req.cookies.has(SESSION_COOKIE)) return null
  const session = await prisma.session.findUnique({
    where: { tokenHash: tokenHash(req), expiresAt: { gt: new Date() } },
    select: { rider: true },
  })
  return session?.rider ?? null
}

export async function endSession(req: NextRequest) {
  await prisma.session.deleteMany({ where: { tokenHash: tokenHash(req) } })
  const res = json({ ok: true })
  res.cookies.delete(SESSION_COOKIE)
  return res
}
