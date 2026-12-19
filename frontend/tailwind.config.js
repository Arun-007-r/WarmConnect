/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#0b1f3a',
          800: '#102a4e',
          700: '#183a68',
          600: '#214d87',
        },
        ice: {
          50: '#f4f8fc',
          100: '#e6f0fa',
          200: '#cfe1f5',
          300: '#a9c9eb',
          400: '#76a7dc',
          500: '#4a85c8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
