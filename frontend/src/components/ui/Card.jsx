/**
 * Clean container card used across pages and dashboard sections.
 */
export default function Card({ children, className = '' }) {
  return (
    <div
      className={`rounded-xl border border-ice-200 bg-white p-5 shadow-sm sm:p-6 ${className}`}
    >
      {children}
    </div>
  );
}
