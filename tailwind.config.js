/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // The tokens of src/styles/tokens.css as utilities: bg-surface, text-muted, ...
      colors: {
        canvas: 'var(--k-canvas)',
        surface: 'var(--k-surface)',
        raised: 'var(--k-raised)',
        ink: 'var(--k-ink)',
        muted: 'var(--k-muted)',
        line: 'var(--k-line)',
        accent: 'var(--k-accent)',
        'accent-text': 'var(--k-accent-text)',
        danger: 'var(--k-danger)',
        hover: 'var(--k-hover)',
      },
    },
  },
  plugins: [],
};
