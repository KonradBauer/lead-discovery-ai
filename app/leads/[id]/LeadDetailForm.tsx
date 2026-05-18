'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import type { Lead, LeadStatus, EmailLog } from '@/lib/types/lead'
import { GradeBadge } from '@/components/ui/GradeBadge'

interface Props {
  lead: Lead
  emailLogs: EmailLog[]
}

type SavePatch = Partial<{
  email: string | null
  notes: string
  status: LeadStatus
  email_generated: string | null
}>

const STATUS_OPTIONS: { value: LeadStatus; label: string }[] = [
  { value: 'new', label: 'Nowy' },
  { value: 'contacted', label: 'Skontaktowany' },
  { value: 'replied', label: 'Odpowiedział' },
  { value: 'won', label: 'Wygrany' },
  { value: 'lost', label: 'Przegrany' },
]

function parseEmailGenerated(raw: string | null): { subject: string; body: string } | null {
  if (!raw) return null
  try {
    const p = JSON.parse(raw) as { subject?: unknown; body?: unknown }
    if (typeof p.subject === 'string' && typeof p.body === 'string') return { subject: p.subject, body: p.body }
    return null
  } catch { return null }
}

export function LeadDetailForm({ lead, emailLogs }: Props) {
  const [email, setEmail] = useState(lead.email ?? '')
  const [notes, setNotes] = useState(lead.notes ?? '')
  const [status, setStatus] = useState<LeadStatus>(lead.status)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const initial = parseEmailGenerated(lead.emailGenerated)
  const [emailSubject, setEmailSubject] = useState(initial?.subject ?? '')
  const [emailBody, setEmailBody] = useState(initial?.body ?? '')
  const [isGenerating, setIsGenerating] = useState(false)
  const [isSending, setIsSending] = useState(false)

  async function save(patch: SavePatch) {
    if (isSaving) return
    setIsSaving(true)
    setSaveError(null)
    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      if (!res.ok) setSaveError('Nie udało się zapisać')
    } finally {
      setIsSaving(false)
    }
  }

  function handleEmailBlur() {
    const normalized = email.trim() || null
    if (normalized !== lead.email) save({ email: normalized })
  }

  function handleNotesBlur() {
    if (notes !== (lead.notes ?? '')) save({ notes })
  }

  async function handleStatusChange(value: LeadStatus) {
    setStatus(value)
    await save({ status: value })
  }

  function handleEmailContentBlur() {
    if (!emailSubject && !emailBody) return
    save({ email_generated: JSON.stringify({ subject: emailSubject, body: emailBody }) })
  }

  async function handleGenerate() {
    setIsGenerating(true)
    try {
      const res = await fetch(`/api/leads/${lead.id}/generate-email`, { method: 'POST' })
      const data = await res.json() as { data?: { subject: string; body: string }; error?: { message: string } }
      if (!res.ok) { toast.error(data.error?.message ?? 'Błąd generowania'); return }
      if (data.data) { setEmailSubject(data.data.subject); setEmailBody(data.data.body) }
    } finally {
      setIsGenerating(false)
    }
  }

  async function handleSend() {
    setIsSending(true)
    try {
      const res = await fetch(`/api/leads/${lead.id}/send-email`, { method: 'POST' })
      const data = await res.json() as { data?: { newStatus: string }; error?: { message: string } }
      if (!res.ok) { toast.error(data.error?.message ?? 'Błąd wysyłania'); return }
      toast.success('Email wysłany!')
      if (data.data?.newStatus === 'contacted') setStatus('contacted')
    } finally {
      setIsSending(false)
    }
  }

  const hasEmail = email.trim().length > 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-gray-900">{lead.name}</h1>
            {lead.address && <p className="text-sm text-gray-500 mt-1">{lead.address}</p>}
            <div className="flex items-center gap-3 mt-2 flex-wrap">
              {lead.website ? (
                <a href={lead.website} target="_blank" rel="noopener noreferrer"
                  className="text-sm text-blue-600 hover:underline truncate">
                  {lead.website}
                </a>
              ) : (
                <span className="text-sm text-gray-400">Brak strony www</span>
              )}
              {lead.phone && <span className="text-sm text-gray-600">{lead.phone}</span>}
            </div>
          </div>
          <div className="shrink-0">
            <GradeBadge grade={lead.performanceGrade} />
            {lead.performanceScore != null && (
              <p className="text-xs text-gray-400 mt-1 text-right">Score: {lead.performanceScore}</p>
            )}
          </div>
        </div>
      </div>

      {/* CRM fields */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">CRM</h2>
          {isSaving && <span className="text-xs text-gray-400">Zapisywanie…</span>}
          {saveError && <span className="text-xs text-red-500">{saveError}</span>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
          <select value={status} onChange={(e) => handleStatusChange(e.target.value as LeadStatus)}
            className="w-full sm:w-auto px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Email kontaktowy</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            onBlur={handleEmailBlur} placeholder="kontakt@firma.pl"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Notatki</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)}
            onBlur={handleNotesBlur} rows={3} placeholder="Wpisz notatki o tej firmie…"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y" />
        </div>
      </div>

      {/* Email pitch */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-gray-900">Email pitch</h2>
          <button onClick={handleGenerate} disabled={isGenerating}
            className="px-4 py-1.5 text-sm bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg transition-colors">
            {isGenerating ? 'Generowanie…' : emailSubject ? 'Generuj ponownie' : 'Generuj pitch'}
          </button>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Temat</label>
          <input type="text" value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)}
            onBlur={handleEmailContentBlur} placeholder="Temat emaila…"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Treść</label>
          <textarea value={emailBody} onChange={(e) => setEmailBody(e.target.value)}
            onBlur={handleEmailContentBlur} rows={6} placeholder="Treść emaila…"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y" />
        </div>
        <div className="relative group inline-block w-full sm:w-auto">
          <button onClick={handleSend} disabled={!hasEmail || isSending}
            className="w-full sm:w-auto px-5 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors">
            {isSending ? 'Wysyłanie…' : 'Wyślij email'}
          </button>
          {!hasEmail && (
            <div className="absolute bottom-full left-0 mb-2 px-2 py-1 bg-gray-800 text-white text-xs rounded whitespace-nowrap pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity">
              Wpisz email kontaktowy
            </div>
          )}
        </div>
      </div>

      {/* Email history */}
      {emailLogs.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="font-semibold text-gray-900 mb-4">Historia wysłanych emaili</h2>
          <ul className="space-y-3">
            {emailLogs.map(log => (
              <li key={log.id} className="border border-gray-100 rounded-lg p-3">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <p className="text-sm font-medium text-gray-900 truncate">{log.subject ?? '(bez tematu)'}</p>
                  <time className="text-xs text-gray-400 shrink-0">
                    {new Date(log.sentAt).toLocaleDateString('pl-PL')}
                  </time>
                </div>
                {log.recipientEmail && <p className="text-xs text-gray-500">Do: {log.recipientEmail}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
