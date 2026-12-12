// Atacadão Ribeirão Pires (Av. Francisco Monteiro, 1701): o mesmo coletor do Atacadão, com a loja da cidade.
// Uso: node collectors/atacadaorp.mjs (a partir de server/). Grava data/extraido/atacadaorp.json.
process.env.ATACADAO_LOJA = 'rp';
const { main } = await import('./atacadao.mjs');
main().catch((e) => { console.error(e.message); process.exit(1); });
