import { useState } from 'react';
import { ImagePlus, Pencil, Plus, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  DONATION_STATUSES,
  DONATION_STATUS_TONES,
  ITEM_CATEGORIES,
  ITEM_CONDITIONS,
} from '../constants/donations';
import {
  cancelDonation,
  createDonation,
  getDonationsByDonor,
  updateDonation,
} from '../services/donationService';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';

const MAX_IMAGE_BYTES = 1 * 1024 * 1024; // 1 MB limit for local storage preview

function buildInitialForm(userLocation = '') {
  return {
    category: 'Blanket',
    quantity: '',
    condition: 'Good',
    pickupLocation: userLocation,
    description: '',
    imageUrl: null,
  };
}

export default function DonationsPage() {
  const { user, authMode } = useAuth();
  const [donations, setDonations] = useState(() => getDonationsByDonor(user.userId));
  const [form, setForm] = useState(() => buildInitialForm(user.location));
  const [editingId, setEditingId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const refresh = () => setDonations(getDonationsByDonor(user.userId));

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError('');
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Image must be 1 MB or smaller in local development mode.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({ ...prev, imageUrl: reader.result }));
      setError('');
    };
    reader.readAsDataURL(file);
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
        updateDonation(editingId, user.userId, form);
        setFeedback('Donation updated successfully.');
      } else {
        createDonation({ donor: user, ...form });
        setFeedback('Donation added successfully.');
      }
      resetForm();
      refresh();
    } catch (err) {
      setError(err.message || 'Unable to save donation.');
    }
  };

  const handleEdit = (donation) => {
    setEditingId(donation.donationId);
    setForm({
      category: donation.category,
      quantity: String(donation.quantity),
      condition: donation.condition,
      pickupLocation: donation.pickupLocation,
      description: donation.description || '',
      imageUrl: donation.imageUrl || null,
    });
    setError('');
    setFeedback('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancel = (donationId) => {
    if (!window.confirm('Are you sure you want to cancel this donation?')) return;
    setError('');
    setFeedback('');
    try {
      cancelDonation(donationId, user.userId);
      if (editingId === donationId) resetForm();
      setFeedback('Donation cancelled.');
      refresh();
    } catch (err) {
      setError(err.message || 'Unable to cancel donation.');
    }
  };

  const filtered =
    statusFilter === 'All'
      ? donations
      : donations.filter((d) => d.status === statusFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-navy-900">My Donations</h2>
          <p className="text-sm text-slate-600">
            Add winter essentials and manage your available donations.
          </p>
        </div>
        {authMode === 'local' && (
          <Badge tone="amber">Local Storage (DynamoDB &amp; S3 in Phase 8)</Badge>
        )}
      </div>

      {/* Add / Edit Donation Form */}
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-navy-900">
            {editingId ? 'Edit Donation' : 'Add a New Donation'}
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
                htmlFor="don-category"
                className="mb-1.5 block text-sm font-medium text-navy-800"
              >
                Item Category <span className="text-red-600">*</span>
              </label>
              <select
                id="don-category"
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
              id="don-quantity"
              name="quantity"
              type="number"
              min="1"
              step="1"
              label="Quantity"
              placeholder="e.g. 10"
              value={form.quantity}
              onChange={handleChange}
              required
            />

            <div>
              <label
                htmlFor="don-condition"
                className="mb-1.5 block text-sm font-medium text-navy-800"
              >
                Item Condition <span className="text-red-600">*</span>
              </label>
              <select
                id="don-condition"
                name="condition"
                value={form.condition}
                onChange={handleChange}
                className="w-full rounded-lg border border-ice-300 bg-white px-3.5 py-2 text-sm text-navy-900 focus:outline-none focus:ring-2 focus:ring-ice-400"
              >
                {ITEM_CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {cond}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Input
            id="don-location"
            name="pickupLocation"
            label="Pickup Location"
            placeholder="e.g. Sector 18, Noida or New Delhi"
            value={form.pickupLocation}
            onChange={handleChange}
            required
          />

          <div>
            <label
              htmlFor="don-description"
              className="mb-1.5 block text-sm font-medium text-navy-800"
            >
              Description
            </label>
            <textarea
              id="don-description"
              name="description"
              rows={2}
              placeholder="Optional notes about size, warmth, or pickup instructions..."
              value={form.description}
              onChange={handleChange}
              className="w-full rounded-lg border border-ice-300 bg-white px-3.5 py-2 text-sm text-navy-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-ice-400"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy-800">
              Item Image (Optional)
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-ice-300 bg-ice-50 px-3.5 py-2 text-sm font-medium text-navy-800 hover:bg-ice-100">
                <ImagePlus className="h-4 w-4" />
                <span>{form.imageUrl ? 'Change Image' : 'Upload Image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
              {form.imageUrl && (
                <div className="flex items-center gap-2">
                  <img
                    src={form.imageUrl}
                    alt="Donation preview"
                    className="h-12 w-12 rounded-lg border border-ice-200 object-cover"
                  />
                  <button
                    type="button"
                    className="text-xs font-medium text-red-600 hover:underline"
                    onClick={() => setForm((prev) => ({ ...prev, imageUrl: null }))}
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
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

          <div className="flex flex-wrap gap-2">
            <Button type="submit">
              <Plus className="h-4 w-4" />
              <span>{editingId ? 'Save Changes' : 'Add Donation'}</span>
            </Button>
          </div>
        </form>
      </Card>

      {/* Donations List */}
      <Card>
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h3 className="text-lg font-semibold text-navy-900">
            Donation List ({filtered.length})
          </h3>
          <select
            aria-label="Filter donations by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-ice-300 bg-white px-3 py-1.5 text-sm text-navy-900 focus:outline-none focus:ring-2 focus:ring-ice-400"
          >
            <option value="All">All Statuses</option>
            {DONATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-ice-300 bg-ice-50 px-4 py-10 text-center text-sm text-slate-600">
            {donations.length === 0
              ? 'You have not added any donations yet. Use the form above to contribute winter essentials.'
              : 'No donations match the selected status filter.'}
          </div>
        ) : (
          <div className="divide-y divide-ice-100">
            {filtered.map((donation) => (
              <div
                key={donation.donationId}
                className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-start"
              >
                <div className="flex gap-4">
                  {donation.imageUrl && (
                    <img
                      src={donation.imageUrl}
                      alt={donation.category}
                      className="h-16 w-16 shrink-0 rounded-lg border border-ice-200 object-cover"
                    />
                  )}
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-semibold text-navy-900">{donation.category}</h4>
                      <Badge tone={DONATION_STATUS_TONES[donation.status] || 'slate'}>
                        {donation.status}
                      </Badge>
                      <Badge tone="slate">{donation.condition}</Badge>
                    </div>
                    <p className="text-sm text-slate-700">
                      <strong>Available:</strong> {donation.availableQuantity} /{' '}
                      {donation.quantity} &nbsp;•&nbsp; <strong>Pickup:</strong>{' '}
                      {donation.pickupLocation}
                    </p>
                    {donation.description && (
                      <p className="text-sm text-slate-600">{donation.description}</p>
                    )}
                    <p className="text-xs text-slate-500">
                      Added {new Date(donation.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                {donation.status === 'Available' && (
                  <div className="flex shrink-0 gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEdit(donation)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleCancel(donation.donationId)}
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
