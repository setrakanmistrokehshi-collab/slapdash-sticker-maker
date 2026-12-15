/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { cream: '#FFF8E7', blue: '#3B82F6', yellow: '#FACC15', orange: '#FB923C', pink: '#F472B6', green: '#4ADE80', ink: '#111827' },
      fontFamily: { sans: ['Nunito', 'system-ui', 'sans-serif'], display: ['"Baloo 2"', 'Nunito', 'system-ui', 'sans-serif'] },
      boxShadow: { hard: '4px 4px 0 #000', 'hard-sm': '2px 2px 0 #000' },
    },
  },
  plugins: [],
};
