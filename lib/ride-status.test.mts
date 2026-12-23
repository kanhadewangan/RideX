// Run: node lib/ride-status.test.mts
import assert from "node:assert/strict"
import { TRANSITIONS, driverAvailableAfter, nextDriverStatus } from "./ride-status.ts"

assert.equal(nextDriverStatus("REQUESTED"), null) // accepting is a separate action, not a "next step"
assert.equal(nextDriverStatus("ACCEPTED"), "ARRIVING")
assert.equal(nextDriverStatus("ARRIVING"), "IN_PROGRESS")
assert.equal(nextDriverStatus("IN_PROGRESS"), "COMPLETED")
assert.equal(nextDriverStatus("COMPLETED"), null)
assert.equal(nextDriverStatus("CANCELLED"), null)
for (const [from, tos] of Object.entries(TRANSITIONS)) {
  const n = nextDriverStatus(from as keyof typeof TRANSITIONS)
  if (n) assert.ok(tos.includes(n), `${from} -> ${n} must be a legal transition`)
}

assert.equal(driverAvailableAfter("ACCEPTED"), false)
assert.equal(driverAvailableAfter("ARRIVING"), undefined)
assert.equal(driverAvailableAfter("IN_PROGRESS"), undefined)
assert.equal(driverAvailableAfter("COMPLETED"), true)
assert.equal(driverAvailableAfter("CANCELLED"), true)
console.log("ride-status self-check ok")
