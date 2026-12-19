import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Shuffle,
  Snowflake,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS } from '../services/authService';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';

const SIDEBAR_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true, roles: ['donor', 'ngo', 'volunteer'] },
  { to: '/dashboard/donations', label: 'Donations', icon: Package, roles: ['donor'] },
  { to: '/dashboard/requests', label: 'Aid Requests', icon: ClipboardList, roles: ['ngo'] },
  { to: '/dashboard/matches', label: 'Smart Matches', icon: Shuffle, roles: ['donor', 'ngo'] },
  { to: '/dashboard/deliveries', label: 'Deliveries', icon: Truck, roles: ['volunteer'] },
];

/**
 * Responsive dashboard shell with role-filtered navigation and user profile summary.
 */
export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, authMode, logout } = useAuth();
  const navigate = useNavigate();

  const visibleItems = SIDEBAR_ITEMS.filter((item) => item.roles.includes(user?.role));

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItemClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
      isActive ? 'bg-navy-800 text-white' : 'text-navy-800 hover:bg-ice-100'
    }`;

  return (
    <div className="flex min-h-screen bg-ice-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-navy-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-ice-200 bg-white lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-ice-200 px-4">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold text-navy-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-800 text-white">
              <Snowflake className="h-4 w-4" />
            </span>
            <span>WarmConnect</span>
          </Link>
          <button
            type="button"
            className="rounded-lg p-1.5 text-navy-800 hover:bg-ice-100 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-4" aria-label="Dashboard navigation">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={navItemClass}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-ice-200 p-4">
          <div>
            <p className="truncate text-sm font-semibold text-navy-900">{user?.name}</p>
            <p className="truncate text-xs text-slate-500">{user?.email}</p>
            <div className="mt-2 flex items-center gap-2">
              <Badge tone="blue">{ROLE_LABELS[user?.role] || user?.role}</Badge>
            </div>
          </div>
          <Button variant="outline" size="sm" className="w-full" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </Button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-ice-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-lg p-2 text-navy-800 hover:bg-ice-100 lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-base font-semibold text-navy-900 sm:text-lg">
              {ROLE_LABELS[user?.role] || 'User'} Dashboard
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <Badge tone={authMode === 'local' ? 'amber' : 'green'}>
              {authMode === 'local' ? 'Local Dev Auth' : 'Cognito Auth'}
            </Badge>
            <Link
              to="/"
              className="hidden text-sm font-medium text-navy-700 hover:underline sm:inline"
            >
              Home
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
