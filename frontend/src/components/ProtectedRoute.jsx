import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS } from '../services/authService';
import Card from './ui/Card';
import Button from './ui/Button';

/**
 * Protects routes from unauthenticated users and enforces role-based access.
 */
export default function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const allowedText = allowedRoles.map((r) => ROLE_LABELS[r] || r).join(', ');
    return (
      <Card className="mx-auto max-w-lg text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-navy-900">Access Denied</h2>
        <p className="mt-2 text-sm text-slate-600">
          Your account role (<strong>{ROLE_LABELS[user.role] || user.role}</strong>) does
          not have permission to view this page. Allowed role(s):{' '}
          <strong>{allowedText}</strong>.
        </p>
        <div className="mt-6">
          <Link to="/dashboard">
            <Button variant="primary" size="sm">
              Return to Dashboard
            </Button>
          </Link>
        </div>
      </Card>
    );
  }

  return children;
}
