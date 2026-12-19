const VARIANTS = {
  primary: 'bg-navy-800 text-white hover:bg-navy-700 focus-visible:ring-navy-700',
  secondary: 'bg-ice-100 text-navy-800 hover:bg-ice-200 focus-visible:ring-ice-400',
  outline:
    'border border-ice-300 bg-white text-navy-800 hover:bg-ice-50 focus-visible:ring-ice-400',
  outlineLight:
    'border border-ice-300 bg-transparent text-white hover:bg-navy-800 focus-visible:ring-ice-300',
  danger: 'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-base',
};

/**
 * Reusable button component matching the WarmConnect navy/ice theme.
 */
export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  disabled = false,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
