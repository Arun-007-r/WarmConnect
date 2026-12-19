import { Link } from 'react-router-dom';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';

/**
 * Reusable placeholder view for upcoming dashboard modules.
 */
export default function PlaceholderPage({ title, phase, description }) {
  return (
    <Card className="max-w-2xl">
      <Badge tone="blue">{phase}</Badge>
      <h2 className="mt-3 text-2xl font-bold text-navy-900">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
      <div className="mt-6">
        <Link to="/dashboard">
          <Button variant="outline" size="sm">
            Back to Dashboard Overview
          </Button>
        </Link>
      </div>
    </Card>
  );
}
