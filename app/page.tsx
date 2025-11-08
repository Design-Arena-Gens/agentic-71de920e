"use client"

import { useEffect, useMemo, useState } from 'react'
import { parseCsvToCandles } from '@/lib/core/parser'
import { runGridSearch } from '@/lib/core/optimizer'
import { smaCrossoverStrategy, type SmaParams } from '@/lib/strategies/smaCrossover'
import { BacktestResult } from '@/lib/core/types'

const sampleUrl = '/sample/eurusd_sample_h1.csv'

export default function Page() {
  const [candles, setCandles] = useState([] as ReturnType<typeof parseCsvToCandles>)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<BacktestResult | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      const res = await fetch(sampleUrl)
      const text = await res.text()
      const parsed = parseCsvToCandles(text)
      setCandles(parsed)
    }
    load()
  }, [])

  const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileError(null)
    const text = await file.text()
    try {
      const parsed = parseCsvToCandles(text)
      setCandles(parsed)
    } catch (err) {
      setFileError('Invalid CSV. Expect columns: timestamp,open,high,low,close')
    }
  }

  const onOptimize = async () => {
    setLoading(true)
    setResult(null)
    try {
      const paramSpace: Record<keyof SmaParams, number[]> = {
        shortPeriod: [5, 8, 10, 12],
        longPeriod: [20, 30, 40, 50],
        stopLossPct: [0.002, 0.004, 0.006],
        takeProfitPct: [0.004, 0.008, 0.012]
      }
      const best = runGridSearch({
        candles,
        strategy: smaCrossoverStrategy,
        paramSpace,
        initialBalance: 10000,
        riskPerTrade: 0.01,
        objective: 'profit_minus_dd_penalty',
        ddPenalty: 0.6
      })
      setResult(best)
    } finally {
      setLoading(false)
    }
  }

  const equityPoints = useMemo(() => {
    if (!result) return [] as { x: number; y: number }[]
    return result.equityCurve.map((y, i) => ({ x: i, y }))
  }, [result])

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Forex Agent Optimizer</h1>
        <p className="text-slate-400">Upload OHLC CSV or use sample data. Optimize SMA crossover for high profit and minimal drawdown.</p>
      </header>

      <section className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-4">
          <div className="rounded-lg border border-slate-800 p-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold">Data</h2>
                <p className="text-sm text-slate-400">Rows: {candles.length}</p>
              </div>
              <label className="inline-flex items-center gap-3 text-sm cursor-pointer bg-slate-800 hover:bg-slate-700 px-3 py-2 rounded-md">
                <input type="file" accept=".csv" className="hidden" onChange={onUpload} />
                <span>Upload CSV</span>
              </label>
            </div>
            {fileError && <p className="text-red-400 mt-2 text-sm">{fileError}</p>}
          </div>

          <div className="rounded-lg border border-slate-800 p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Optimize</h2>
              <button disabled={loading || candles.length === 0} onClick={onOptimize} className="text-sm bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-3 py-2 rounded-md">
                {loading ? 'Optimizing?' : 'Run Optimization'}
              </button>
            </div>
            <p className="text-sm text-slate-400 mt-2">Objective: maximize profit ? 0.6 ? max drawdown.</p>
          </div>

          {result && (
            <div className="rounded-lg border border-slate-800 p-4 space-y-4">
              <h2 className="font-semibold">Results</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
                <Metric label="Total Return" value={(result.metrics.totalReturnPct * 100).toFixed(2) + '%'} />
                <Metric label="Max Drawdown" value={(result.metrics.maxDrawdownPct * 100).toFixed(2) + '%'} />
                <Metric label="Sharpe" value={result.metrics.sharpe.toFixed(2)} />
                <Metric label="Win Rate" value={(result.metrics.winRate * 100).toFixed(1) + '%'} />
                <Metric label="Profit Factor" value={result.metrics.profitFactor.toFixed(2)} />
                <Metric label="Trades" value={String(result.trades.length)} />
              </div>

              <div className="h-56 w-full">
                <MiniChart points={equityPoints} />
              </div>

              <div className="text-xs text-slate-400">
                <p>Params: short {result.params.shortPeriod}, long {result.params.longPeriod}, SL {(result.params.stopLossPct*100).toFixed(1)}%, TP {(result.params.takeProfitPct*100).toFixed(1)}%</p>
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-lg border border-slate-800 p-4 space-y-2">
            <h3 className="font-semibold">CSV format</h3>
            <p className="text-sm text-slate-400">Columns: timestamp,open,high,low,close</p>
            <p className="text-xs text-slate-500">timestamp in ISO or ms epoch, prices in decimal.</p>
            <a href={sampleUrl} className="text-emerald-400 text-sm underline">Download sample</a>
          </div>
        </aside>
      </section>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-slate-900/60 border border-slate-800 p-3">
      <div className="text-slate-400 text-[11px] uppercase tracking-wide">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  )
}

function MiniChart({ points }: { points: { x: number; y: number }[] }) {
  const [minY, maxY] = useMemo(() => {
    if (points.length === 0) return [0, 1]
    let min = points[0].y
    let max = points[0].y
    for (const p of points) { if (p.y < min) min = p.y; if (p.y > max) max = p.y }
    return [min, max]
  }, [points])

  const path = useMemo(() => {
    if (points.length === 0) return ''
    const w = 800
    const h = 220
    const xScale = (i: number) => (i / Math.max(1, points.length - 1)) * w
    const yScale = (v: number) => h - ((v - minY) / Math.max(1e-9, maxY - minY)) * h
    return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(p.x).toFixed(2)} ${yScale(p.y).toFixed(2)}`).join(' ')
  }, [points, minY, maxY])

  return (
    <svg viewBox="0 0 800 220" className="w-full h-full">
      <rect x="0" y="0" width="800" height="220" fill="#0b1220" />
      <path d={path} fill="none" stroke="#10b981" strokeWidth="2" />
    </svg>
  )}
}
