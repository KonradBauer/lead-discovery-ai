import type { PerformanceGrade } from '@/lib/types/lead'

export function gradeFromScore(score: number | null, hasWebsite: boolean): PerformanceGrade {
  if (!hasWebsite) return 'N/A'
  if (score === null) return 'error'
  if (score >= 90) return 'A'
  if (score >= 70) return 'B'
  if (score >= 50) return 'C'
  return 'F'
}

export function gradeLabel(grade: PerformanceGrade): string {
  const labels: Record<PerformanceGrade, string> = {
    A: 'Doskonała',
    B: 'Dobra',
    C: 'Przeciętna',
    F: 'Słaba',
    'N/A': 'Brak strony',
    error: 'Błąd sprawdzania',
  }
  return labels[grade]
}

export function gradeColor(grade: PerformanceGrade): string {
  const colors: Record<PerformanceGrade, string> = {
    A: 'bg-green-100 text-green-800',
    B: 'bg-blue-100 text-blue-800',
    C: 'bg-yellow-100 text-yellow-800',
    F: 'bg-red-100 text-red-800',
    'N/A': 'bg-gray-100 text-gray-600',
    error: 'bg-orange-100 text-orange-700',
  }
  return colors[grade]
}
