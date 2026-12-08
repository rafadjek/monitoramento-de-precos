// Swift Lins: o mesmo coletor da Swift, com a loja da marca em Lins (vendedor local swiftbrlins5003).
// Uso: node collectors/swiftlins.mjs (a partir de server/). Grava data/extraido/swiftlins.json.
process.env.SWIFT_LOJA = 'lins';
const { main } = await import('./swift.mjs');
main().catch((e) => { console.error(e.message); process.exit(1); });
