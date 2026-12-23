export const MEMO_PROGRAM = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
export const paymentMemo = (id: string) => "RideX:" + id

type ExpectedPayment = {
  id: string
  signature: string
  payer: string
  recipient: string
  fareLamports: bigint
  createdAt: Date
}

type Receipt = {
  meta: { err: unknown } | null
  blockTime: number | null
  transaction: {
    signatures: string[]
    message: {
      accountKeys: { pubkey: string; signer: boolean }[]
      instructions: { programId: string; parsed?: unknown }[]
    }
  }
}

// Only accept a successful signed native transfer carrying the exact ride reference.
export function matchesPayment(receipt: Receipt, expected: ExpectedPayment) {
  const { id, signature, payer, recipient, fareLamports, createdAt } = expected
  if (payer === recipient || receipt.meta?.err !== null || receipt.transaction.signatures[0] !== signature) return false
  if (!receipt.blockTime || receipt.blockTime * 1000 < createdAt.getTime() - 60_000) return false
  const { accountKeys, instructions } = receipt.transaction.message
  if (!accountKeys.some((k) => k.signer && k.pubkey === payer)) return false
  const memos = instructions.filter((ix) => ix.programId === MEMO_PROGRAM)
  if (memos.length !== 1 || memos[0].parsed !== paymentMemo(id)) return false
  return instructions.some((ix) => {
    if (ix.programId !== "11111111111111111111111111111111") return false
    const transfer = ix.parsed as { type?: string; info?: { source: string; destination: string; lamports: number } }
    return transfer?.type === "transfer" && transfer.info?.source === payer &&
      transfer.info.destination === recipient && Number.isSafeInteger(transfer.info.lamports) &&
      BigInt(transfer.info.lamports) === fareLamports
  })
}
