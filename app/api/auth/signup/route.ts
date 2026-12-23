import type { NextRequest } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/db"
import { credentials, hashPassword } from "@/lib/password"
import { error, parseBody, uniqueConflict } from "@/lib/api"
import { startSession } from "@/lib/auth"

const signup = credentials.extend({ name: z.string().trim().min(1).max(100) })

export async function POST(req: NextRequest) {
  const body = await parseBody(req, signup)
  if (body.res) return body.res
  const { name, email, password } = body.data
  const passwordHash = await hashPassword(password)
  try {
    const rider = await prisma.rider.create({
      data: { name, user: { create: { email, name, passwordHash } } },
    })
    return startSession(req, rider, 201)
  } catch (err) {
    if (uniqueConflict(err)) return error("This email is already registered. Sign in instead.", 409)
    throw err
  }
}
