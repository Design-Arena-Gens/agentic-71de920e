import './globals.css'
import type { ReactNode } from 'react'

export const metadata = {
  title: 'Forex Agent Optimizer',
  description: 'Optimize forex trading agents for max profit and low drawdown'
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">
        <div className="container mx-auto px-4 py-8">
          {children}
        </div>
      </body>
    </html>
  )
}
