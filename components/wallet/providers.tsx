"use client"

import { AccountProvider } from "./account"
import { useMemo, type ReactNode } from "react"
import { clusterApiUrl } from "@solana/web3.js"
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react"
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui"
import "@solana/wallet-adapter-react-ui/styles.css"

export function SolanaProviders({ children }: { children: ReactNode }) {
  const endpoint = useMemo(() => process.env.NEXT_PUBLIC_SOLANA_RPC || clusterApiUrl("devnet"), [])
  return (
    <ConnectionProvider endpoint={endpoint}>
      {/* wallets=[]: Wallet Standard wallets (Phantom, Solflare, Backpack…) are auto-detected */}
      <WalletProvider wallets={[]} autoConnect>
        <WalletModalProvider><AccountProvider>{children}</AccountProvider></WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  )
}
