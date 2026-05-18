interface ProgressBarProps {
  total: number
  processed: number
  label?: string
}

export function ProgressBar({ total, processed, label }: ProgressBarProps) {
  const pct = total > 0 ? Math.round((processed / total) * 100) : 0

  return (
    <div className="w-full">
      <div className="flex justify-between text-sm text-gray-500 mb-1">
        <span>{label ?? `Sprawdzanie stron (${processed}/${total})`}</span>
        <span>{pct}%</span>
      </div>
      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
        <div
          className="h-full bg-blue-500 transition-all duration-300 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
