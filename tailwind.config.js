module.exports = Object.assign({ content: ['./src/index.html', './src/*.js'] }, {
      darkMode: 'class',
      theme: {
        extend: {
          colors: {
            basalt: '#1E2321',
            moss: '#2F483E',
            ember: '#D65A31',
            slateMist: '#7E8C85',
            paper: '#F3F4F1',
            mint: '#5C9B82',
            amberSun: '#E09F3E',
            darkBg: '#121514',
            darkCard: '#1A1E1C',
          },
          fontFamily: {
            display: ['"Plus Jakarta Sans"', 'sans-serif'],
            sans: ['Inter', 'sans-serif'],
            mono: ['"IBM Plex Mono"', 'monospace'],
          }
        }
      }
    });
