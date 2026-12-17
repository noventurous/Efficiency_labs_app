module.exports = {
      theme: {
        extend: {
          colors: {
            // Strict Efficiency Labs Palette with the requested Lively Green Accent
            taupe: { 50: '#faf9f8', 100: '#f5f4f2', 200: '#e0ddd8', 300: '#c2bcb6', 500: '#8c8277', 700: '#5c544d', 900: '#38332f' },
            olive: { 50: '#f9faf7', 100: '#f1f4ec', 200: '#dbe0d1', 500: '#7a8c53', 700: '#4e5a35', 900: '#2f3720' },
            rose:  { 50: '#fffcfc', 100: '#fdf7f7', 200: '#f7e6e6', 500: '#c58385', 700: '#945b5d', 900: '#5c3536' },
            lively: { 400: '#34d399', 500: '#10b981', 600: '#059669', 900: '#064e3b' } // The lively green accent
          },
          fontFamily: {
            sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
            mono: ['JetBrains Mono', 'Fira Code', 'monospace']
          }
        }
      }
    };
