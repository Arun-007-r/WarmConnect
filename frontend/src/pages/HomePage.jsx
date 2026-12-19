import { Link } from 'react-router-dom';
import { ClipboardList, Package, Shuffle, Truck } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';

const FEATURES = [
  {
    icon: Package,
    title: 'Donate Winter Essentials',
    description:
      'Donors can list blankets, sweaters, jackets, and other winter clothing with pickup details.',
  },
  {
    icon: ClipboardList,
    title: 'Submit Aid Requests',
    description:
      'NGOs and recipients can request needed winter supplies by item category, quantity, and urgency.',
  },
  {
    icon: Shuffle,
    title: 'Smart Matching',
    description:
      'Prioritizes item category, location, available quantity, and urgency for fair distribution.',
  },
  {
    icon: Truck,
    title: 'Volunteer Deliveries',
    description:
      'Volunteers coordinate pickups from donors and deliver winter aid safely to recipients.',
  },
];

const ROLES = [
  {
    title: 'Donors',
    text: 'Share surplus blankets, jackets, sweaters, and winter gear with nearby communities.',
  },
  {
    title: 'NGOs & Recipients',
    text: 'Request winter essentials with urgency levels and track fulfillment progress.',
  },
  {
    title: 'Volunteers',
    text: 'Accept pickup assignments and deliver supplies directly to those in need.',
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-ice-50">
      <Navbar />

      <main className="flex-1">
        {/* Hero section */}
        <section className="bg-navy-900 text-white">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="max-w-2xl">
              <p className="mb-3 inline-block rounded-full border border-ice-400/40 bg-navy-800 px-3 py-1 text-xs font-medium text-ice-200">
                Smart Winter Aid Distribution Network
              </p>
              <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
                Connecting warmth to communities that need it most.
              </h1>
              <p className="mt-4 text-base leading-relaxed text-ice-100 sm:text-lg">
                WarmConnect brings together donors, NGOs, recipients, and volunteers to
                collect, match, and deliver winter essentials quickly and transparently.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/register">
                  <Button
                    variant="secondary"
                    size="lg"
                    className="bg-white text-navy-900 hover:bg-ice-100"
                  >
                    Get Started
                  </Button>
                </Link>
                <Link to="/dashboard">
                  <Button
                    variant="outline"
                    size="lg"
                    className="border-ice-300 bg-transparent text-white hover:bg-navy-800"
                  >
                    View Dashboard
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="mb-8 max-w-xl">
            <h2 className="text-2xl font-bold text-navy-900">How WarmConnect Works</h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              A simple four-step workflow designed to keep winter aid organized from donor
              to recipient.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card key={feature.title} className="h-full">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-ice-100 text-navy-800">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold text-navy-900">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {feature.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Who uses it */}
        <section className="border-t border-ice-200 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 className="mb-8 text-2xl font-bold text-navy-900">Who Can Participate</h2>
            <div className="grid gap-5 md:grid-cols-3">
              {ROLES.map((role) => (
                <div
                  key={role.title}
                  className="rounded-xl border border-ice-200 bg-ice-50 p-6"
                >
                  <h3 className="text-lg font-semibold text-navy-900">{role.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">{role.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
