'use client'

import { FormEvent, useState } from 'react'
import { SearchResults } from './SearchResults'

type SearchState =
  | { status: 'idle' }
  | { status: 'searching' }
  | { status: 'results'; searchId: string; count: number }
  | { status: 'error'; message: string }

export function SearchForm() {
  const [query, setQuery] = useState('')
  const [location, setLocation] = useState('')
  const [state, setState] = useState<SearchState>({ status: 'idle' })

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setState({ status: 'searching' })

    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, location }),
      })

      const data = await res.json() as {
        data?: { searchId: string; count: number }
        error?: { message: string }
      }

      if (!res.ok || data.error) {
        setState({ status: 'error', message: data.error?.message ?? 'Błąd wyszukiwania' })
        return
      }

      setState({ status: 'results', searchId: data.data!.searchId, count: data.data!.count })
    } catch {
      setState({ status: 'error', message: 'Błąd połączenia z serwerem' })
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="query" className="block text-sm font-medium text-gray-700 mb-1">
              Branża
            </label>
            <input
              id="query"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="np. elektryk, hydraulik, fryzjer"
              required
              minLength={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div>
            <label htmlFor="location" className="block text-sm font-medium text-gray-700 mb-1">
              Miasto
            </label>
            <input
              id="location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="np. Warszawa, Kraków"
              required
              minLength={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        {state.status === 'error' && (
          <p role="alert" className="text-sm text-red-600">{state.message}</p>
        )}

        <button
          type="submit"
          disabled={state.status === 'searching'}
          className="w-full sm:w-auto px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
        >
          {state.status === 'searching' ? 'Wyszukiwanie…' : 'Szukaj firm'}
        </button>
      </form>

      {state.status === 'results' && (
        <SearchResults searchId={state.searchId} initialCount={state.count} />
      )}
    </div>
  )
}
