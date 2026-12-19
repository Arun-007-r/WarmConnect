import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardList,
  Mail,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Shuffle,
  Truck,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS } from '../services/authService';
import { getDashboardStats } from '../services/dashboardService';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(() => getDashboardStats(user));

  const refresh = () => setStats(getDashboardStats(user));

  const { overall, roleStats } = stats;

  const overallCards = [
    { label: 'Total Donations', value: overall.totalDonations, icon: Package },
    { label: 'Total Requests', value: overall.totalRequests, icon: ClipboardList },
    { label: 'Available Donations', value: overall.availableDonations, icon: Package },
    { label: 'Matched Items', value: overall.matchedDonations, icon: Shuffle },
    { label: 'Pending Deliveries', value: overall.pendingDeliveries, icon: Truck },
    { label: 'Completed Deliveries', value: overall.completedDeliveries, icon: CheckCircle2 },
  ];

  let roleCards = [];
  let roleSubtitle = '';
  let roleActions = [];
  if (user?.role === 'donor') {
    roleSubtitle = 'Your active winter-essential donations and allocation progress.';
    roleActions = [
      { to: '/dashboard/donations', label: 'Manage Donations', variant: 'primary' },
      { to: '/dashboard/matches', label: 'View Matches', variant: 'outline' },
    ];
    roleCards = [
      { label: 'My Donations', value: roleStats.myDonations ?? 0, icon: Package },
      { label: 'Available Qty', value: roleStats.availableQuantity ?? 0, icon: Package },
      { label: 'Allocated Qty', value: roleStats.allocatedQuantity ?? 0, icon: Shuffle },
    ];
  } else if (user?.role === 'ngo') {
    roleSubtitle = 'Your submitted aid requests and fulfillment progress.';
    roleActions = [
      { to: '/dashboard/requests', label: 'Manage Aid Requests', variant: 'primary' },
      { to: '/dashboard/matches', label: 'View Matches', variant: 'outline' },
    ];
    roleCards = [
      { label: 'My Requests', value: roleStats.myRequests ?? 0, icon: ClipboardList },
      { label: 'Fulfilled Qty', value: roleStats.fulfilledQuantity ?? 0, icon: CheckCircle2 },
      { label: 'Remaining Qty', value: roleStats.remainingQuantity ?? 0, icon: ClipboardList },
    ];
  } else {
    roleSubtitle = 'Your active pickup queue and completed winter aid deliveries.';
    roleActions = [
      { to: '/dashboard/deliveries', label: 'View Deliveries', variant: 'primary' },
    ];
    roleCards = [
      { label: 'Assigned Deliveries', value: roleStats.assignedDeliveries ?? 0, icon: Truck },
      { label: 'Pending Pickups', value: roleStats.pendingPickups ?? 0, icon: Package },
      {
        label: 'Completed Deliveries',
        value: roleStats.completedDeliveries ?? 0,
        icon: CheckCircle2,
      },
    ];
  }

  const breakdownEntries = Object.entries(roleStats.statusBreakdown || {});

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-navy-900">Welcome, {user?.name}</h2>
          <p className="mt-1 text-sm text-slate-600">{roleSubtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={refresh}>
            <RefreshCw className="h-4 w-4" />
            <span>Refresh Stats</span>
          </Button>
          {roleActions.map((action) => (
            <Link key={action.to} to={action.to}>
              <Button variant={action.variant} size="sm">
                {action.label}
              </Button>
            </Link>
          ))}
        </div>
      </div>

      {/* Role-specific live metrics */}
      <div className="grid gap-4 sm:grid-cols-3">
        {roleCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-600">{card.label}</p>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ice-100 text-navy-800">
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-bold text-navy-900">{card.value}</p>
            </Card>
          );
        })}
      </div>

      {/* Status breakdown for Donor / NGO */}
      {breakdownEntries.length > 0 && (
        <Card>
          <h3 className="mb-3 text-base font-semibold text-navy-900">
            Status Breakdown
          </h3>
          <div className="flex flex-wrap gap-2">
            {breakdownEntries.map(([status, count]) => (
              <Badge key={status} tone="blue">
                {status}: {count}
              </Badge>
            ))}
          </div>
        </Card>
      )}

      {/* Overall Platform Statistics */}
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-navy-900">
            Platform Statistics (Live)
          </h3>
          <Badge tone="green">Real-time Data</Badge>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {overallCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="flex items-center justify-between rounded-lg border border-ice-200 bg-ice-50 px-4 py-3"
              >
                <div>
                  <p className="text-xs font-medium text-slate-600">{card.label}</p>
                  <p className="mt-1 text-2xl font-bold text-navy-900">{card.value}</p>
                </div>
                <Icon className="h-5 w-5 text-navy-700" />
              </div>
            );
          })}
        </div>
      </Card>

      {/* Logged-in user profile card */}
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-navy-900">Your Account Information</h3>
          <Badge tone="blue">{ROLE_LABELS[user?.role] || user?.role}</Badge>
        </div>
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div className="flex items-center gap-2.5 text-slate-700">
            <User className="h-4 w-4 text-navy-700" />
            <div>
              <dt className="text-xs text-slate-500">Name</dt>
              <dd className="font-medium text-navy-900">{user?.name}</dd>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-slate-700">
            <Mail className="h-4 w-4 text-navy-700" />
            <div>
              <dt className="text-xs text-slate-500">Email</dt>
              <dd className="font-medium text-navy-900">{user?.email}</dd>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-slate-700">
            <Phone className="h-4 w-4 text-navy-700" />
            <div>
              <dt className="text-xs text-slate-500">Phone</dt>
              <dd className="font-medium text-navy-900">{user?.phone}</dd>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-slate-700">
            <MapPin className="h-4 w-4 text-navy-700" />
            <div>
              <dt className="text-xs text-slate-500">Location</dt>
              <dd className="font-medium text-navy-900">{user?.location}</dd>
            </div>
          </div>
        </dl>
      </Card>
    </div>
  );
}
