import { prisma } from "@/lib/db"
import { json } from "@/lib/api"

export async function GET() {
  try {
    await prisma.session.findFirst({ select: { expiresAt: true } })
    return json({ status: "ok" })
  } catch {
    return json({ status: "database unavailable" }, 503)
  }
}
