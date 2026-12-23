import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

const TYPES = [
  'Oscilloscope',
  'Laptop',
  'Power Supply',
  '3D Printer',
  'Multimeter',
  'Camera Kit',
  'Network Switch',
  'Projector',
  'Server',
  'Other',
];
const STATUSES = ['Available', 'In Use', 'Maintenance', 'Retired'];

export default function EquipmentForm({ isOpen, editingItem, onClose, onSubmit }) {
  const [name, setName] = useState('');
  const [type, setType] = useState(TYPES[0]);
  const [customType, setCustomType] = useState('');
  const [status, setStatus] = useState('Available');
  const [assetCode, setAssetCode] = useState('');
  const [location, setLocation] = useState('Main Lab');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingItem) {
      setName(editingItem.name);
      if (TYPES.includes(editingItem.type)) {
        setType(editingItem.type);
        setCustomType('');
      } else {
        setType('Other');
        setCustomType(editingItem.type);
      }
      setStatus(editingItem.status);
      setAssetCode(editingItem.asset_code || '');
      setLocation(editingItem.location || 'Main Lab');
      setNotes(editingItem.notes || '');
    } else {
      setName('');
      setType(TYPES[0]);
      setCustomType('');
      setStatus('Available');
      setAssetCode('');
      setLocation('Main Lab');
      setNotes('');
    }
    setError('');
  }, [isOpen, editingItem]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const resolvedType = type === 'Other' ? customType.trim() : type;
    if (!resolvedType) {
      setError('Please enter an equipment type.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        type: resolvedType,
        status,
        asset_code: assetCode.trim() || null,
        location: location.trim() || 'Main Lab',
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save equipment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            {editingItem ? 'Edit Equipment' : 'Add Equipment'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="eq-name" className="block text-sm font-medium text-slate-700">
              Equipment Name
            </label>
            <input
              id="eq-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Tektronix Oscilloscope"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="eq-type" className="block text-sm font-medium text-slate-700">
                Type
              </label>
              <select
                id="eq-type"
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              >
                {TYPES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="eq-status" className="block text-sm font-medium text-slate-700">
                Status
              </label>
              <select
                id="eq-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              >
                {STATUSES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {type === 'Other' && (
            <div>
              <label htmlFor="eq-custom-type" className="block text-sm font-medium text-slate-700">
                Custom Type
              </label>
              <input
                id="eq-custom-type"
                type="text"
                required
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
                placeholder="e.g. Soldering Station"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="eq-code" className="block text-sm font-medium text-slate-700">
                Asset ID <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="eq-code"
                type="text"
                value={assetCode}
                onChange={(e) => setAssetCode(e.target.value)}
                placeholder="Auto-generated if empty"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
            <div>
              <label htmlFor="eq-location" className="block text-sm font-medium text-slate-700">
                Location
              </label>
              <input
                id="eq-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
          </div>

          <div>
            <label htmlFor="eq-notes" className="block text-sm font-medium text-slate-700">
              Notes <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="eq-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1.5 w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : editingItem ? 'Save Changes' : 'Add Equipment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
