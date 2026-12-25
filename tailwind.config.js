/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#26352d",
        leaf: "#3d684d",
        cream: "#f8f6f0",
        peach: "#edaa78"
      },
      fontFamily: {
        sans: ["DM Sans", "sans-serif"],
        display: ["Playfair Display", "serif"]
      },
      boxShadow: {
        soft: "0 14px 40px rgba(38, 53, 45, 0.1)"
      }
    }
  },
  plugins: []
};
