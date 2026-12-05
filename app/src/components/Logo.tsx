import { useEffect, useState, type CSSProperties } from 'react';

const BASE = import.meta.env.BASE_URL;
const L = (n: string) => `${BASE}logo/${n}.webp`;
const FINAL = L('final');
const CAMADAS = ['boom', 'moedas', 'esq', 'dir'] as const;
// faíscas do choque: direção (múltiplos do tamanho da faísca) e atraso, em volta do centro da explosão
const FAISCAS = [
  [-9, -7, 0], [-12, 1, 30], [-8, 7, 10], [-3, -11, 50], [2, -12, 0], [7, -9, 40],
  [12, -2, 20], [10, 6, 0], [4, 9, 60], [-5, 10, 30], [14, -6, 70], [-14, -3, 60],
] as const;

// Animação uma vez por carregamento de página (trocar de rota e voltar não repete)
let jaAnimou = false;

type Fase = 'espera' | 'anima' | 'fim';

/** Logo do Bate Ofertas (carrinhos + nome), igual na página principal e na de venda. */
/** compact: cabeçalho do app em tela estreita (deixa espaço para Ofertas e Minha lista) */
// Ao abrir: os dois carrinhos inteiros (recortados do desenho pela silhueta, public/logo/esq|dir.webp) vêm a toda,
// batem, recuam empinando e voltam; no choque a explosão estoura com clarão, onda e faíscas, e as moedas pulam e caem.
// No fim fica só o desenho original (final.webp). A animação só começa com todas as camadas carregadas; se demorarem,
// o logo aparece parado. O nome e o título do cabeçalho brilham no mesmo instante do choque (html[data-logo=anima]).
export function Logo({ href = BASE, label = 'Bate Ofertas, início', compact = false }: { href?: string; label?: string; compact?: boolean }) {
  const [fase, setFase] = useState<Fase>(() => (jaAnimou ? 'fim' : 'espera'));
  useEffect(() => {
    if (fase !== 'espera') return;
    jaAnimou = true;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setFase('fim'); return; }
    let vivo = true;
    const carregar = (u: string) => { const i = new Image(); i.src = u; return i.decode(); };
    const prazo = new Promise<never>((_, nao) => setTimeout(nao, 1500));
    Promise.race([Promise.all([FINAL, ...CAMADAS.map(L)].map(carregar)), prazo])
      .then(() => {
        if (!vivo) return;
        const raiz = document.documentElement;
        raiz.dataset.logo = 'anima';
        setTimeout(() => { delete raiz.dataset.logo; }, 1900); // o brilho do texto acaba em 1,62 s
        setFase('anima');
      })
      .catch(() => vivo && setFase('fim'));
    return () => { vivo = false; };
  }, [fase]);

  const h = `w-auto ${compact ? 'h-11' : 'h-14'} sm:h-20`;
  return (
    <a href={href} aria-label={label} className={`flex min-w-0 items-center ${compact ? 'gap-1.5' : 'gap-2 sm:gap-3'}`}>
      <span className={`relative block shrink-0 ${fase === 'anima' ? 'logo-choque' : ''}`}
        onAnimationEnd={(e) => { if (e.target === e.currentTarget) setFase('fim'); }}>
        <img src={FINAL} alt="" width={560} height={285} className={`block ${h} ${fase === 'espera' ? 'opacity-0' : ''} ${fase === 'anima' ? 'logo-final' : ''}`} />
        {fase === 'anima' && (
          <span aria-hidden className="pointer-events-none absolute inset-0">
            {CAMADAS.map((c) => <img key={c} src={L(c)} alt="" className={`logo-${c} absolute inset-0 h-full w-full`} />)}
            <span className="logo-flash" />
            <span className="logo-onda" />
            {FAISCAS.map(([dx, dy, ms], i) => (
              <span key={i} className="logo-faisca" style={{ '--dx': `${dx * 100}%`, '--dy': `${dy * 100}%`, animationDelay: `${600 + ms}ms` } as CSSProperties} />
            ))}
          </span>
        )}
      </span>
      <span className={`logo-nome relative z-10 origin-left font-display font-bold uppercase leading-[0.95] tracking-tight sm:text-4xl ${compact ? 'text-xl' : 'text-2xl'}`}>
        <span className="title-fire logo-brilho">Bate</span><br />Ofertas
      </span>
    </a>
  );
}
