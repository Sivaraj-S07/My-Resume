/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: '#0B1220',
          panel: '#111A2C',
          line: '#1F2A40',
        },
        paper: {
          DEFAULT: '#F6F4EE',
          panel: '#FFFFFF',
          line: '#E4E0D6',
        },
        teal: {
          signal: '#2FD9C4',
        },
        amber: {
          signal: '#F0A63A',
        },
        mute: {
          dark: '#8A96AC',
          light: '#6B7280',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        body: ['"Manrope"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      letterSpacing: {
        tightest: '-0.045em',
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(47,217,196,0.12), 0 20px 60px -20px rgba(47,217,196,0.25)',
        premium: '0 30px 80px -30px rgba(11,18,32,0.35)',
      },
      backgroundImage: {
        grid: 'linear-gradient(rgba(47,217,196,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(47,217,196,0.08) 1px, transparent 1px)',
      },
      backgroundSize: {
        grid: '40px 40px',
      },
      keyframes: {
        pulseSoft: {
          '0%, 100%': { opacity: 0.4, transform: 'scale(1)' },
          '50%': { opacity: 1, transform: 'scale(1.15)' },
        },
        drift: {
          '0%': { transform: 'translate(0,0)' },
          '50%': { transform: 'translate(-12px,-10px)' },
          '100%': { transform: 'translate(0,0)' },
        },
        spinSlow: {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
        floatSoft: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
      },
      animation: {
        pulseSoft: 'pulseSoft 2.4s ease-in-out infinite',
        drift: 'drift 9s ease-in-out infinite',
        spinSlow: 'spinSlow 18s linear infinite',
        floatSoft: 'floatSoft 5s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
