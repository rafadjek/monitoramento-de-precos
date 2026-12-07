import plugin from 'tailwindcss/plugin';

/** @type {import('tailwindcss').Config} */
// Tema "Bate Ofertas" claro (06/12/2026, pedido do Rafael: o escuro com neon pesava). Mesma arrumação da tela;
// os nomes das cores ficaram (night = fundo da página, panel = cartões...) para não mexer em cada componente.
// Contraste conferido para quem tem mais de 50 anos: texto e preço com 4,5:1 ou mais sobre o branco.
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        night: '#EEF1F5', // fundo da página (cinza-azulado bem claro)
        panel: '#FFFFFF', // cartões e painéis
        panel2: '#F4F6F9', // linhas, etiquetas e itens dentro do cartão
        edge: '#D5DCE5', // bordas
        ink: '#152033', // texto
        muted: '#556175', // texto secundário (5,9:1 no branco)
        neon: '#0A7A3A', // menor preço (verde escuro, 5,4:1 no branco)
        sky: '#1C5FD0', // azul dos botões e links
        fire: '#C2410C', // laranja do título
        gold: { DEFAULT: '#FFC21A', ink: '#8A5600' }, // amarelo da lista (fundo); gold-ink: o mesmo tom para texto
        signal: '#C8283A', // alerta
      },
      fontFamily: {
        display: ['"Barlow Condensed"', 'Arial Narrow', 'sans-serif'],
        sans: ['"Public Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        neon: '0 0 0 1px rgba(10,122,58,.55), 0 4px 12px rgba(10,122,58,.18)',
        sky: '0 0 0 1px rgba(28,95,208,.55), 0 4px 12px rgba(28,95,208,.16)',
      },
    },
  },
  // linha do título da lista (contêiner "topo"): fila = filtros numa linha inteira com os nomes; lado = filtros ao lado
  // do título. Vale a largura da lista, não a da tela (a lista estreita quando entram as colunas laterais).
  plugins: [plugin(({ addVariant }) => {
    addVariant('fila', '@container topo (min-width: 480px)');
    addVariant('lado', '@container topo (min-width: 680px)');
  })],
};
