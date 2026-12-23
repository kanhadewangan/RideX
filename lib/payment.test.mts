import assert from "node:assert/strict"
import { matchesPayment, MEMO_PROGRAM, paymentMemo } from "./payment.ts"

const expected = { id: "ride1", signature: "tx1", payer: "alice", recipient: "bob", fareLamports: 1000n, createdAt: new Date(1000000) }
const receipt = {
  meta: { err: null },
  blockTime: 1001,
  transaction: {
    signatures: ["tx1"],
    message: {
      accountKeys: [{ pubkey: "alice", signer: true }],
      instructions: [
        { programId: "11111111111111111111111111111111", parsed: { type: "transfer", info: { source: "alice", destination: "bob", lamports: 1000 } } },
        { programId: MEMO_PROGRAM, parsed: paymentMemo("ride1") },
      ],
    },
  },
}
assert(matchesPayment(receipt, expected))
for (const change of [{ id: "other" }, { signature: "tx2" }, { payer: "other" }, { recipient: "other" }, { fareLamports: 1001n }]) {
  assert(!matchesPayment(receipt, { ...expected, ...change }))
}
assert(!matchesPayment({ ...receipt, meta: { err: "failed" } }, expected))
assert(!matchesPayment({ ...receipt, blockTime: 80 }, expected))
receipt.transaction.message.accountKeys[0].signer = false
assert(!matchesPayment(receipt, expected))
console.log("Payment receipt checks passed")
