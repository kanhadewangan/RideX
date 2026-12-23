import type { NextRequest } from "next/server"
import { prisma } from "@/lib/db"
import { credentials, checkPassword } from "@/lib/password"
import { error, parseBody } from "@/lib/api"
import { startSession } from "@/lib/auth"

export async function POST(req: NextRequest) {
  const body = await parseBody(req, credentials)
  if (body.res) return body.res
  const { email, password } = body.data
  const user = await prisma.user.findUnique({ where: { email }, include: { rider: true } })
  if (!(await checkPassword(password, user?.passwordHash)) || !user?.rider) {
    return error("Incorrect email or password", 401)
  }
  return startSession(req, user.rider)
}
