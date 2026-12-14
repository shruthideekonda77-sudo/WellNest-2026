/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        lavender: {
          50: '#F8F6FC',
          100: '#EFEAF8',
          200: '#DED4F1',
          300: '#C5B4E6',
          400: '#A88FD8',
          500: '#8C6EC7',
          600: '#7454B0',
          700: '#5D4191',
        },
        cream: {
          50: '#FDFBF7',
          100: '#FAF6EE',
          200: '#F3ECE0',
          300: '#E8DDD0',
        },
        sage: {
          50: '#F4F7F4',
          100: '#E5EDE6',
          200: '#CBDCCF',
          300: '#A7C3AE',
          400: '#7FA589',
          500: '#5F886A',
          600: '#496D53',
        },
        blush: {
          50: '#FDF5F7',
          100: '#FBEAEF',
          200: '#F6D4DF',
          300: '#ECB3C6',
          400: '#DC89A5',
          500: '#C56787',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Fraunces"', '"Playfair Display"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      boxShadow: {
        soft: '0 4px 20px -2px rgba(45, 42, 50, 0.06)',
        card: '0 2px 12px -2px rgba(45, 42, 50, 0.05), 0 1px 3px rgba(45, 42, 50, 0.04)',
        elevated: '0 12px 32px -4px rgba(45, 42, 50, 0.1)',
      },
    },
  },
  plugins: [],
};
