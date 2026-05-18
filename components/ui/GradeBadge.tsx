import type { PerformanceGrade } from '@/lib/types/lead'
import { gradeColor, gradeLabel } from '@/lib/utils/grading'

interface GradeBadgeProps {
  grade: PerformanceGrade | null
}

export function GradeBadge({ grade }: GradeBadgeProps) {
  if (!grade) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-500">
        Oczekuje
      </span>
    )
  }

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${gradeColor(grade)}`}>
      <span className="font-bold">{grade}</span>
      <span className="hidden sm:inline">· {gradeLabel(grade)}</span>
    </span>
  )
}
