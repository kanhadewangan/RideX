// Run: node lib/fare.test.mts  (Node >= 22.18 strips types natively)
import assert from "node:assert/strict"
import { haversineKm, quoteFare } from "./fare.ts"

const sf = { lat: 37.7749, lng: -122.4194 }
const la = { lat: 34.0522, lng: -118.2437 }
const d = haversineKm(sf, la)
assert.ok(Math.abs(d - 559.1) < 1, `SF-LA ~559km, got ${d}`)
assert.equal(haversineKm(sf, sf), 0)
assert.ok(Math.abs(haversineKm({ lat: 0, lng: 0 }, { lat: 0, lng: 1 }) - 111.19) < 0.01)

const z = quoteFare("ECONOMY", sf, sf)
assert.equal(z.fareLamports, BigInt(5_000_000))
const q = quoteFare("PREMIUM", { lat: 0, lng: 0 }, { lat: 0, lng: 1 })
assert.equal(q.distanceKm, 111.195)
assert.equal(q.fareLamports, BigInt(15_000_000 + Math.round(111.195 * 2_500_000)))
assert.ok(quoteFare("COMFORT", sf, la).fareLamports > quoteFare("ECONOMY", sf, la).fareLamports)
console.log("fare self-check ok")
