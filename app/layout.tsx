import type React from "react"
import "@/app/globals.css"
import { Inter, Space_Grotesk } from "next/font/google"
import { SmoothScroll } from "@/components/smooth-scroll"
import { ThemeProvider } from "@/components/theme-provider"
import { SolanaProviders } from "@/components/wallet/providers"

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" })
const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display" })

export const metadata = {
  title: "RideX - Book Your Ride",
  description: "Book a ride in minutes. Track your driver in real-time. Arrive safely at your destination.",
    generator: 'v0.dev'
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${display.variable}`}>
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
          <SolanaProviders>
            <SmoothScroll>{children}</SmoothScroll>
          </SolanaProviders>
        </ThemeProvider>
      </body>
    </html>
  )
}



import './globals.css'