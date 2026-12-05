const BASE = import.meta.env.BASE_URL;
const IMG = `${BASE}logo-carrinhos.webp`;

/** Logo do Bate Ofertas (carrinhos + nome), igual na página principal e na de venda. */
/** compact: cabeçalho do app em tela estreita (deixa espaço para Ofertas e Minha lista) */
// Ao abrir, os dois carrinhos vêm um contra o outro e a explosão do meio estoura no choque (a mesma imagem recortada
// em 3 partes; parada, as partes se encaixam e fica igual ao logo). Depois o nome ganha um brilho (index.css: .logo-*).
export function Logo({ href = BASE, label = 'Bate Ofertas, início', compact = false }: { href?: string; label?: string; compact?: boolean }) {
  const h = `w-auto ${compact ? 'h-11' : 'h-14'} sm:h-20`;
  return (
    <a href={href} aria-label={label} className={`flex min-w-0 items-center ${compact ? 'gap-1.5' : 'gap-2 sm:gap-3'}`}>
      <span className="logo-choque relative block shrink-0">
        <img src={IMG} alt="" className={`logo-esq block ${h}`} />
        <img src={IMG} alt="" className={`logo-boom absolute inset-0 ${h}`} />
        <img src={IMG} alt="" className={`logo-dir absolute inset-0 ${h}`} />
      </span>
      <span className={`font-display font-bold uppercase leading-[0.95] tracking-tight sm:text-4xl ${compact ? 'text-xl' : 'text-2xl'}`}>
        <span className="title-fire logo-brilho">Bate</span><br />Ofertas
      </span>
    </a>
  );
}
