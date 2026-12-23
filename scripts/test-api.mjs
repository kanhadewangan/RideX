// Use only the local Docker database. Remove only this run's generated test records.
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { randomUUID } from "node:crypto"
import { PrismaClient } from "@prisma/client"
import nacl from "tweetnacl"
import bs58 from "bs58"

const db = new URL(process.env.DATABASE_URL)
assert.equal(db.host, "127.0.0.1:55432")
assert.equal(db.pathname, "/ridex")
const prisma = new PrismaClient()
const url = "http://127.0.0.1:" + (Number(process.env.TEST_PORT) || 3000) + "/api"
const email = randomUUID() + "@example.test"
const password = randomUUID()
const profiles = []
const booking = {
  pickupAddress: "Union Square", dropoffAddress: "Mission Dolores", rideType: "ECONOMY",
  pickup: { lat: 37.788, lng: -122.407 }, dropoff: { lat: 37.765, lng: -122.426 },
}

function client() {
  const keys = nacl.sign.keyPair()
  const wallet = bs58.encode(keys.publicKey)
  profiles.push(wallet)
  let cookie = ""
  async function request(path, method = "GET", body, expected = 200) {
    const res = await fetch(url + path, {
      method, headers: { "content-type": "application/json", cookie }, body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (![expected].flat().includes(res.status))
      throw new Error(method + " " + path + " returned " + res.status + " " + (data.error ?? "(no JSON error)"))
    const header = res.headers.get("set-cookie")
    if (header && path !== "/auth/logout") {
      assert.match(header, /HttpOnly/i)
      cookie = header.split(";")[0]
    }
    return { status: res.status, ...data }
  }
  async function verify() {
    const challenge = await request("/auth/nonce", "POST", { wallet })
    const signature = bs58.encode(nacl.sign.detached(new TextEncoder().encode(challenge.message), keys.secretKey))
    const auth = await request("/auth/verify", "POST", { wallet, signature })
    assert.equal(auth.rider.walletAddress, wallet)
    await request("/auth/verify", "POST", { wallet, signature }, 401)
    return auth.rider
  }
  return { request, verify, wallet }
}

const passenger = client(), a = client(), b = client()
const rider = passenger.request
const driverProfile = { name: "RideX test", vehicle: "Test sedan", plate: "TEST" }
try {
  assert.equal((await rider("/health")).status, "ok")
  await rider("/rides", "GET", undefined, 401)
  const { rider: user } = await rider("/auth/signup", "POST", { name: "Test passenger", email, password }, 201)
  await rider("/auth/signup", "POST", { name: "Test passenger", email, password }, 409)
  await rider("/auth/logout", "POST")
  await rider("/auth/me", "GET", undefined, 401) // deliberately reuse revoked cookie
  await rider("/auth/login", "POST", { email, password: randomUUID() }, 401)
  assert.equal((await rider("/auth/login", "POST", { email: email.toUpperCase(), password })).rider.id, user.id)
  await rider("/drivers", "POST", driverProfile, 403)
  assert.equal((await passenger.verify()).id, user.id)
  console.log("Email sign-up, login, logout revocation, wallet linking and nonce replay passed")

  for (const driver of [a, b]) {
    await driver.verify()
    await driver.request("/drivers", "POST", driverProfile)
  }
  await rider("/drivers", "POST", driverProfile)
  await rider("/rides/quote", "POST", { ...booking, pickup: { lat: 95, lng: 2 } }, 400)
  const quote = await rider("/rides/quote", "POST", booking)
  const { ride } = await rider("/rides", "POST", { ...booking, fareLamports: 1 }, 201)
  const path = "/rides/" + ride.id
  assert.equal(ride.fareLamports, quote.fareLamports)
  assert.equal((await rider("/rides", "POST", booking, 409)).rideId, ride.id)
  assert(!(await rider("/rides/open")).rides.some(r => r.id === ride.id))
  await rider(path + "/status", "PATCH", { status: "ACCEPTED" }, 403)
  await a.request(path, "GET", undefined, 404)
  await a.request("/drivers/me/availability", "PATCH", { isAvailable: false })
  assert.deepEqual((await a.request("/rides/open")).rides, [])
  await a.request(path + "/status", "PATCH", { status: "ACCEPTED" }, 409)
  await a.request("/drivers/me/availability", "PATCH", { isAvailable: true })
  assert((await a.request("/rides/open")).rides.some(r => r.id === ride.id))
  const claims = await Promise.all([a, b].map(d => d.request(path + "/status", "PATCH", { status: "ACCEPTED" }, [200,404,409])))
  assert.equal(claims.filter(c => c.status === 200).length, 1)
  const [winner, other] = claims[0].status === 200 ? [a,b] : [b,a]
  await winner.request("/drivers/me/availability", "PATCH", { isAvailable: true }, 409)
  await other.request(path + "/track", "GET", undefined, 404)
  await rider(path + "/track", "POST", booking.pickup, 403)
  await winner.request(path + "/track", "POST", booking.pickup, 201)
  assert.equal((await rider(path + "/track")).points[0].lat, booking.pickup.lat)
  await winner.request(path + "/status", "PATCH", { status: "COMPLETED" }, 409)
  await rider(path + "/rate", "POST", { rating: 5 }, 409)
  await rider(path + "/pay", "POST", { signature: bs58.encode(nacl.randomBytes(64)) }, 409)
  console.log("Server fare, dispatch race, self-booking, tracking and access checks passed")

  for (const status of ["ARRIVING", "IN_PROGRESS", "COMPLETED"]) {
    assert.equal((await winner.request(path + "/status", "PATCH", { status })).ride.status, status)
  }
  await winner.request(path + "/track", "POST", booking.dropoff, 409)
  await rider(path + "/pay", "POST", { signature: "invalid" }, 400)
  const detail = (await rider(path)).ride
  assert.equal(detail.recipient, process.env.NEXT_PUBLIC_RIDEX_TREASURY || winner.wallet)
  assert.equal(detail.paidAt, null)
  // Optional isolated test server. Never expose a mock payment mode on the application.
  if (process.env.NEXT_PUBLIC_SOLANA_RPC === "http://127.0.0.1:18998" && process.env.TEST_PORT) {
    const signature = bs58.encode(nacl.randomBytes(64))
    const transfer = { source: passenger.wallet, destination: detail.recipient, lamports: 1 }
    const rpc = createServer(async (req, res) => {
      let raw = ""
      for await (const chunk of req) raw += chunk
      const input = JSON.parse(raw)
      const result = input.method === "getTransaction" && input.params[0] === signature ? {
        blockTime: Math.floor(Date.now()/1000),
        meta: { err: null },
        transaction: {
          signatures: [signature],
          message: {
            accountKeys: [{ pubkey: passenger.wallet, signer: true }],
            instructions: [
              { programId: "11111111111111111111111111111111", parsed: { type: "transfer", info: transfer } },
              { programId: "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr", parsed: "RideX:" + ride.id },
            ],
          },
        },
      } : null
      res.end(JSON.stringify({ id: input.id, jsonrpc: "2.0", result }))
    })
    await new Promise(resolve => rpc.listen(18998, "127.0.0.1", resolve))
    try {
      await rider(path + "/pay", "POST", { signature }, 400)
      transfer.lamports = Number(quote.fareLamports)
      const paid = (await rider(path + "/pay", "POST", { signature })).ride
      assert(paid.paidAt)
      assert.equal((await rider(path + "/pay", "POST", { signature })).ride.paidAt, paid.paidAt)
      assert.equal((await winner.request("/drivers/me")).lastTrip.paymentTxSignature, signature)
      console.log("RPC fixture passed underpayment, receipt, driver settlement status and idempotent confirmation")
    } finally {
      rpc.close()
    }
  }
  await rider(path + "/rate", "POST", { rating: 4, feedback: "Test review" })
  await rider(path + "/rate", "POST", { rating: 2 }, 409)
  const me = await winner.request("/drivers/me")
  assert.equal(me.driver.rating, 4)
  assert.equal(me.driver.isAvailable, true)
  assert.equal(me.lastTrip.id, ride.id)
  assert.equal((await winner.request(path)).ride.feedback, undefined)
  const next = (await rider("/rides", "POST", booking, 201)).ride
  await rider("/rides/" + next.id + "/status", "PATCH", { status: "CANCELLED" })
  assert.equal((await rider("/rides")).rides.length, 2)
  console.log("Trip completion, payment eligibility, ratings, cancellation and history passed")
} finally {
  const where = { OR: [{ walletAddress: { in: profiles } }, { user: { email } }] }
  await prisma.$transaction([
    prisma.ride.deleteMany({ where: { rider: where } }),
    prisma.driver.deleteMany({ where: { walletAddress: { in: profiles } } }),
    prisma.authNonce.deleteMany({ where: { walletAddress: { in: profiles } } }),
    prisma.rider.deleteMany({ where }),
    prisma.user.deleteMany({ where: { email } }),
  ])
  await prisma.$disconnect()
}
