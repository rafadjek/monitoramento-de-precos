// Quem é consultado hoje no Instagram e no Facebook (funções puras, testadas em social-vez.test.mjs).
// Motivo (12/12/2026): a conferência perfil por perfil (recon/perfis.mjs) mostrou que metade das páginas de Facebook
// cadastradas não posta há meses, e o Bright Data cobra por post trazido, mesmo antigo. Consultar todo mundo todo dia
// esgotava a franquia grátis antes do meio do mês e parava também quem publica oferta.
const DIA = 86400e3;
export const RITMO = { oferta: 16 / 24, posta: 5, parado: 14 }; // dias entre consultas
export const OFERTA_DIAS = 30; // teve oferta lida neste prazo: consulta diária
export const PARADO_DIAS = 45; // sem post há mais que isto: parado

/** Ritmo do perfil. s = { post, oferta, visto } em ISO (qualquer um pode faltar). */
export function ritmo(s, agora = Date.now()) {
  if (s?.oferta && agora - Date.parse(s.oferta) <= OFERTA_DIAS * DIA) return 'oferta';
  if (!s?.post || agora - Date.parse(s.post) <= PARADO_DIAS * DIA) return 'posta'; // sem data conhecida: trata como quem posta
  return 'parado';
}

/** Devolve null (não é a vez) ou { dias, posts }: janela a pedir e quantos posts no serviço que cobra por post.
 *  sempre: rede de mercado (Nevada, STUK, Lourencini), consultada em toda rodada com pelo menos minHoras de distância. */
export function vez(s, { sempre = false, minHoras = 4, maxDias = 7, agora = Date.now() } = {}) {
  const r = ritmo(s, agora);
  if (!s?.visto) return { dias: maxDias, posts: r === 'parado' ? 2 : 6 }; // nunca consultado
  const passou = agora - Date.parse(s.visto);
  if (passou < (sempre ? minHoras / 24 : RITMO[r]) * DIA) return null;
  if (!sempre && r === 'parado') return { dias: RITMO.parado + 1, posts: 2 };
  const dias = Math.min(maxDias, Math.max(1, Math.ceil(passou / DIA + 0.5))); // meio dia de folga
  return { dias, posts: dias <= 2 ? 3 : r === 'posta' ? 4 : 5 }; // ~150 perfis cabem nos 5.000 posts grátis do mês
}
