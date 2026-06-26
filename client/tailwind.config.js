/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        apple: {
          blue: '#0071e3',
          'blue-hover': '#0077ed',
          bg: '#f5f5f7',
          card: '#ffffff',
          'text-primary': '#1d1d1f',
          'text-secondary': '#86868b',
          border: '#e5e5ea',
        },
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', 'sans-serif'],
      },
      borderRadius: {
        card: '12px',
        btn: '8px',
        pill: '20px',
      },
      boxShadow: {
        card: '0 2px 20px rgba(0,0,0,0.08)',
      },
    },
  },
  plugins: [],
};
