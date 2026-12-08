// Drogaria São Paulo de Lins (R. XV de Novembro, 234): o mesmo coletor da DSP, com a loja de Lins.
// Uso: node collectors/drogariasaopaulolins.mjs (a partir de server/). Grava data/extraido/drogariasaopaulolins.json.
process.env.DSP_LOJA = 'lins';
const { main } = await import('./drogariasaopaulo.mjs');
main().catch((e) => { console.error(e.message); process.exit(1); });
