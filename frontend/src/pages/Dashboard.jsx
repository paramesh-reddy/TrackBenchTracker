import { useCallback, useEffect, useRef, useState } from 'react';
import ActivityView from '../components/ActivityView.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import EquipmentForm from '../components/EquipmentForm.jsx';
import EquipmentTable from '../components/EquipmentTable.jsx';
import FilterBar from '../components/FilterBar.jsx';
import Navbar from '../components/Navbar.jsx';
import {
  createEquipment,
  deleteEquipment,
  fetchActivity,
  fetchEquipment,
  updateEquipment,
  updateEquipmentStatus,
} from '../services/api.js';
import { connectEquipmentSocket } from '../services/websocket.js';

const EMPTY_COUNTS = { total: 0, available: 0, in_use: 0, maintenance: 0, retired: 0 };

export default function Dashboard({ token, user, onRequestLogin, onSignOut }) {
  const [activeTab, setActiveTab] = useState('inventory');
  const [items, setItems] = useState([]);
  const [activity, setActivity] = useState([]);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [wsStatus, setWsStatus] = useState('reconnecting');
  const [connectedTabs, setConnectedTabs] = useState(1);
  const [notice, setNotice] = useState('');
  const [recentlyUpdatedId, setRecentlyUpdatedId] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const filterRef = useRef({ search: '', status: 'All' });
  filterRef.current = { search, status: statusFilter };

  const flashRow = useCallback((id) => {
    setRecentlyUpdatedId(id);
    window.setTimeout(() => {
      setRecentlyUpdatedId((current) => (current === id ? null : current));
    }, 1800);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const data = await fetchEquipment(filterRef.current);
      setItems(data.items);
      setCounts(data.counts);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load equipment.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadActivity = useCallback(async () => {
    try {
      const data = await fetchActivity();
      setActivity(data.items || []);
    } catch {
      // Keep UI usable if the activity endpoint is unavailable
    }
  }, []);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  useEffect(() => {
    const timer = window.setTimeout(loadData, 150);
    return () => window.clearTimeout(timer);
  }, [search, statusFilter, loadData]);

  useEffect(() => {
    const disconnect = connectEquipmentSocket({
      onStatusChange: setWsStatus,
      onReconnect: () => {
        loadData();
        loadActivity();
      },
      onEvent: (event) => {
        if (event.type === 'connection:ready' || event.type === 'presence:count') {
          setConnectedTabs(event.clientCount);
        } else if (event.type === 'equipment:created') {
          setCounts(event.counts);
          setNotice(`${event.actor} added ${event.item.name}`);
          flashRow(event.item.id);
          loadData();
        } else if (event.type === 'equipment:updated') {
          setCounts(event.counts);
          setNotice(
            event.previousStatus
              ? `${event.item.name} changed from ${event.previousStatus} to ${event.item.status}`
              : `${event.item.name} was updated`
          );
          flashRow(event.item.id);
          loadData();
        } else if (event.type === 'equipment:deleted') {
          setCounts(event.counts);
          setNotice(`${event.actor} deleted ${event.name}`);
          setItems((prev) => prev.filter((item) => item.id !== event.id));
        } else if (event.type === 'activity:added' && event.entry) {
          setActivity((prev) => {
            if (prev.some((row) => row.id === event.entry.id)) return prev;
            return [event.entry, ...prev].slice(0, 50);
          });
        }
      },
    });
    return disconnect;
  }, [flashRow, loadActivity, loadData]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const requireAuth = (action) => {
    if (token && user) {
      action();
    } else {
      onRequestLogin();
    }
  };

  const handleSave = async (payload) => {
    if (editingItem) {
      await updateEquipment(editingItem.id, payload, token);
    } else {
      await createEquipment(payload, token);
    }
    await loadData();
  };

  const handleStatusChange = async (item, status) => {
    try {
      await updateEquipmentStatus(item.id, status, token);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (item) => {
    try {
      await deleteEquipment(item.id, token);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const hasActiveFilter = search.trim() !== '' || statusFilter !== 'All';

  const summaryStats = [
    { label: 'Total Equipment', value: counts.total, filter: 'All', color: 'text-slate-900' },
    { label: 'Available', value: counts.available, filter: 'Available', color: 'text-emerald-700' },
    { label: 'In Use', value: counts.in_use, filter: 'In Use', color: 'text-blue-700' },
    { label: 'Maintenance', value: counts.maintenance, filter: 'Maintenance', color: 'text-amber-700' },
  ];

  const handleOpenAdd = () =>
    requireAuth(() => {
      setEditingItem(null);
      setFormOpen(true);
    });

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('All');
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        user={user}
        onSignInClick={onRequestLogin}
        onSignOut={onSignOut}
        onAddEquipment={handleOpenAdd}
      />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {activeTab === 'inventory' ? (
          <>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                  Equipment Inventory
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Changes sync automatically across open browser tabs via WebSockets.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                <span
                  className={`h-2 w-2 rounded-full ${
                    wsStatus === 'connected' ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                  aria-hidden="true"
                />
                {wsStatus === 'connected'
                  ? `Live sync (${connectedTabs} ${connectedTabs === 1 ? 'tab' : 'tabs'})`
                  : 'Reconnecting...'}
              </span>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-4">
              {summaryStats.map((stat) => (
                <button
                  key={stat.label}
                  type="button"
                  onClick={() => setStatusFilter(stat.filter)}
                  className={`px-5 py-4 text-left transition-colors cursor-pointer ${
                    statusFilter === stat.filter ? 'bg-slate-50' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-medium text-slate-500">{stat.label}</div>
                  <div className={`mt-1.5 font-display text-2xl font-bold tabular-nums ${stat.color}`}>
                    {stat.value}
                  </div>
                </button>
              ))}
            </div>

            <FilterBar
              search={search}
              onSearchChange={setSearch}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onReset={handleResetFilters}
            />

            <EquipmentTable
              items={items}
              loading={loading}
              hasActiveFilter={hasActiveFilter}
              isAuthenticated={Boolean(token && user)}
              recentlyUpdatedId={recentlyUpdatedId}
              onStatusChange={handleStatusChange}
              onEdit={(item) =>
                requireAuth(() => {
                  setEditingItem(item);
                  setFormOpen(true);
                })
              }
              onDelete={(item) => requireAuth(() => setDeleteTarget(item))}
              onAddFirst={handleOpenAdd}
              onResetFilters={handleResetFilters}
            />
          </>
        ) : (
          <ActivityView entries={activity} />
        )}
      </main>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-40 rounded-lg bg-slate-900 px-4 py-2.5 text-sm text-white shadow-lg"
        >
          {notice}
        </div>
      )}

      <EquipmentForm
        isOpen={formOpen}
        editingItem={editingItem}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSave}
      />

      <ConfirmDialog
        item={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
