import { SearchForm } from './SearchForm'

export default function SearchPage() {
  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Znajdź leady</h1>
          <p className="text-sm text-gray-500 mt-1">Wyszukaj firmy według branży i lokalizacji</p>
        </div>
        <SearchForm />
      </div>
    </main>
  )
}
