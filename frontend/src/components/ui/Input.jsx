/**
 * Reusable labeled input field with optional error message.
 */
export default function Input({
  label,
  id,
  error,
  type = 'text',
  className = '',
  required = false,
  ...props
}) {
  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-sm font-medium text-navy-800"
        >
          {label}
          {required && <span className="ml-0.5 text-red-600">*</span>}
        </label>
      )}
      <input
        id={id}
        type={type}
        required={required}
        className={`w-full rounded-lg border px-3.5 py-2 text-sm text-navy-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-ice-400 ${
          error
            ? 'border-red-400 bg-red-50/40 focus:ring-red-300'
            : 'border-ice-300 bg-white'
        } ${className}`}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
