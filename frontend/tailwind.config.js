/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        body:     ['"EB Garamond"', 'Georgia', 'serif'],
        mono:     ['"JetBrains Mono"', '"Fira Code"', 'monospace'],
        label:    ['"Cormorant Garamond"', 'Georgia', 'serif'],
      },
      colors: {
        void:          '#050508',
        obsidian:      '#0a0a10',
        'slate-dark':  '#0f0f18',
        panel:         '#13131f',
        'panel-light': '#1a1a2e',
        border:        '#252535',
        'border-light':'#35354a',
        gold:          '#c8960c',
        'gold-light':  '#e8b84b',
        'gold-dim':    '#8b6510',
        crimson:       '#8b1a1a',
        'crimson-bright':'#c0392b',
        'emerald-dark':'#0d3320',
        emerald:       '#1a6640',
        'emerald-bright':'#27ae60',
        'text-primary':  '#d4cfc4',
        'text-secondary':'#8a8575',
        'text-dim':      '#4a4840',
        bid:            '#1a6640',
        'bid-bright':   '#27ae60',
        ask:            '#6b1a1a',
        'ask-bright':   '#e74c3c',
      },
    },
  },
  plugins: [],
};