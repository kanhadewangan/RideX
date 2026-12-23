import { randomBytes, scrypt, timingSafeEqual } from "node:crypto"
import { z } from "zod"

export const credentials = z.object({
  email: z.string().trim().max(254).email().toLowerCase(),
  password: z.string().min(10).max(128),
})

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 },
      (err, hash) => err ? reject(err) : resolve(hash))
  })
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  const hash = await derive(password, salt)
  return ["scrypt-v1", salt.toString("hex"), hash.toString("hex")].join("$")
}

export async function checkPassword(password: string, stored?: string) {
  // Also run scrypt for unknown addresses. Legacy, unmarked values cannot authenticate.
  const valid = stored?.match(/^scrypt-v1\$([0-9a-f]{32})\$([0-9a-f]{128})$/)
  const salt = valid ? Buffer.from(valid[1], "hex") : randomBytes(16)
  const hash = await derive(password, salt)
  return !!valid && timingSafeEqual(hash, Buffer.from(valid[2], "hex"))
}
