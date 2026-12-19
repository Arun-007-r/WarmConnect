import { useState } from 'react';
import { CheckCircle2, MapPin, Phone, RefreshCw, Truck, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  acceptDelivery,
  advanceDeliveryStatus,
  getDeliveriesForVolunteer,
  getNextDeliveryStatus,
  rejectDelivery,
} from '../services/deliveryService';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';

const STATUS_TONES = {
  'Pending Assignment': 'amber',
  Assigned: 'blue',
  'Pickup Scheduled': 'blue',
  'Picked Up': 'blue',
  Delivered: 'green',
};

export default function DeliveriesPage() {
  const { user, authMode } = useAuth();
  const [data, setData] = useState(() => getDeliveriesForVolunteer(user.userId));
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const refresh = () => setData(getDeliveriesForVolunteer(user.userId));

  const handleAccept = (matchId) => {
    setError('');
    setFeedback('');
    try {
      acceptDelivery(matchId, user);
      setFeedback('Assignment accepted. Contact details are now unlocked below.');
      refresh();
    } catch (err) {
      setError(err.message || 'Unable to accept assignment.');
    }
  };

  const handleReject = (matchId) => {
    setError('');
    setFeedback('');
    try {
      rejectDelivery(matchId, user.userId);
      setFeedback('Assignment declined and removed from your queue.');
      refresh();
    } catch (err) {
      setError(err.message || 'Unable to decline assignment.');
    }
  };

  const handleAdvance = (match) => {
    const next = getNextDeliveryStatus(match.deliveryStatus);
    if (!next) return;
    setError('');
    setFeedback('');
    try {
      advanceDeliveryStatus(match.matchId, user.userId, next);
      setFeedback(`Delivery status updated to "${next}".`);
      refresh();
    } catch (err) {
      setError(err.message || 'Unable to update delivery status.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-navy-900">Volunteer Deliveries</h2>
          <p className="text-sm text-slate-600">
            Accept pickup assignments, collect winter aid, and complete deliveries.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {authMode === 'local' && (
            <Badge tone="amber">Local Storage (AWS in Phase 8)</Badge>
          )}
          <Button variant="outline" size="sm" onClick={refresh}>
            <RefreshCw className="h-4 w-4" />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {feedback}
        </div>
      )}

      {/* Available Assignments */}
      <Card>
        <h3 className="mb-4 text-lg font-semibold text-navy-900">
          Available Assignments ({data.available.length})
        </h3>
        {data.available.length === 0 ? (
          <div className="rounded-lg border border-dashed border-ice-300 bg-ice-50 px-4 py-8 text-center text-sm text-slate-600">
            No unassigned delivery requests available right now.
          </div>
        ) : (
          <div className="divide-y divide-ice-100">
            {data.available.map((item) => (
              <div
                key={item.matchId}
                className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-semibold text-navy-900">
                      {item.allocatedQuantity} × {item.category}
                    </h4>
                    <Badge tone="amber">Pending Assignment</Badge>
                    <Badge tone="blue">Match Score: {item.matchScore}/100</Badge>
                  </div>
                  <p className="flex items-center gap-1.5 text-sm text-slate-700">
                    <MapPin className="h-4 w-4 text-navy-700" />
                    <span>
                      {item.pickupLocation} → {item.requestLocation}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Donor and NGO contact details are hidden until you accept.
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button size="sm" onClick={() => handleAccept(item.matchId)}>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Accept</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleReject(item.matchId)}
                  >
                    <XCircle className="h-4 w-4" />
                    <span>Decline</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Assigned Active Deliveries */}
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <Truck className="h-5 w-5 text-navy-800" />
          <h3 className="text-lg font-semibold text-navy-900">
            My Active Deliveries ({data.assigned.length})
          </h3>
        </div>
        {data.assigned.length === 0 ? (
          <div className="rounded-lg border border-dashed border-ice-300 bg-ice-50 px-4 py-8 text-center text-sm text-slate-600">
            You have no active deliveries. Accept an assignment above to get started.
          </div>
        ) : (
          <div className="divide-y divide-ice-100">
            {data.assigned.map((item) => {
              const nextStatus = getNextDeliveryStatus(item.deliveryStatus);
              return (
                <div
                  key={item.matchId}
                  className="flex flex-col justify-between gap-4 py-4 lg:flex-row lg:items-center"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-semibold text-navy-900">
                        {item.allocatedQuantity} × {item.category}
                      </h4>
                      <Badge tone={STATUS_TONES[item.deliveryStatus] || 'blue'}>
                        {item.deliveryStatus}
                      </Badge>
                    </div>
                    <p className="text-sm text-slate-700">
                      <strong>Pickup:</strong> {item.pickupLocation} &nbsp;→&nbsp;{' '}
                      <strong>Deliver to:</strong> {item.requestLocation}
                    </p>
                    <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                      <span className="flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5 text-navy-700" />
                        <strong>Donor:</strong> {item.donorName || 'Donor'} (
                        {item.donorPhone || 'N/A'})
                      </span>
                      <span className="flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5 text-navy-700" />
                        <strong>NGO / Recipient:</strong>{' '}
                        {item.requesterName || 'Recipient'} (
                        {item.requesterPhone || 'N/A'})
                      </span>
                    </div>
                  </div>
                  {nextStatus && (
                    <Button
                      size="sm"
                      onClick={() => handleAdvance(item)}
                      className="shrink-0"
                    >
                      Mark as {nextStatus}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Completed Deliveries */}
      <Card>
        <h3 className="mb-4 text-lg font-semibold text-navy-900">
          Completed Deliveries ({data.completed.length})
        </h3>
        {data.completed.length === 0 ? (
          <div className="rounded-lg border border-dashed border-ice-300 bg-ice-50 px-4 py-8 text-center text-sm text-slate-600">
            No completed deliveries yet.
          </div>
        ) : (
          <div className="divide-y divide-ice-100">
            {data.completed.map((item) => (
              <div
                key={item.matchId}
                className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-medium text-navy-900">
                    {item.allocatedQuantity} × {item.category}
                  </p>
                  <p className="text-xs text-slate-600">
                    {item.pickupLocation} → {item.requestLocation}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="green">Delivered</Badge>
                  <span className="text-xs text-slate-500">
                    {new Date(item.updatedAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
