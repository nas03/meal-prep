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
        card: '14px',
        btn: '8px',
        pill: '20px',
      },
      boxShadow: {
        card: '0 2px 20px rgba(0,0,0,0.08)',
        glass: '0 8px 32px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.7)',
        'glass-md': '0 4px 16px rgba(0,0,0,0.06), inset 0 1px 0 rgba(255,255,255,0.6)',
        'glass-lg': '0 24px 64px rgba(0,0,0,0.14), inset 0 1px 0 rgba(255,255,255,0.8)',
        'glass-btn': '0 2px 8px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.5)',
      },
      backdropSaturate: {
        175: '1.75',
      },
    },
  },
  plugins: [],
};
