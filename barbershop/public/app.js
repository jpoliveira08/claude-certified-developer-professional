// Shared UI for /, /barber and /obs. Vanilla JS, polling only.
const CSS = `
*{box-sizing:border-box} body{font:14px system-ui,sans-serif;margin:0;background:#eee5dd;color:#111}
header{background:#075e54;color:#fff;padding:10px 14px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}
button{cursor:pointer}
.chat-wrap{max-width:560px;margin:0 auto;display:flex;flex-direction:column;height:calc(100vh - 50px);background:#fff}
.form-row{display:flex;gap:6px;padding:8px;background:#f0f0f0;flex-wrap:wrap}
.form-row input{flex:1;min-width:110px;padding:6px}
.log{display:flex;flex-direction:column;gap:6px;padding:10px;overflow:auto;flex:1}
.row{display:flex}.row.mine{justify-content:flex-end}
.bubble{max-width:75%;background:#fff;padding:6px 9px;border-radius:8px;white-space:pre-wrap;box-shadow:0 1px 1px #0002}
.mine .bubble{background:#dcf8c6}
.meta{font-size:11px;color:#667;text-align:right;margin-top:2px}
.ticks{margin-left:4px;color:#999}.ticks.read{color:#34b7f1}
.sys{align-self:center;background:#fff8c5;padding:4px 8px;border-radius:6px;font-size:12px}
.typing{padding:4px 12px;color:#555;font-style:italic}
.composer{display:flex;gap:6px;padding:8px;background:#f0f0f0}.composer input{flex:1;padding:8px}
.bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 12px;background:#fff;border-bottom:1px solid #ddd}
main{display:grid;grid-template-columns:260px 1fr 340px;gap:10px;padding:10px;height:calc(100vh - 110px)}
.panel{background:#fff;border-radius:6px;padding:8px;overflow:auto;display:flex;flex-direction:column;gap:6px}
.item{padding:6px;border-bottom:1px solid #eee;cursor:pointer}.item.sel{background:#e8f5e9}
.badge{font-size:11px;background:#ddd;padding:1px 5px;border-radius:4px;margin-left:4px}.badge.red{background:#e53935;color:#fff}
.muted{color:#777;font-size:12px}
.day h4{margin:8px 0 4px}.bk{padding:4px 0;border-bottom:1px dashed #ddd}
.acts button{font-size:11px;margin-left:4px}
.toggle{font-size:12px}
.settings fieldset{border:1px solid #ddd;border-radius:6px;padding:4px 8px;display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.settings label{display:flex;gap:4px;align-items:center}
.rate{display:flex;gap:4px;margin-top:4px}.rate button{font-size:12px}.rate button.on{background:#075e54;color:#fff}
#flash{position:fixed;bottom:12px;left:50%;transform:translateX(-50%);background:#222;color:#fff;padding:8px 14px;border-radius:6px}
nav button{margin-right:4px}nav button.on{font-weight:bold;text-decoration:underline}
.split{display:grid;grid-template-columns:300px 1fr;gap:12px;padding:10px}.col{display:flex;flex-direction:column;gap:6px;min-width:0}
.line{padding:3px 0}.tool{font:12px ui-monospace,monospace;color:#555;margin-left:12px;word-break:break-all}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;padding:10px}
.card{background:#fff;padding:12px;border-radius:6px;display:flex;flex-direction:column}.big{font-size:22px;font-weight:600}
table{border-collapse:collapse;background:#fff;margin:6px 0}th,td{border:1px solid #ddd;padding:4px 8px;text-align:left}
#view{padding:10px}
.span{padding:2px 0;border-left:2px solid #bbb;padding-left:6px;margin:2px 0}
`;
document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));

const $ = (sel) => document.querySelector(sel);
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
};

// api(path) = GET; api(path, body) = POST with JSON body
async function api(path, body) {
  const res = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

const money = (n) => `US$ ${Number(n || 0).toFixed(5)}`;
const pct = (x) => (x == null ? '—' : `${(x * 100).toFixed(1)}%`);
const ms = (n) => (n == null ? '—' : `${Math.round(n)} ms`);
const hhmm = (ts) => ts.slice(11, 16);
const safe = (fn) => () => fn().catch((e) => console.error(e));
const addDay = (date, i) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + i);
  return d.toISOString().slice(0, 10);
};

function flash(msg) {
  let t = $('#flash');
  if (!t) {
    t = h('div', { id: 'flash' });
    document.body.append(t);
  }
  t.textContent = msg;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.remove(), 2500);
}

// onRate is passed only on /barber; it adds 👍/👎 under agent replies (S23)
function renderThread(box, data, onRate) {
  box.replaceChildren(
    ...data.messages.map((m) => {
      if (m.sender === 'system') return h('div', { class: 'sys' }, m.text);
      const mine = m.sender === 'customer';
      const ticks = mine ? h('span', { class: `ticks ${m.status === 'read' ? 'read' : ''}` }, m.status === 'sent' ? '✓' : '✓✓') : null;
      const rate = onRate && m.sender === 'agent' ? h('div', { class: 'rate' }, rateButton(m, 1, '👍', onRate), rateButton(m, -1, '👎', onRate)) : null;
      return h(
        'div',
        { class: `row ${mine ? 'mine' : ''}` },
        h('div', { class: 'bubble' }, m.sender === 'barber' ? h('small', {}, 'barbeiro · ') : null, m.text, rate, h('div', { class: 'meta' }, hhmm(m.ts), ticks)),
      );
    }),
  );
  box.scrollTop = box.scrollHeight;
}

// S23 kappa labels: one 👍 or 👎 button; the one already chosen is highlighted
const rateButton = (m, value, label, onRate) => h('button', { class: m.rating === value ? 'on' : '', onclick: () => onRate(m.id, value) }, label);

// ---------- /  customer chat ----------
async function initChat() {
  const personas = await api('/api/personas');
  const sel = $('#persona');
  sel.append(h('option', { value: '' }, '— digitar livremente —'), ...personas.map((p) => h('option', { value: p.id }, p.name)));
  const log = $('#log');
  let conv = null;
  let script = [];
  let turn = 0;
  let lastKey = '';

  const start = async (phone, name) => {
    conv = await api('/api/session', { phone, name });
    lastKey = '';
    log.replaceChildren();
  };
  const send = async (text) => {
    if (!conv) await start($('#phone').value, $('#name').value || 'Cliente');
    await api('/api/chat', { conversation_id: conv.id, text });
  };

  sel.addEventListener('change', async () => {
    const p = personas.find((x) => x.id === sel.value);
    script = p ? p.script : [];
    turn = 0;
    if (p) {
      $('#phone').value = p.phone;
      $('#name').value = p.name;
      await start(p.phone, p.name).catch((e) => flash(e.message));
    }
  });
  $('#start').addEventListener('click', () => start($('#phone').value, $('#name').value || 'Cliente').catch((e) => flash(e.message)));
  $('#next').addEventListener('click', () => {
    if (turn >= script.length) return flash('Roteiro terminado');
    send(script[turn++]).catch((e) => flash(e.message));
  });
  $('#form').addEventListener('submit', (e) => {
    e.preventDefault();
    const t = $('#text');
    const text = t.value.trim();
    if (!text) return;
    t.value = '';
    send(text).catch((e) => flash(e.message));
  });
  // S08 memory_notes: delete this conversation's messages and clear the screen
  $('#reset').addEventListener('click', () => {
    if (!conv) return flash('Inicie uma conversa primeiro');
    api(`/api/conversations/${conv.id}/reset-history`, {})
      .then(() => {
        lastKey = '';
        log.replaceChildren();
      })
      .catch((e) => flash(e.message));
  });
  // S09 concurrent_messages: three messages back-to-back (the server queues the turns)
  const BURST = ['Oi, tem horário amanhã?', 'Quanto custa um corte?', 'E a barba?'];
  $('#burst').addEventListener('click', async () => {
    try {
      for (const text of BURST) await send(text);
    } catch (e) {
      flash(e.message);
    }
  });

  setInterval(
    safe(async () => {
      if (!conv) return;
      const data = await api(`/api/conversations/${conv.id}/messages`);
      $('#typing').hidden = !data.typing;
      // S14 streaming: show the partial reply in the typing bubble
      $('#typing-text').textContent = data.partial || 'digitando…';
      const key = JSON.stringify(data.messages) + data.typing;
      if (key !== lastKey) {
        lastKey = key;
        renderThread(log, data);
      }
    }),
    800,
  );
}

// ---------- /barber ----------
async function initBarber() {
  let selectedId = null;
  let queue = [];
  let lastQueue = '';
  let lastThread = '';
  let lastCal = '';

  // S01-S26 settings: one control per key in barber.html (data-setting="key"); the server rejects bad values
  const tg = await api('/api/toggles');
  for (const el of document.querySelectorAll('[data-setting]')) {
    const key = el.dataset.setting;
    if (el.type === 'checkbox') el.checked = tg[key] === 1;
    else el.value = tg[key];
    el.addEventListener('change', () => {
      const value = el.type === 'checkbox' ? (el.checked ? 1 : 0) : el.value;
      api('/api/toggles', { [key]: value }).catch((e) => flash(e.message));
    });
  }

  const advance = async (days, hours) => {
    const r = await api('/api/clock/advance', { days, hours });
    flash(`Relógio: ${r.now} · lembretes enviados: ${r.reminders_sent}`);
    lastCal = '';
    lastQueue = '';
  };
  $('#adv-1h').addEventListener('click', () => advance(0, 1).catch((e) => flash(e.message)));
  $('#adv-1d').addEventListener('click', () => advance(1, 0).catch((e) => flash(e.message)));
  $('#adv-7d').addEventListener('click', () => advance(7, 0).catch((e) => flash(e.message)));

  $('#takeover').addEventListener('click', async () => {
    const c = queue.find((x) => x.id === selectedId);
    if (!c) return;
    await api(`/api/conversations/${c.id}/takeover`, { paused: !c.agent_paused });
    lastQueue = '';
    lastThread = '';
  });
  $('#reply-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const el = $('#reply');
    const text = el.value.trim();
    if (!text || !selectedId) return;
    el.value = '';
    await api(`/api/conversations/${selectedId}/reply`, { text });
    lastThread = '';
  });

  const pollQueue = async () => {
    queue = await api('/api/conversations');
    $('#takeover').textContent = queue.find((x) => x.id === selectedId)?.agent_paused ? 'Devolver ao agente' : 'Assumir conversa';
    const key = JSON.stringify(queue) + selectedId;
    if (key === lastQueue) return;
    lastQueue = key;
    $('#queue').replaceChildren(
      ...queue.map((c) =>
        h(
          'div',
          {
            class: `item ${c.id === selectedId ? 'sel' : ''}`,
            onclick: () => {
              selectedId = c.id;
              lastThread = '';
              lastQueue = '';
            },
          },
          h('strong', {}, c.customer_name),
          c.handoff ? h('span', { class: 'badge red' }, 'HANDOFF') : null,
          c.agent_paused ? h('span', { class: 'badge' }, 'PAUSADO') : null,
          h('div', { class: 'muted' }, `${c.phone} · ${c.active_bookings} agendamento(s)`),
          h('div', { class: 'muted' }, c.last_text || '—'),
        ),
      ),
    );
  };

  // S23 kappa labels: save a 👍/👎 on an agent reply, then redraw the thread
  const rate = (messageId, rating) =>
    api(`/api/messages/${messageId}/rate`, { rating })
      .then(() => {
        lastThread = '';
      })
      .catch((e) => flash(e.message));

  const pollThread = async () => {
    if (!selectedId) return;
    const data = await api(`/api/conversations/${selectedId}/messages`);
    $('#typing-b').hidden = !data.typing;
    const key = JSON.stringify(data);
    if (key === lastThread) return;
    lastThread = key;
    const c = data.conversation;
    $('#thread-title').textContent = `${c.customer_name} · ${c.phone} · ${c.agent_paused ? 'você no controle' : 'agente respondendo'}`;
    renderThread($('#thread'), data, rate);
  };

  // S17 approval_gate: Aprovar / Negar for the agent's pending cancel or reschedule
  let lastPending = '';
  const decide = (p, approve) => () =>
    api(`/api/pending/${p.id}`, { approve })
      .then(() => {
        lastPending = '';
        lastThread = '';
        lastQueue = '';
      })
      .catch((e) => flash(e.message));

  const pollPending = async () => {
    const list = await api('/api/pending');
    const key = JSON.stringify(list);
    if (key === lastPending) return;
    lastPending = key;
    $('#pending').replaceChildren(
      ...(list.length
        ? list.map((p) =>
            h(
              'div',
              { class: 'bk' },
              h('div', {}, `${p.action} · agendamento #${p.booking_id} · conversa #${p.conversation_id}`),
              p.new_starts_at ? h('div', { class: 'muted' }, `novo horário: ${p.new_starts_at}`) : null,
              h('div', { class: 'acts' }, h('button', { onclick: decide(p, true) }, 'Aprovar'), h('button', { onclick: decide(p, false) }, 'Negar')),
            ),
          )
        : [h('div', { class: 'muted' }, 'nenhuma aprovação pendente')]),
    );
  };

  const pollCal = async () => {
    const data = await api('/api/calendar?days=7');
    const key = JSON.stringify(data);
    if (key === lastCal) return;
    lastCal = key;
    const byDay = {};
    for (const b of data.bookings) (byDay[b.starts_at.slice(0, 10)] ??= []).push(b);
    const act = (b, status) => async () => {
      await api(`/api/bookings/${b.id}/status`, { status });
      lastCal = '';
    };
    const days = Array.from({ length: data.days }, (_, i) => addDay(data.from, i));
    $('#cal').replaceChildren(
      ...days.map((day) => {
        const label = new Date(`${day}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
        const items = byDay[day] || [];
        return h(
          'div',
          { class: 'day' },
          h('h4', {}, label + (day === data.from ? ' · hoje' : '')),
          ...items.map((b) =>
            h(
              'div',
              { class: 'bk' },
              h('span', {}, hhmm(b.starts_at)),
              ' ',
              h('strong', {}, b.customer_name),
              ` · ${b.service} `,
              h('span', { class: 'badge' }, b.status),
              b.status === 'confirmed'
                ? h(
                    'span',
                    { class: 'acts' },
                    h('button', { onclick: act(b, 'completed') }, 'Concluído'),
                    h('button', { onclick: act(b, 'no_show') }, 'Não veio'),
                    h('button', { onclick: act(b, 'cancelled') }, 'Cancelar'),
                  )
                : null,
            ),
          ),
          items.length ? null : h('div', { class: 'muted' }, 'sem agendamentos'),
        );
      }),
    );
  };

  const tick = async () => {
    const { now } = await api('/api/clock');
    $('#now').textContent = now;
  };

  await Promise.all([tick(), pollQueue(), pollCal()]);
  setInterval(safe(tick), 2000);
  setInterval(safe(pollQueue), 1000);
  setInterval(safe(pollThread), 800);
  setInterval(safe(pollCal), 2500);
  setInterval(safe(pollPending), 1000);
}

// ---------- /obs ----------
async function initObs() {
  const views = { conversas: viewConversations, trace: viewTrace, custo: viewCost, saude: viewHealth };
  const nav = $('#tabs');
  const show = (name, arg) => {
    nav.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.t === name));
    history.replaceState(null, '', name === 'trace' && arg ? `#trace=${arg}` : `#${name}`);
    views[name](arg).catch((e) => $('#view').replaceChildren(h('p', {}, `Erro: ${e.message}`)));
  };
  for (const name of Object.keys(views)) nav.append(h('button', { 'data-t': name, onclick: () => show(name) }, name));
  window.showTrace = (id) => show('trace', id);
  const hash = location.hash.slice(1);
  if (hash.startsWith('trace=')) show('trace', hash.slice(6));
  else show(views[hash] ? hash : 'conversas');
}

async function viewConversations() {
  const list = await api('/api/obs/conversations');
  const right = h('div', { class: 'col' }, h('p', { class: 'muted' }, 'Escolha uma conversa.'));
  const left = h(
    'div',
    { class: 'col' },
    ...list.map((c) =>
      h(
        'div',
        { class: 'item', onclick: () => openConv(c.id, right) },
        h('strong', {}, c.customer_name),
        ` · ${c.turns} turno(s) · ${money(c.cost_usd)}`,
        c.handoff ? h('span', { class: 'badge red' }, 'handoff') : null,
      ),
    ),
  );
  $('#view').replaceChildren(h('div', { class: 'split' }, left, right));
}

async function openConv(id, into) {
  const d = await api(`/api/obs/conversations/${id}`);
  into.replaceChildren(
    h('h3', {}, `${d.conversation.customer_name} · ${d.conversation.phone}`),
    h('h4', {}, 'Turnos (clique para ver o trace)'),
    ...d.traces.map((t) =>
      h('div', { class: 'item', onclick: () => window.showTrace(t.trace_id) }, `${t.trace_id.slice(0, 8)} · ${t.tool_calls} tool call(s) · ${money(t.cost_usd)} · ${t.started.slice(11, 19)}`),
    ),
    h('h4', {}, 'Transcrição'),
    ...d.messages.flatMap((m) => [
      ...(m.sender === 'agent'
        ? d.events
            .filter((e) => e.trace_id === m.trace_id)
            .map((e) => h('div', { class: 'tool' }, `${e.kind === 'tool_call' ? '→' : e.kind === 'tool_result' ? '←' : '!'} ${e.kind}: ${String(e.payload_json).slice(0, 220)}`))
        : []),
      h('div', { class: 'line' }, h('b', {}, `${m.sender}: `), m.text, h('small', { class: 'muted' }, ` ${m.ts}`)),
    ]),
  );
}

async function viewTrace(id = '') {
  const input = h('input', { value: id, size: 40, placeholder: 'trace_id' });
  const out = h('div', {});
  $('#view').replaceChildren(
    h('div', { style: 'padding:10px' }, input, h('button', { onclick: () => window.showTrace(input.value.trim()) }, 'abrir'), out),
  );
  if (!id) return;
  const t = await api(`/api/obs/traces/${id}`);
  out.replaceChildren(
    h('p', {}, `total ${ms(t.total_ms)} · ${money(t.cost_usd)} · conversa #${t.conversation_id}`),
    ...t.spans.map((s) =>
      h(
        'div',
        { class: 'span', style: `margin-left:${s.depth * 24}px` },
        h('code', {}, `+${Math.round(s.offset_ms)}ms`),
        ' ',
        h('b', {}, s.kind),
        s.latency_ms != null ? ` · ${ms(s.latency_ms)}` : '',
        s.input_tokens != null ? ` · in ${s.input_tokens} out ${s.output_tokens} cache r${s.cache_read_tokens}/w${s.cache_write_tokens} · ${money(s.cost_usd)}` : '',
        s.payload ? h('details', {}, h('summary', {}, 'payload'), h('pre', {}, JSON.stringify(s.payload, null, 2))) : null,
      ),
    ),
  );
}

function table(head, rows) {
  return h(
    'table',
    {},
    h('tr', {}, ...head.map((x) => h('th', {}, x))),
    ...rows.map((r) => h('tr', {}, ...r.map((x) => h('td', {}, x ?? '—')))),
  );
}

async function viewCost() {
  const c = await api('/api/obs/cost');
  const t = c.totals;
  $('#view').replaceChildren(
    h('p', {}, `Total ${money(t.c)} · cache hit rate ${pct(t.cache_hit_rate)} (lidos ${t.r} · escritos ${t.w} · entrada sem cache ${t.i} tokens)`),
    h('h4', {}, 'Por conversa'),
    table(
      ['cliente', 'chamadas LLM', 'in', 'out', 'cache lido', 'cache escrito', 'custo'],
      c.per_conversation.map((r) => [r.name, r.llm_calls, r.input_tokens, r.output_tokens, r.cache_read_tokens, r.cache_write_tokens, money(r.cost_usd)]),
    ),
    h('h4', {}, 'Por agendamento'),
    table(
      ['id', 'serviço', 'horário', 'status', 'turnos', 'custo'],
      c.per_booking.map((r) => [r.booking_id, r.service, r.starts_at, r.status, r.turns, money(r.cost_usd)]),
    ),
    h('small', { class: 'muted' }, `Preços: ${c.price_source}`),
  );
}

async function viewHealth() {
  const x = await api('/api/obs/health');
  const card = (label, value, note = '') =>
    h('div', { class: 'card' }, h('small', { class: 'muted' }, label), h('div', { class: 'big' }, value), h('small', { class: 'muted' }, note));
  $('#view').replaceChildren(
    h(
      'div',
      { class: 'cards' },
      card('Sucesso de agendamento', pct(x.booking_success_rate), `${x.booking_attempts} tentativas de book`),
      card('Taxa de handoff', pct(x.handoff_rate)),
      card('Duplo agendamento', String(x.double_bookings), 'deve ser 0'),
      card('Taxa de erro em tools', pct(x.tool_error_rate)),
      card('Latência LLM p50 / p95', `${ms(x.llm_latency_ms.p50)} / ${ms(x.llm_latency_ms.p95)}`, `${x.llm_calls} chamadas`),
      card('Latência do turno p50 / p95', `${ms(x.turn_latency_ms.p50)} / ${ms(x.turn_latency_ms.p95)}`),
      card('Custo total', money(x.total_cost_usd)),
    ),
  );
}

const page = document.body.dataset.page;
({ chat: initChat, barber: initBarber, obs: initObs })[page]?.().catch((e) => console.error(e));
