import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-ice-50">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md text-center">
          <p className="text-sm font-semibold text-ice-500">404</p>
          <h1 className="mt-2 text-2xl font-bold text-navy-900">Page not found</h1>
          <p className="mt-2 text-sm text-slate-600">
            The page you are looking for does not exist or has been moved.
          </p>
          <div className="mt-6">
            <Link to="/">
              <Button>Return Home</Button>
            </Link>
          </div>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
