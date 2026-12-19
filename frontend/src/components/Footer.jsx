/**
 * Simple footer displayed on public pages.
 */
export default function Footer() {
  return (
    <footer className="border-t border-ice-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-sm text-slate-600 sm:flex-row sm:px-6">
        <p className="font-medium text-navy-800">
          WarmConnect – Smart Winter Aid Distribution Network
        </p>
        <p>Connecting donors, NGOs, recipients, and volunteers.</p>
      </div>
    </footer>
  );
}
