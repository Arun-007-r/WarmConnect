import { useState } from 'react';
import { Pencil, Plus, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ITEM_CATEGORIES } from '../constants/donations';
import {
  REQUEST_STATUSES,
  REQUEST_STATUS_TONES,
  URGENCY_LEVELS,
  URGENCY_TONES,
} from '../constants/requests';
import {
  cancelRequest,
  createRequest,
  getRequestsByRequester,
  updateRequest,
} from '../services/requestService';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';

function buildInitialForm(userLocation = '') {
  return {
    category: 'Blanket',
    quantity: '',
    location: userLocation,
    urgency: 'Medium',
    notes: '',
  };
}

export default function RequestsPage() {
  const { user, authMode } = useAuth();
  const [requests, setRequests] = useState(() => getRequestsByRequester(user.userId));
  const [form, setForm] = useState(() => buildInitialForm(user.location));
  const [editingId, setEditingId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const refresh = () => setRequests(getRequestsByRequester(user.userId));

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError('');
  };

  const resetForm = () => {
    setForm(buildInitialForm(user.location));
    setEditingId(null);
    setError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      if (editingId) {
        updateRequest(editingId, user.userId, form);
        setFeedback('Request updated successfully.');
      } else {
        createRequest({ requester: user, ...form });
        setFeedback('Winter aid request submitted successfully.');
      }
      resetForm();
      refresh();
    } catch (err) {
      setError(err.message || 'Unable to save request.');
    }
  };

  const handleEdit = (req) => {
    setEditingId(req.requestId);
    setForm({
      category: req.category,
      quantity: String(req.quantity),
      location: req.location,
      urgency: req.urgency,
      notes: req.notes || '',
    });
    setError('');
    setFeedback('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancel = (requestId) => {
    if (!window.confirm('Are you sure you want to cancel this aid request?')) return;
    setError('');
    setFeedback('');
    try {
      cancelRequest(requestId, user.userId);
      if (editingId === requestId) resetForm();
      setFeedback('Request cancelled.');
      refresh();
    } catch (err) {
      setError(err.message || 'Unable to cancel request.');
    }
  };

  const filtered =
    statusFilter === 'All'
      ? requests
      : requests.filter((r) => r.status === statusFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-navy-900">Winter Aid Requests</h2>
          <p className="text-sm text-slate-600">
            Submit requests for winter essentials and track remaining quantities.
          </p>
        </div>
        {authMode === 'local' && (
          <Badge tone="amber">Local Storage (DynamoDB in Phase 8)</Badge>
        )}
      </div>

      {/* Submit / Edit Request Form */}
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-navy-900">
            {editingId ? 'Edit Request' : 'Submit a Winter Aid Request'}
          </h3>
          {editingId && (
            <Button variant="outline" size="sm" onClick={resetForm}>
              Cancel Edit
            </Button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="req-category"
                className="mb-1.5 block text-sm font-medium text-navy-800"
              >
                Required Item Category <span className="text-red-600">*</span>
              </label>
              <select
                id="req-category"
                name="category"
                value={form.category}
                onChange={handleChange}
                className="w-full rounded-lg border border-ice-300 bg-white px-3.5 py-2 text-sm text-navy-900 focus:outline-none focus:ring-2 focus:ring-ice-400"
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <Input
              id="req-quantity"
              name="quantity"
              type="number"
              min="1"
              step="1"
              label="Required Quantity"
              placeholder="e.g. 15"
              value={form.quantity}
              onChange={handleChange}
              required
            />

            <div>
              <label
                htmlFor="req-urgency"
                className="mb-1.5 block text-sm font-medium text-navy-800"
              >
                Urgency <span className="text-red-600">*</span>
              </label>
              <select
                id="req-urgency"
                name="urgency"
                value={form.urgency}
                onChange={handleChange}
                className="w-full rounded-lg border border-ice-300 bg-white px-3.5 py-2 text-sm text-navy-900 focus:outline-none focus:ring-2 focus:ring-ice-400"
              >
                {URGENCY_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Input
            id="req-location"
            name="location"
            label="Delivery Location"
            placeholder="e.g. New Delhi, Old Delhi Shelter"
            value={form.location}
            onChange={handleChange}
            required
          />

          <div>
            <label
              htmlFor="req-notes"
              className="mb-1.5 block text-sm font-medium text-navy-800"
            >
              Additional Information
            </label>
            <textarea
              id="req-notes"
              name="notes"
              rows={2}
              placeholder="Optional details about recipients, sizes, or delivery hours..."
              value={form.notes}
              onChange={handleChange}
              className="w-full rounded-lg border border-ice-300 bg-white px-3.5 py-2 text-sm text-navy-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-ice-400"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {feedback && (
            <div
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
            >
              {feedback}
            </div>
          )}

          <Button type="submit">
            <Plus className="h-4 w-4" />
            <span>{editingId ? 'Save Changes' : 'Submit Request'}</span>
          </Button>
        </form>
      </Card>

      {/* Requests List */}
      <Card>
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h3 className="text-lg font-semibold text-navy-900">
            Submitted Requests ({filtered.length})
          </h3>
          <select
            aria-label="Filter requests by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-ice-300 bg-white px-3 py-1.5 text-sm text-navy-900 focus:outline-none focus:ring-2 focus:ring-ice-400"
          >
            <option value="All">All Statuses</option>
            {REQUEST_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-ice-300 bg-ice-50 px-4 py-10 text-center text-sm text-slate-600">
            {requests.length === 0
              ? 'No winter aid requests submitted yet. Use the form above to create one.'
              : 'No requests match the selected status filter.'}
          </div>
        ) : (
          <div className="divide-y divide-ice-100">
            {filtered.map((req) => (
              <div
                key={req.requestId}
                className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-start"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-semibold text-navy-900">{req.category}</h4>
                    <Badge tone={REQUEST_STATUS_TONES[req.status] || 'slate'}>
                      {req.status}
                    </Badge>
                    <Badge tone={URGENCY_TONES[req.urgency] || 'slate'}>
                      {req.urgency} Urgency
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-700">
                    <strong>Remaining:</strong> {req.remainingQuantity} / {req.quantity}{' '}
                    &nbsp;•&nbsp; <strong>Location:</strong> {req.location}
                  </p>
                  {req.notes && <p className="text-sm text-slate-600">{req.notes}</p>}
                  <p className="text-xs text-slate-500">
                    Submitted {new Date(req.createdAt).toLocaleString()}
                  </p>
                </div>

                {req.status === 'Pending' && (
                  <div className="flex shrink-0 gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleEdit(req)}>
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleCancel(req.requestId)}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Cancel</span>
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
