import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { brl, type Group } from '../lib';
import { dayDate, groupTrend, loadShard, shardOf, type HistMeta, type Trend } from '../history';

// Histórico do menor preço de cada dia entre os mercados do produto: período (7, 30 ou 90 dias), mínimo, média e máximo
// com a régua do preço de hoje, e a curva em área verde. Tocar, passar o mouse ou usar as setas mostra o dia, o preço e
// o mercado; sem toque, o balão fica no dia de hoje.
const PERIODOS = [7, 30, 90] as const;
const H = 172, PT = 14, PB = 28, PL = 66, PR = 12; // altura e margens do gráfico, em pixels
const STEPS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500];

export function HistoryPanel({ g, meta, base }: { g: Group; meta: HistMeta; base: string }) {
  const [series, setSeries] = useState<Record<string, [number, number][]> | null>(null);
  const [days, setDays] = useState<number>(30);
  const [hover, setHover] = useState<number | null>(null);
  const [w, setW] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let alive = true;
    const shards = [...new Set(g.items.map((i) => shardOf(i.id, meta.shards)))];
    Promise.all(shards.map((n) => loadShard(base, n))).then((parts) => { if (alive) setSeries(Object.assign({}, ...parts)); });
    return () => { alive = false; };
  }, [g, meta, base]);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, [series]);
  // os selos (subiu/caiu em 7 dias, menor do mês) olham sempre 30 dias; o gráfico e os números, o período escolhido
  const t30 = useMemo(() => (series ? groupTrend(g, series, meta.today, 30) : null), [g, series, meta.today]);
  const t = useMemo(() => (series ? groupTrend(g, series, meta.today, days) : null), [g, series, meta.today, days]);
  useEffect(() => setHover(null), [days]);

  if (!t || !t30) return <div className="mt-2 h-56 animate-pulse rounded-xl bg-panel2" aria-label="Carregando histórico" />;
  // 90 dias só aparece quando há histórico além de 30 dias
  const periodos = PERIODOS.filter((d) => d !== 90 || meta.today - t30.first > 30);
  const hoje = t.points[t.points.length - 1];

  return (
    <div className="mt-2 rounded-xl border border-edge bg-panel2/40 p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h4 className="text-sm font-bold text-ink">Menor preço por dia</h4>
        {t30.isLow && <span className="rounded-full bg-neon/15 px-2 py-0.5 text-xs font-bold text-neon">menor preço {t30.points.length >= 30 ? 'dos últimos 30 dias' : `desde ${dayDate(meta, t30.since)}`}</span>}
        {t30.change7 != null && (
          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${t30.change7 < 0 ? 'bg-neon/15 text-neon' : 'bg-signal/15 text-signal'}`}>
            {t30.change7 < 0 ? 'caiu' : 'subiu'} {Math.round(Math.abs(t30.change7) * 100)}% em 7 dias
          </span>
        )}
        {!t30.changed && <span className="text-xs text-muted">preço igual desde {dayDate(meta, t30.since)}</span>}
        <div role="group" aria-label="Período" className="ml-auto flex rounded-lg border border-edge bg-night/50 p-0.5">
          {periodos.map((d) => (
            <button key={d} type="button" onClick={() => setDays(d)} aria-pressed={days === d}
              className={`num min-h-[2rem] min-w-[2.75rem] rounded-md px-2 text-xs font-bold transition-colors ${days === d ? 'bg-panel2 text-ink shadow-[0_2px_6px_rgba(0,0,0,.35)]' : 'text-muted hover:text-ink'}`}>
              {d}d
            </button>
          ))}
        </div>
      </div>

      <Resumo t={t} hoje={hoje.price} />

      <div ref={box} className="relative mt-3">
        {t.points.length > 1 && w > 0 ? <Grafico t={t} meta={meta} w={w} hover={hover} setHover={setHover} />
          : <p className="py-6 text-center text-sm text-muted">Ainda sem mudança de preço neste período.</p>}
      </div>
    </div>
  );
}

// Mín., Média e Máx. do período, e a régua do mínimo ao máximo com o preço de hoje marcado
function Resumo({ t, hoje }: { t: Trend; hoje: number }) {
  const span = t.max - t.min;
  const pos = (v: number) => (span > 0.004 ? ((v - t.min) / span) * 100 : 100);
  const item = (rot: string, v: number) => (
    <div><dt className="text-[0.8125rem] text-muted">{rot}</dt><dd className="num text-[0.95rem] font-bold text-ink sm:text-base">{brl(v)}</dd></div>
  );
  return (
    <div className="mt-3 grid gap-3 rounded-lg border border-edge/80 bg-night/40 px-3 py-2.5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-6">
      <dl className="grid grid-cols-3 gap-4 sm:gap-8">{item('Mín.', t.min)}{item('Média', t.avg)}{item('Máx.', t.max)}</dl>
      <div aria-label={`Hoje: ${brl(hoje)}, entre ${brl(t.min)} e ${brl(t.max)}`} role="img">
        <p className="num text-right text-xs text-muted">hoje <b className="text-ink">{brl(hoje)}</b></p>
        <div className="relative mt-1.5 h-1.5 rounded-full bg-edge">
          <div className="absolute inset-y-0 left-0 rounded-full bg-neon/70" style={{ width: `${pos(hoje)}%` }} />
          <span className="absolute top-1/2 h-3 w-0.5 -translate-y-1/2 rounded bg-ink/70" style={{ left: `${pos(t.avg)}%` }} title={`Média ${brl(t.avg)}`} />
          <span className="absolute top-1/2 h-4 w-1 -translate-x-1/2 -translate-y-1/2 rounded bg-neon shadow-[0_2px_6px_rgba(34,227,107,.5)]" style={{ left: `${pos(hoje)}%` }} />
        </div>
      </div>
    </div>
  );
}

function Grafico({ t, meta, w, hover, setHover }: { t: Trend; meta: HistMeta; w: number; hover: number | null; setHover: (i: number | null) => void }) {
  const pts = t.points;
  const n = pts.length;
  // escala vertical com folga e marcas "redondas" (R$ 2,20 · 2,30 · 2,40)
  const span = Math.max(t.max - t.min, t.max * 0.04, 0.03);
  const step = STEPS.find((s) => s >= span / 2) ?? 1000;
  const lo = Math.floor((t.min - span * 0.12) / step) * step, hi = Math.ceil((t.max + span * 0.12) / step) * step;
  const ticks: number[] = []; for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  const x = (i: number) => PL + (i / (n - 1)) * (w - PL - PR);
  const y = (p: number) => PT + (1 - (p - lo) / (hi - lo || 1)) * (H - PT - PB);
  // degraus com rampa suave: o preço vale até o dia em que muda, e a troca é uma curva entre um dia e o seguinte
  let d = `M${x(0)},${y(pts[0].price)}`;
  for (let i = 1; i < n; i++) {
    if (pts[i].price === pts[i - 1].price) continue;
    const x0 = x(i - 1), x1 = x(i), y0 = y(pts[i - 1].price), y1 = y(pts[i].price), m = (x1 - x0) / 2;
    d += `H${x0}C${x0 + m},${y0} ${x1 - m},${y1} ${x1},${y1}`;
  }
  d += `H${x(n - 1)}`;
  const area = `${d}V${H - PB}H${x(0)}Z`;
  const marcas = pts.map((p, i) => i).filter((i) => i === 0 || i === n - 1 || pts[i].price !== pts[i - 1].price || (i + 1 < n && pts[i + 1].price !== pts[i].price));
  // datas embaixo: 5 marcas espalhadas (4 em tela estreita); a última é "Hoje"
  const nx = w < 420 ? 4 : 5;
  const datas = [...new Set(Array.from({ length: nx }, (_, k) => Math.round((k / (nx - 1)) * (n - 1))))];
  const sel = hover ?? n - 1;
  const p = pts[sel];
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left - PL) / (r.width - PL - PR)) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };
  const onKey = (e: KeyboardEvent) => {
    const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!k) return;
    e.preventDefault(); setHover(Math.max(0, Math.min(n - 1, sel + k)));
  };
  // balão acima do ponto, sem sair do quadro
  const bx = Math.max(PL, Math.min(w - 8, x(sel)));
  const alinhar = bx > w - 110 ? 'translate-x-[-100%]' : bx < PL + 90 ? '' : '-translate-x-1/2';
  const id = `hg-${t.points[0].day}-${n}`;

  return (
    <>
      <svg width={w} height={H} className="block touch-none select-none outline-none focus-visible:rounded-md focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-gold"
        tabIndex={0} onKeyDown={onKey} onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}
        role="img" aria-label={`Menor preço de ${brl(t.min)} a ${brl(t.max)} de ${dayDate(meta, pts[0].day)} até hoje. Setas mostram cada dia.`}>
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#22E36B" stopOpacity=".32" />
            <stop offset="1" stopColor="#22E36B" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PL} x2={w - PR} y1={y(v)} y2={y(v)} stroke="#1E2C55" strokeDasharray="3 5" />
            <text x={PL - 8} y={y(v)} dy="0.35em" textAnchor="end" className="num fill-muted text-[13px]">{brl(v)}</text>
          </g>
        ))}
        <path d={area} fill={`url(#${id})`} />
        <path d={d} fill="none" stroke="#22E36B" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />
        <line x1={x(sel)} x2={x(sel)} y1={PT - 4} y2={H - PB} stroke="#8C9AC0" strokeOpacity={hover === null ? 0 : 0.6} strokeDasharray="2 3" />
        {marcas.map((i) => <circle key={i} cx={x(i)} cy={y(pts[i].price)} r={3.5} fill="#22E36B" stroke="#0C1530" strokeWidth={2} />)}
        <circle cx={x(sel)} cy={y(p.price)} r={9} fill="#22E36B" fillOpacity={0.18} />
        <circle cx={x(sel)} cy={y(p.price)} r={5} fill="#22E36B" stroke="#E8EEFF" strokeWidth={2} />
        {datas.map((i) => (
          <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} className="num fill-muted text-[13px]">
            {i === n - 1 ? 'Hoje' : dayDate(meta, pts[i].day)}
          </text>
        ))}
      </svg>
      <p aria-live="polite" className={`pointer-events-none absolute whitespace-nowrap rounded-lg bg-ink px-2.5 py-1 text-xs text-night shadow-[0_4px_14px_rgba(0,0,0,.45)] ${alinhar}`}
        style={{ left: bx, top: Math.max(0, y(p.price) - 38) }}>
        {sel === n - 1 ? 'Hoje' : dayDate(meta, p.day)} · <b className="num">{brl(p.price)}</b> no {p.market}
      </p>
    </>
  );
}
