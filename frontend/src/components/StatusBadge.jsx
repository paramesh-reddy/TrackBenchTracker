import { Archive, CheckCircle2, Clock3, Wrench } from 'lucide-react';

const STATUS_STYLE = {
  Available: { color: 'text-emerald-700', icon: CheckCircle2 },
  'In Use': { color: 'text-blue-700', icon: Clock3 },
  Maintenance: { color: 'text-amber-700', icon: Wrench },
  Retired: { color: 'text-slate-500', icon: Archive },
};

export default function StatusBadge({ status }) {
  const config = STATUS_STYLE[status] || STATUS_STYLE.Available;
  const Icon = config.icon;

  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap ${config.color}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
