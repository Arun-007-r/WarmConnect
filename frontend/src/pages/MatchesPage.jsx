import { useState } from 'react';
import { CheckCircle2, RefreshCw, Shuffle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  confirmMatch,
  getAllMatches,
  getMatchRecommendations,
} from '../services/matchService';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { URGENCY_TONES } from '../constants/requests';

function scoreTone(score) {
  if (score >= 85) return 'green';
  if (score >= 65) return 'blue';
  return 'amber';
}

export default function MatchesPage() {
  const { user, authMode } = useAuth();
  const [recommendations, setRecommendations] = useState(() =>
    getMatchRecommendations()
  );
  const [confirmed, setConfirmed] = useState(() => getAllMatches());
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const refresh = () => {
    setRecommendations(getMatchRecommendations());
    setConfirmed(getAllMatches());
  };

  // Show records relevant to the signed-in user
  const visibleSuggestions =
    user.role === 'ngo'
      ? recommendations.filter((s) => s.requesterId === user.userId)
      : recommendations.filter((s) => s.donorId === user.userId);

  const visibleConfirmed =
    user.role === 'ngo'
      ? confirmed.filter((m) => m.requesterId === user.userId)
      : confirmed.filter((m) => m.donorId === user.userId);

  const handleConfirm = (suggestion) => {
    setError('');
    setFeedback('');
    try {
      confirmMatch({
        donationId: suggestion.donationId,
        requestId: suggestion.requestId,
        allocatedQuantity: suggestion.allocatedQuantity,
      });
      setFeedback(
        `Confirmed match for ${suggestion.allocatedQuantity} ${suggestion.category}(s) (Score: ${suggestion.matchScore}/100).`
      );
      refresh();
    } catch (err) {
      setError(err.message || 'Unable to confirm match.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-navy-900">Smart Donation Matches</h2>
          <p className="text-sm text-slate-600">
            Ranked by Category (40), Location (30), Quantity (20), and Urgency (10).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {authMode === 'local' && (
            <Badge tone="amber">Local Engine (DynamoDB Tx in Phase 8)</Badge>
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

      {/* Recommended Matches */}
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <Shuffle className="h-5 w-5 text-navy-800" />
          <h3 className="text-lg font-semibold text-navy-900">
            Recommended Matches ({visibleSuggestions.length})
          </h3>
        </div>

        {visibleSuggestions.length === 0 ? (
          <div className="rounded-lg border border-dashed border-ice-300 bg-ice-50 px-4 py-10 text-center text-sm text-slate-600">
            No matching donation-request pairs found right now. Ensure there is an
            available donation and a pending request with the same item category.
          </div>
        ) : (
          <div className="divide-y divide-ice-100">
            {visibleSuggestions.map((s) => (
              <div
                key={`${s.donationId}-${s.requestId}`}
                className="flex flex-col justify-between gap-4 py-4 lg:flex-row lg:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-semibold text-navy-900">{s.category}</h4>
                    <Badge tone={scoreTone(s.matchScore)}>
                      Score: {s.matchScore}/100
                    </Badge>
                    <Badge tone={URGENCY_TONES[s.urgency] || 'slate'}>
                      {s.urgency} Urgency
                    </Badge>
                    <Badge tone="slate">{s.condition}</Badge>
                  </div>
                  <p className="text-sm text-slate-700">
                    <strong>Available:</strong> {s.availableQuantity} &nbsp;•&nbsp;{' '}
                    <strong>Requested (Rem.):</strong> {s.remainingQuantity} /{' '}
                    {s.requestedQuantity} &nbsp;•&nbsp;{' '}
                    <strong>Suggested Allocation:</strong>{' '}
                    <span className="font-semibold text-navy-900">
                      {s.allocatedQuantity}
                    </span>
                  </p>
                  <p className="text-sm text-slate-600">
                    <strong>Donor Location:</strong> {s.pickupLocation} &nbsp;→&nbsp;{' '}
                    <strong>Request Location:</strong> {s.requestLocation}
                  </p>
                  <p className="text-xs text-slate-500">
                    Breakdown — Category: {s.scoreBreakdown.category}, Location:{' '}
                    {s.scoreBreakdown.location}, Quantity: {s.scoreBreakdown.quantity},
                    Urgency: {s.scoreBreakdown.urgency}
                  </p>
                </div>

                {user.role === 'ngo' ? (
                  <Button
                    size="sm"
                    onClick={() => handleConfirm(s)}
                    className="shrink-0"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Confirm Match</span>
                  </Button>
                ) : (
                  <Badge tone="blue">Awaiting NGO Confirmation</Badge>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Confirmed Matches */}
      <Card>
        <h3 className="mb-4 text-lg font-semibold text-navy-900">
          Confirmed Matches ({visibleConfirmed.length})
        </h3>

        {visibleConfirmed.length === 0 ? (
          <div className="rounded-lg border border-dashed border-ice-300 bg-ice-50 px-4 py-8 text-center text-sm text-slate-600">
            No confirmed matches yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-ice-200 text-xs font-semibold uppercase text-slate-500">
                  <th className="py-2.5 pr-4">Item</th>
                  <th className="py-2.5 pr-4">Allocated Qty</th>
                  <th className="py-2.5 pr-4">Locations</th>
                  <th className="py-2.5 pr-4">Score</th>
                  <th className="py-2.5 pr-4">Delivery Status</th>
                  <th className="py-2.5">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ice-100">
                {visibleConfirmed.map((m) => (
                  <tr key={m.matchId}>
                    <td className="py-3 pr-4 font-medium text-navy-900">{m.category}</td>
                    <td className="py-3 pr-4">{m.allocatedQuantity}</td>
                    <td className="py-3 pr-4 text-slate-600">
                      {m.pickupLocation} → {m.requestLocation}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge tone={scoreTone(m.matchScore)}>{m.matchScore}/100</Badge>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge tone={m.deliveryStatus === 'Delivered' ? 'green' : 'blue'}>
                        {m.deliveryStatus}
                      </Badge>
                    </td>
                    <td className="py-3 text-xs text-slate-500">
                      {new Date(m.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
