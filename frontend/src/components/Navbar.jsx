export default function Navbar({
  activeTab,
  onTabChange,
  onAddEquipment,
  user,
  onSignInClick,
  onSignOut,
}) {
  const navItems = [
    { id: 'inventory', label: 'Inventory' },
    { id: 'activity', label: 'Activity' },
  ];

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onTabChange('inventory')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          TrackBench
        </button>

        <nav className="flex items-center gap-6" aria-label="Main navigation">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    className="absolute inset-x-0 -bottom-[19px] h-0.5 bg-blue-700"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-4 shrink-0">
          {user ? (
            <div className="hidden items-center gap-3 text-sm sm:flex">
              <span className="text-slate-600 whitespace-nowrap">{user.name}</span>
              <button
                type="button"
                onClick={onSignOut}
                className="text-slate-500 hover:text-slate-900 whitespace-nowrap cursor-pointer"
              >
                Sign out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignInClick}
              className="hidden text-sm font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer sm:inline"
            >
              Sign in
            </button>
          )}

          <button
            type="button"
            onClick={onAddEquipment}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Add Equipment
          </button>
        </div>
      </div>
    </header>
  );
}
