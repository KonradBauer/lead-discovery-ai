'use client'

import { useEffect, useState } from 'react'
import type { PerformanceGrade } from '@/lib/types/lead'
import { LeadCard, type LeadCardData } from '@/components/ui/LeadCard'
import { ProgressBar } from '@/components/ui/ProgressBar'

interface Props {
  searchId: string
  initialCount: number
}

interface SseProgress {
  total: number
  processed: number
}

type SseResult = {
  id: string
  grade: PerformanceGrade
  score: number | null
  cached?: boolean
}

export function SearchResults({ searchId, initialCount }: Props) {
  const [leads, setLeads] = useState<LeadCardData[]>([])
  const [progress, setProgress] = useState<SseProgress>({ total: initialCount, processed: 0 })
  const [isLoadingLeads, setIsLoadingLeads] = useState(true)
  const [isChecking, setIsChecking] = useState(false)
  const [isDone, setIsDone] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadLeads() {
      try {
        const res = await fetch(`/api/leads?searchId=${encodeURIComponent(searchId)}&page=1`)
        if (cancelled) return
        const json = await res.json() as {
          data?: { leads: Array<{
            id: string; name: string; website: string | null
            address: string | null; phone: string | null; city: string | null
            category: string | null; status: string; performanceGrade: PerformanceGrade | null
          }> }
        }
        if (cancelled) return

        const mapped: LeadCardData[] = (json.data?.leads ?? []).map(l => ({
          id: l.id,
          name: l.name,
          website: l.website,
          address: l.address,
          phone: l.phone,
          city: l.city,
          category: l.category,
          status: l.status,
          grade: l.performanceGrade,
        }))
        setLeads(mapped)
      } finally {
        if (!cancelled) setIsLoadingLeads(false)
      }
    }

    loadLeads()
    return () => { cancelled = true }
  }, [searchId])

  useEffect(() => {
    if (isLoadingLeads) return

    setIsChecking(true)
    const es = new EventSource(`/api/leads/check-quality?searchId=${encodeURIComponent(searchId)}`)

    es.addEventListener('progress', (e) => {
      const data = JSON.parse(e.data) as SseProgress
      setProgress(data)
    })

    es.addEventListener('result', (e) => {
      const data = JSON.parse(e.data) as SseResult
      setLeads(prev => prev.map(l => l.id === data.id ? { ...l, grade: data.grade } : l))
    })

    es.addEventListener('done', () => {
      setIsChecking(false)
      setIsDone(true)
      es.close()
    })

    es.addEventListener('error', () => {
      setIsChecking(false)
      es.close()
    })

    return () => es.close()
  }, [searchId, isLoadingLeads])

  if (isLoadingLeads) {
    return (
      <div className="text-sm text-gray-500 py-4">Ładowanie wyników…</div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-600">
          Znaleziono <span className="font-semibold">{leads.length}</span> firm
          {isDone && <span className="text-green-600 ml-2">✓ Sprawdzono</span>}
        </p>
      </div>

      {isChecking && (
        <ProgressBar total={progress.total} processed={progress.processed} />
      )}

      {leads.length === 0 ? (
        <p className="text-sm text-gray-500 py-8 text-center">Brak wyników dla podanych kryteriów</p>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {leads.map(lead => (
            <LeadCard key={lead.id} lead={lead} />
          ))}
        </div>
      )}
    </div>
  )
}
