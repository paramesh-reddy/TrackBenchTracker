import { Pencil, Trash2 } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';

const STATUSES = ['Available', 'In Use', 'Maintenance', 'Retired'];

function formatUpdatedAt(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function EquipmentTable({
  items,
  loading,
  hasActiveFilter,
  isAuthenticated,
  recentlyUpdatedId,
  onStatusChange,
  onEdit,
  onDelete,
  onAddFirst,
  onResetFilters,
}) {
  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading equipment...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
        <h3 className="font-display text-base font-semibold text-slate-900">
          {hasActiveFilter ? 'No matching equipment' : 'No equipment added yet'}
        </h3>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-500">
          {hasActiveFilter
            ? 'Try adjusting your search or resetting the status filter.'
            : 'Add your first item to start tracking status updates across connected browser tabs.'}
        </p>
        <div className="mt-5">
          {hasActiveFilter ? (
            <button
              type="button"
              onClick={onResetFilters}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Reset filters
            </button>
          ) : (
            <button
              type="button"
              onClick={onAddFirst}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 cursor-pointer"
            >
              Add First Equipment
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[740px] border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <th className="py-3 pl-5 pr-3">Asset ID</th>
              <th className="px-3 py-3">Equipment</th>
              <th className="px-3 py-3">Type</th>
              <th className="px-3 py-3">Location</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3 text-right">Updated</th>
              <th className="py-3 pl-3 pr-5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {items.map((item) => (
              <tr
                key={item.id}
                className={`transition-colors duration-300 ${
                  recentlyUpdatedId === item.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <td className="py-3.5 pl-5 pr-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                  {item.asset_code}
                </td>
                <td className="px-3 py-3.5">
                  <div className="font-medium text-slate-900">{item.name}</div>
                  {item.notes && (
                    <div className="max-w-xs truncate text-xs text-slate-500">{item.notes}</div>
                  )}
                </td>
                <td className="px-3 py-3.5 text-slate-600 whitespace-nowrap">{item.type}</td>
                <td className="px-3 py-3.5 text-slate-600 whitespace-nowrap">{item.location}</td>
                <td className="px-3 py-3.5 whitespace-nowrap">
                  {isAuthenticated ? (
                    <div className="inline-flex items-center gap-2">
                      <StatusBadge status={item.status} />
                      <select
                        aria-label={`Change status for ${item.name}`}
                        value={item.status}
                        onChange={(e) => onStatusChange(item, e.target.value)}
                        className="rounded border border-slate-200 bg-white px-1.5 py-1 text-xs text-slate-600 hover:border-slate-300 focus:border-blue-700 focus:outline-none cursor-pointer"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <StatusBadge status={item.status} />
                  )}
                </td>
                <td className="px-3 py-3.5 text-right text-xs text-slate-500 tabular-nums whitespace-nowrap">
                  {formatUpdatedAt(item.updated_at)}
                </td>
                <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onEdit(item)}
                    aria-label={`Edit ${item.name}`}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item)}
                    aria-label={`Delete ${item.name}`}
                    className="ml-1 rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
