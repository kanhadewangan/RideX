import { randomBytes } from "node:crypto"
import { writeFileSync } from "node:fs"

const password = randomBytes(24).toString("hex")
const env = [
  "POSTGRES_PASSWORD=" + password,
  "DATABASE_URL=postgresql://ridex:" + password + "@127.0.0.1:55432/ridex",
  "NEXT_PUBLIC_SOLANA_RPC=https://api.devnet.solana.com",
  "NEXT_PUBLIC_RIDEX_TREASURY=",
  "",
].join("\n")

// Never replace an existing database password or session key.
try {
  writeFileSync(".env", env, { flag: "wx", mode: 0o600 })
  console.log("Created local RideX configuration.")
} catch (error) {
  if (error.code !== "EEXIST") throw error
  console.log("Keeping the existing .env file.")
}
