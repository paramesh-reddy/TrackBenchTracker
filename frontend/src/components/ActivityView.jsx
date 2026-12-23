const ACTION_LABELS = {
  created: 'Added',
  updated: 'Updated',
  status_changed: 'Status change',
  deleted: 'Removed',
};

export default function ActivityView({ entries }) {
  return (
    <section className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Activity Log
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Recent equipment additions, edits, and status updates synced across open tabs.
        </p>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
          No activity recorded yet.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <ul className="divide-y divide-slate-100">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    {entry.equipment_name}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                    <span>{ACTION_LABELS[entry.action] || 'Updated'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.details}</span>
                    <span aria-hidden="true">·</span>
                    <span>By {entry.actor}</span>
                  </div>
                </div>
                <time className="text-xs text-slate-400 tabular-nums whitespace-nowrap">
                  {new Date(entry.timestamp).toLocaleString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </time>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
