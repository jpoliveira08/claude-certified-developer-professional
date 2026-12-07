// Model, prices (USD per million tokens), shop data.
export const MODEL = 'claude-haiku-5-5';
export const PROMPT_VERSION = 'v1';

// Prices checked on platform.claude.com/docs/en/about-claude/pricing (2026-12-06).
// Haiku 5.5 uses higher rates when the prompt (input + cache reads + cache writes) is over 100K tokens.
export const PRICE_SOURCE = 'platform.claude.com/docs/en/about-claude/pricing, checked 2026-12-06';
const LONG_PROMPT_TOKENS = 100_000;
const PRICES = {
  short: { input: 0.1, output: 0.5, cacheWrite5m: 0.125, cacheRead: 0.01 },
  long: { input: 0.5, output: 2.5, cacheWrite5m: 0.625, cacheRead: 0.05 },
};

export interface Usage {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

export function costOf(u: Usage): number {
  const promptTokens = u.input + u.cacheRead + u.cacheWrite;
  const p = promptTokens > LONG_PROMPT_TOKENS ? PRICES.long : PRICES.short;
  const usd = u.input * p.input + u.output * p.output + u.cacheWrite * p.cacheWrite5m + u.cacheRead * p.cacheRead;
  return usd / 1_000_000;
}

export interface Service {
  id: string;
  name: string;
  price: number;
  minutes: number;
}

export const SHOP = {
  name: 'Barbearia Navalha',
  timezone: 'America/Sao_Paulo',
  // index = JS weekday (0 = Sunday). null = closed.
  hours: {
    0: null,
    1: ['09:00', '19:00'],
    2: ['09:00', '19:00'],
    3: ['09:00', '19:00'],
    4: ['09:00', '19:00'],
    5: ['09:00', '19:00'],
    6: ['09:00', '17:00'],
  } as Record<number, [string, string] | null>,
  slotMinutes: 30,
  services: [
    { id: 'corte', name: 'Corte', price: 35, minutes: 30 },
    { id: 'barba', name: 'Barba', price: 25, minutes: 20 },
    { id: 'corte_barba', name: 'Corte + barba', price: 55, minutes: 50 },
    { id: 'pigmentacao', name: 'Pigmentação', price: 80, minutes: 60 },
  ] as Service[],
};

export const findService = (id: string): Service | undefined => SHOP.services.find((s) => s.id === id);

// S05 breaker fallback: static FAQ built from SHOP. Sent with no model call while the breaker is open.
const DAY_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const hoursText = (d: number): string => {
  const h = SHOP.hours[d];
  return `${DAY_SHORT[d]} ${h ? `${h[0]}-${h[1]}` : 'fechado'}`;
};
export const FAQ_TEXT = [
  `${SHOP.name}: perguntas frequentes.`,
  `Serviços: ${SHOP.services.map((s) => `${s.name} R$ ${s.price} (${s.minutes} min)`).join(', ')}.`,
  `Horário: ${[1, 2, 3, 4, 5, 6, 0].map(hoursText).join(', ')}.`,
  'Cancelamento e remarcação: com pelo menos 2h de antecedência.',
  'Pagamento: Pix, cartão ou dinheiro, no local.',
  'Estacionamento: rua de trás, sem custo.',
  'Nosso sistema de agendamento está instável agora. Tente de novo em alguns minutos ou aguarde um barbeiro.',
].join('\n');
