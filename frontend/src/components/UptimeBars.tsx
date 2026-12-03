// A row of small bars, one per recent check: green = up, red = down (like status.github.com).
export default function UptimeBars({ history, total = 60 }: { history: Array<{ isUp: boolean; checkedAt: string }>; total?: number }) {
  const empty = Math.max(0, total - history.length);
  return (
    <div className="flex h-8 items-stretch gap-[2px]">
      {Array.from({ length: empty }).map((_, i) => (
        <span key={`empty-${i}`} className="flex-1 rounded-sm bg-slate-200" />
      ))}
      {history.map((check) => (
        <span
          key={check.checkedAt}
          title={`${new Date(check.checkedAt).toLocaleString()}: ${check.isUp ? "Up" : "Down"}`}
          className={`flex-1 rounded-sm ${check.isUp ? "bg-emerald-500" : "bg-red-500"}`}
        />
      ))}
    </div>
  );
}
