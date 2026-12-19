import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';

export default function RegisterPage() {
  const { register, isAuthenticated, authMode } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    location: '',
    role: 'donor',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(form);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to create account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-ice-50">
      <Navbar />

      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <Card className="w-full max-w-lg">
          <div className="mb-6">
            <div className="mb-2 flex items-center justify-between">
              <h1 className="text-2xl font-bold text-navy-900">Create your account</h1>
              <Badge tone={authMode === 'local' ? 'amber' : 'green'}>
                {authMode === 'local' ? 'Local Mode' : 'Cognito'}
              </Badge>
            </div>
            <p className="text-sm text-slate-600">
              Join WarmConnect as a donor, NGO / recipient, or volunteer.
            </p>
          </div>

          {authMode === 'local' && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <strong>Local Development Mode:</strong> Registrations are saved locally for
              testing until Amazon Cognito is configured in Phase 8.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              id="reg-name"
              name="name"
              label="Full name / Organization"
              placeholder="e.g. Anita Sharma or Hope Shelter"
              value={form.name}
              onChange={handleChange}
              required
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="reg-email"
                name="email"
                type="email"
                label="Email address"
                placeholder="you@example.com"
                value={form.email}
                onChange={handleChange}
                required
              />
              <Input
                id="reg-phone"
                name="phone"
                type="tel"
                label="Phone number"
                placeholder="+91 98765 43210"
                value={form.phone}
                onChange={handleChange}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="reg-password"
                name="password"
                type="password"
                label="Password"
                placeholder="Minimum 6 characters"
                minLength={6}
                value={form.password}
                onChange={handleChange}
                required
              />
              <Input
                id="reg-location"
                name="location"
                label="City / Location"
                placeholder="e.g. New Delhi"
                value={form.location}
                onChange={handleChange}
                required
              />
            </div>

            <div>
              <label
                htmlFor="reg-role"
                className="mb-1.5 block text-sm font-medium text-navy-800"
              >
                Role <span className="text-red-600">*</span>
              </label>
              <select
                id="reg-role"
                name="role"
                value={form.role}
                onChange={handleChange}
                required
                className="w-full rounded-lg border border-ice-300 bg-white px-3.5 py-2 text-sm text-navy-900 focus:outline-none focus:ring-2 focus:ring-ice-400"
              >
                <option value="donor">Donor – Donate winter essentials</option>
                <option value="ngo">NGO / Recipient – Request winter essentials</option>
                <option value="volunteer">Volunteer – Collect &amp; deliver donations</option>
              </select>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-navy-700 hover:underline">
              Sign in
            </Link>
          </p>
        </Card>
      </main>

      <Footer />
    </div>
  );
}
