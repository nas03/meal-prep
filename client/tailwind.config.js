/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F4F0E7',
        surface: '#FFFFFF',
        surfaceWarm: '#FBF8F1',
        surfaceWarmLight: '#FFFDF8',
        ink: '#221F1A',
        ink2: '#33302A',
        muted: '#8C8579',
        faint: '#A39B89',
        hairline: '#EDE6D7',
        hairlineControl: '#E7E0D2',
        hairlineRow: '#F1EBDD',
        herb: {
          DEFAULT: '#2E6B4A',
          ink: '#245C3E',
          soft: '#E8F0E8',
          deep: '#27432F',
          light: '#7FBF8E',
          lighter: '#9FE0AE',
        },
        terra: '#C5632F',
        star: '#E0A52E',
        coles: '#C53A2B',
        woolies: '#2E7D32',
        danger: '#C53A2B',
        dangerSoft: '#FBEDEB',
        noteBg: '#F8EFE0',
        noteBorder: '#ECD9BE',
        noteText: '#7A5A1E',
      },
      fontFamily: {
        sans: ['"Hanken Grotesque"', 'system-ui', 'sans-serif'],
        display: ['"Newsreader"', 'Georgia', 'serif'],
      },
      screens: {
        nav: '760px',
      },
      borderRadius: {
        card: '20px',
        control: '10px',
        pill: '20px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(34,31,26,.04), 0 22px 40px -28px rgba(34,31,26,.28)',
        btn: '0 6px 14px -7px rgba(46,107,74,.8)',
        'btn-terra': '0 6px 14px -7px rgba(197,99,47,.8)',
        modal: '0 30px 70px -20px rgba(34,31,26,.5)',
      },
    },
  },
  plugins: [],
};
