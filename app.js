'use strict';
/* Portal Horizonte — front-end (sem dependências externas) */

const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const num = v => v == null ? '—' : nf0.format(v);
const num1 = v => v == null ? '—' : nf1.format(v);
const pct = (v, d = 1) => v == null || !isFinite(v) ? '—' : (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';
const moeda = v => v == null ? '—' : brl.format(v);
const moeda0 = v => v == null ? '—' : 'R$ ' + nf0.format(v);
const CORES = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)'];

const estado = { me: null, filtros: null, de: '', ate: '', equipe: '' };

/* ------------------------------------------------------------------ API */
async function api(caminho, opts = {}) {   /* nuvem: nuvem.js responde no lugar do server.py */
  try { return await nuvem.api(caminho, opts); }
  catch (e) {
    if (e.status === 401 && !caminho.startsWith('/api/login')) { estado.me = null; telaLogin(); throw new Error('sessão'); }
    throw e;
  }
}
const xfQ = () => Object.keys(estado.xf || {}).length ? { x: JSON.stringify(estado.xf) } : {};
const qs = extra => new URLSearchParams({ de: estado.de, ate: estado.ate, equipe: estado.equipe, ...xfQ(), ...(extra || {}) }).toString();
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.append(t); setTimeout(() => t.remove(), 2600); }

/* ------------------------------------------------------------------ login */
function telaLogin(msg = '') {
  $('#raiz').innerHTML = `
  <div class="login"><form class="login-box" id="f-login" autocomplete="off">
    <div class="login-logo"><img src="img/logo-escuro.png" alt="Horizonte Logística"></div>
    <h1>Portal Horizonte</h1>
    <p>Entre com sua matrícula e sua senha. No primeiro acesso, use o código que o administrador lhe passar.</p>
    <label class="campo"><span>Matrícula</span><input name="matricula" inputmode="numeric" required autofocus></label>
    <label class="campo"><span>Senha</span><input name="senha" type="password" maxlength="128" required></label>
    <div class="erro" id="l-erro">${esc(msg)}</div>
    <button class="btn full">Entrar</button>
  </form></div>`;
  $('#f-login').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target), b = e.target.querySelector('button');
    b.disabled = true; $('#l-erro').textContent = '';
    try {
      const r = await api('/api/login', { method: 'POST', body: JSON.stringify({ matricula: f.get('matricula'), senha: f.get('senha') }) });
      if (r.criar_senha) return telaSenha(f.get('matricula'), f.get('senha'));
      await iniciarApp();
    } catch (err) { $('#l-erro').textContent = err.message; b.disabled = false; }
  };
}
/* Com "atual" é o primeiro acesso (ou código do administrador); sem, é a troca pedida no menu */
function telaSenha(matricula, atual) {
  const campo = (n, t, ac) => `<label class="campo"><span>${t}</span><input name="${n}" type="password" maxlength="128" autocomplete="${ac}" required></label>`;
  $('#raiz').innerHTML = `
  <div class="login"><form class="login-box" id="f-senha">
    <div class="login-logo"><img src="img/logo-escuro.png" alt="Horizonte Logística"></div>
    <h1>${atual ? 'Crie sua senha' : 'Trocar senha'}</h1>
    <p>Use pelo menos 8 caracteres, com letras e números.${atual ? ' Nos próximos acessos, entre com ela.' : ''}</p>
    ${atual ? '' : campo('atual', 'Senha atual', 'current-password')}
    ${campo('nova', 'Senha nova', 'new-password')}${campo('repete', 'Repita a senha nova', 'new-password')}
    <div class="erro" id="l-erro"></div>
    <button class="btn full">Salvar e entrar</button>
    <button type="button" class="btn sec full" id="s-volta" style="margin-top:8px">Voltar</button>
  </form></div>`;
  $('#f-senha input').focus();
  $('#s-volta').onclick = () => atual ? telaLogin() : iniciarApp();
  $('#f-senha').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target), b = e.target.querySelector('button');
    if (f.get('nova') !== f.get('repete')) { $('#l-erro').textContent = 'As duas senhas novas estão diferentes.'; return; }
    b.disabled = true; $('#l-erro').textContent = '';
    try {
      await api('/api/login/senha', { method: 'POST', body: JSON.stringify({ matricula, atual: atual || f.get('atual'), nova: f.get('nova') }) });
      await iniciarApp(); toast('Senha salva');
    } catch (err) { $('#l-erro').textContent = err.message; b.disabled = false; }
  };
}

/* ------------------------------------------------------------------ menu */
const ic = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  alvo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  mapa: '<path d="M9 4l6 2 6-2v16l-6 2-6-2-6 2V6z"/><path d="M9 4v16M15 6v16"/>',
  pessoa: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  caixa: '<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7"/>',
  caminhao: '<path d="M2 6h12v10H2zM14 10h4l4 3v3h-8z"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  balanca: '<path d="M12 3v18M5 21h14M6 7h12M6 7l-3 7h6zM18 7l-3 7h6z"/>',
  fone: '<path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  lapis: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
  banco: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  grupo: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c.8-3.5 3-5 6-5s5.2 1.5 6 5M15 15c2.8 0 4.6 1.4 5.5 4"/>',
  van: '<path d="M4 17H2V7a1 1 0 0 1 1-1h11l4 5 4 1.5V17h-2M8 17h8"/><path d="M13 6v5h5"/><circle cx="6" cy="17.5" r="2"/><circle cx="18" cy="17.5" r="2"/>',
  cama: '<path d="M3 18V8M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/>',
};
const svg = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ic[n]}</svg>`;

function itensMenu() {
  const me = estado.me;
  if (me.perfil === 6) return [['Minha área', [['rd-escala', 'Minha escala', 'calendario'], ['rd-extra', 'Lançar viagem extra', 'caminhao'], ['rd-rv', 'Minha RV', 'moeda'],
    ['rd-pernoites', 'Meus pernoites', 'cama'], ['rd-ferias', 'Minhas férias', 'sol']]]];
  const g = [
    ['Indicadores', [
      ['home', 'Visão geral', 'home'], ['otif', 'OTIF Geral', 'alvo'], ['otif-td', 'OTIF por TD / Área', 'mapa'],
      ['supervisor', me.ve_tudo ? 'OTIF por Supervisor' : 'OTIF da minha equipe', 'pessoa'],
      ['not-delivered', 'Not Delivered', 'caixa'], ['transito', 'Trânsito', 'caminhao'],
      ['falta-sobra', 'Falta e Sobra', 'balanca'], ['sav', "SAV's", 'fone'], ['falsa', 'Falsa inadimplência', 'moeda'], ['agregados', 'Agregados', 'van'], ['pernoites', 'Pernoites', 'cama']]],
    ['Lançamentos', [['impactos', 'Motivos / Impactos', 'lapis'],
      ['viagem-agregado', 'Viagem de agregado', 'van'], ['hospedagem', 'Solicitação de hospedagem', 'cama']]],
  ];
  if (me.perfil === 1) g.push(['Redespacho · Indicadores', [['rd-faturamento', 'Faturamento', 'moeda'], ['rd-lancar', 'Lançar viagem', 'caminhao'], ['rd-escala', 'Escala', 'calendario'], ['rd-rv', 'RV dos motoristas', 'moeda'],
    ['rd-extras', rdRotuloExtras(), 'moeda'], ['rd-pernoites', 'Diárias de pernoite', 'cama'], ['rd-ferias', 'Férias', 'sol']]]);
  if (me.perfil === 1) g.push(['Administração', [['usuarios', 'Usuários e perfis', 'grupo'], ['fontes', 'Fontes de dados', 'banco']]]);
  return g;
}

function montarLayout() {
  const me = estado.me;
  $('#raiz').innerHTML = `
  <div class="app" id="app">
    <aside class="lateral">
      <div class="marca"><img src="img/logo-escuro.png" alt="Horizonte Logística"></div>
      <nav class="menu">${itensMenu().map(([t, itens]) => `<h6>${t}</h6>` + itens.map(([r, n, i, tag]) =>
        `<a href="#${r}" data-r="${r}" class="${tag ? 'breve' : ''}">${svg(i)}<span>${n}</span>${tag ? `<span class="tag">${tag}</span>` : ''}</a>`).join('')).join('')}</nav>
      <div class="perfil-box"><b>${esc(me.nome)}</b>Matrícula ${esc(me.matricula)}<br>${estado.filtros.atualizado ? `<small>Dados de ${esc(estado.filtros.atualizado)}</small><br>` : ''}
        <span class="pill">${esc(me.perfil_nome)}${me.equipe ? ' · ' + esc(me.equipe) : ''}</span>
        <div style="overflow:hidden"><a id="sair">Sair</a><a id="trocar" style="float:left">Trocar senha</a></div></div>
    </aside>
    <main class="principal">
      <header class="topo">
        <button class="btn sec menu-btn" id="abrir-menu">☰</button>
        <h2 id="titulo">—</h2>
        <div class="filtros">
          <label class="f-data">De <input type="date" id="f-de"></label>
          <label class="f-data">Até <input type="date" id="f-ate"></label>
          ${me.ve_tudo ? `<label>Equipe <select id="f-eq"><option value="">Todas</option>${estado.filtros.equipes.map(e => `<option>${esc(e)}</option>`).join('')}</select></label>`
            : me.perfil === 6 ? '' : `<span class="chip">Equipe: ${esc(me.equipe || '—')}</span>`}
        </div>
      </header>
      <section class="conteudo" id="conteudo"></section>
    </main>
  </div>`;
  $('#f-de').min = $('#f-ate').min = estado.filtros.data_min || ''; $('#f-de').max = $('#f-ate').max = estado.filtros.data_max || '';
  $('#f-de').onchange = $('#f-ate').onchange = () => { estado.de = $('#f-de').value; estado.ate = $('#f-ate').value; guardarDatas(); rota(); };
  if ($('#f-eq')) $('#f-eq').onchange = () => { estado.equipe = $('#f-eq').value; rota(); };
  $('#sair').onclick = async () => { await api('/api/logout', { method: 'POST', body: '{}' }).catch(() => {}); location.hash = ''; telaLogin(); };
  $('#trocar').onclick = () => telaSenha(me.matricula);
  $('#abrir-menu').onclick = () => $('#app').classList.toggle('aberto');
}

/* ------------------------------------------------------------------ componentes */
const kpi = (t, v, s = '', o = {}) => `<div class="kpi ${o.destaque ? 'destaque' : ''}"><div class="t">${t}</div><div class="v num">${v}</div>
  ${s ? `<div class="s">${s}</div>` : ''}${o.barra != null ? `<div class="barra"><i style="width:${Math.max(0, Math.min(100, o.barra * 100))}%"></i></div>` : ''}</div>`;
const painel = (titulo, corpo, cls = 'c6', acoes = '') => `<div class="painel ${cls}"><h3>${titulo}${acoes ? `<span class="acoes">${acoes}</span>` : ''}</h3>${corpo}</div>`;

/* Cores do OTIF — mesmas faixas da formatação condicional do Power BI */
const OTIF_CORES = { verde: '#28A745', amarelo: '#FAB404', vermelho: '#F1001F' };
const corOtif = v => v == null ? '#c5ced8' : v >= 0.975 ? OTIF_CORES.verde : v >= 0.5 ? OTIF_CORES.amarelo : OTIF_CORES.vermelho;
const legOtif = `<div class="leg"><span style="--c:${OTIF_CORES.verde}">≥ 97,5%</span><span style="--c:${OTIF_CORES.amarelo}">50% a 97,49%</span><span style="--c:${OTIF_CORES.vermelho}">&lt; 50%</span></div>`;

function barras(itens, { fmt = num, max, cor = 'var(--s1)', corFn, extra } = {}) {
  if (!itens.length) return '<div class="vazio">Sem dados no filtro.</div>';
  const m = max ?? (Math.max(...itens.map(i => i.v || 0), 0) || 1);
  return `<div class="barras">${itens.map(i => `<div class="l" title="${esc(i.n)}"><span class="n">${esc(i.n)}</span>
    <span class="b"><i style="width:${(i.v || 0) / m * 100}%;background:${i.c || (corFn ? corFn(i.v) : cor)}"></i></span>
    <span class="x num">${fmt(i.v)}${extra ? `<small>${extra(i)}</small>` : ''}</span></div>`).join('')}</div>`;
}

/* Colunas verticais (como o gráfico de colunas do Power BI) */
function colunas(itens, { fmt = v => pct(v), corFn = corOtif, min = 0 } = {}) {
  if (!itens.length) return '<div class="vazio">Sem dados no filtro.</div>';
  const vals = itens.map(i => i.v ?? 0), mx = Math.max(...vals, 0) || 1;
  const base = Math.min(min, ...vals);
  const h = v => Math.max(2, ((v ?? 0) - base) / ((mx - base) || 1) * 100);
  return `<div class="colunas" style="--n:${itens.length}">${itens.map(i => `<div class="col" title="${esc(i.n)}: ${fmt(i.v)}">
    <span class="cv num">${fmt(i.v)}</span><span class="cb"><i style="height:${h(i.v)}%;background:${corFn(i.v)}"></i></span>
    <span class="cn">${esc(i.n)}</span></div>`).join('')}</div>`;
}
function barrasDuplas(itens, a, b, fmt = moeda) {
  if (!itens.length) return '<div class="vazio">Sem dados no filtro.</div>';
  const m = Math.max(...itens.map(i => Math.max(i[a.k] || 0, i[b.k] || 0)), 0) || 1;
  return `<div class="leg"><span style="--c:${a.c}">${a.n}</span><span style="--c:${b.c}">${b.n}</span></div><div class="barras">${itens.map(i =>
    `<div class="l"><span class="n" title="${esc(i.k)}">${esc(i.k)}</span><span style="display:grid;gap:2px">
      <span class="b" style="height:8px"><i style="width:${(i[a.k] || 0) / m * 100}%;background:${a.c}"></i></span>
      <span class="b" style="height:8px"><i style="width:${(i[b.k] || 0) / m * 100}%;background:${b.c}"></i></span></span>
      <span class="x num" style="font-size:12px">${fmt(i[a.k])}<br><span style="color:var(--sub)">${fmt(i[b.k])}</span></span></div>`).join('')}</div>`;
}

function donut(partes, centro = '', sub = '') {
  const tot = partes.reduce((s, p) => s + (p.v || 0), 0);
  let ang = -Math.PI / 2, arcos = '';
  const R = 60, r = 40, cx = 75, cy = 75;
  if (tot > 0) partes.forEach((p, i) => {
    const f = (p.v || 0) / tot; if (f <= 0) return;
    const a2 = ang + f * Math.PI * 2 - (f >= 1 ? 0.0001 : 0), g = f > .5 ? 1 : 0;
    const P = (rr, a) => `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
    arcos += `<path d="M${P(R, ang)} A${R},${R} 0 ${g} 1 ${P(R, a2)} L${P(r, a2)} A${r},${r} 0 ${g} 0 ${P(r, ang)}Z" fill="${p.c || CORES[i % 5]}" stroke="#fff" stroke-width="1.5"><title>${esc(p.n)}: ${p.fmt ? p.fmt(p.v) : num1(p.v)}</title></path>`;
    ang = a2;
  });
  return `<div class="donut"><svg viewBox="0 0 150 150">${arcos || `<circle cx="75" cy="75" r="50" fill="none" stroke="#eef2f6" stroke-width="20"/>`}
    <text x="75" y="76" text-anchor="middle" font-size="18" font-weight="700" fill="var(--txt)">${esc(centro)}</text>
    <text x="75" y="93" text-anchor="middle" font-size="10" fill="var(--sub)">${esc(sub)}</text></svg>
    <ul>${partes.map((p, i) => `<li><i style="background:${p.c || CORES[i % 5]}"></i>${esc(p.n)}<b class="num">${p.fmt ? p.fmt(p.v) : num1(p.v)}</b></li>`).join('')}</ul></div>`;
}

function linha(pontos, fmt = v => pct(v), W = 640) {
  const vals = pontos.map(p => p.v).filter(v => v != null);
  if (!vals.length) return '<div class="vazio">Sem dados no filtro.</div>';
  const H = 220, L = 46, Rm = 24, T = 18, B = 30;
  let mn = Math.min(...vals), mx = Math.max(...vals);
  const folga = Math.max((mx - mn) * 0.25, 0.01); mn = Math.max(0, mn - folga); mx = Math.min(1, mx + folga);
  if (mx === mn) { mx += .01; mn -= .01; }
  const x = i => L + (pontos.length === 1 ? (W - L - Rm) / 2 : i * (W - L - Rm) / (pontos.length - 1));
  const y = v => T + (1 - (v - mn) / (mx - mn)) * (H - T - B);
  const grade = [0, .25, .5, .75, 1].map(f => mn + f * (mx - mn));
  const pts = pontos.map((p, i) => p.v == null ? null : [x(i), y(p.v), p]).filter(Boolean);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ',' + p[1]).join(' ');
  return `<div class="linha"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    ${grade.map(g => `<line x1="${L}" x2="${W - Rm}" y1="${y(g)}" y2="${y(g)}" stroke="#eef2f6"/><text x="${L - 6}" y="${y(g) + 4}" text-anchor="end">${fmt(g)}</text>`).join('')}
    <path d="${d} L${pts[pts.length - 1][0]},${H - B} L${pts[0][0]},${H - B}Z" fill="var(--s1)" opacity=".08"/>
    <path d="${d}" fill="none" stroke="var(--s1)" stroke-width="2.5"/>
    ${pts.map(([px, py, p]) => `<circle cx="${px}" cy="${py}" r="4" fill="#fff" stroke="var(--s1)" stroke-width="2"><title>${esc(p.n)}: ${fmt(p.v)}</title></circle>
      <text x="${px}" y="${py - 9}" text-anchor="middle" style="fill:var(--txt);font-weight:600">${fmt(p.v)}</text>`).join('')}
    ${pontos.map((p, i) => `<text x="${x(i)}" y="${H - 10}" text-anchor="middle">${esc(p.n)}</text>`).join('')}
  </svg></div>`;
}

/* Tabela com busca e ordenação. cols: [{k, t, f(valor,linha), r:bool}] */
function tabela(id, cols, linhas, { busca = true, limite = 300 } = {}) {
  const st = { q: '', ord: null, dir: 1 };
  const render = () => {
    let ls = linhas;
    if (st.q) { const q = st.q.toLowerCase(); ls = ls.filter(l => cols.some(c => String(l[c.k] ?? '').toLowerCase().includes(q))); }
    if (st.ord) ls = [...ls].sort((a, b) => { const x = a[st.ord], y = b[st.ord]; return (x == null) - (y == null) || (x > y ? 1 : x < y ? -1 : 0) * st.dir; });
    const el = document.getElementById(id); if (!el) return;
    el.querySelector('tbody').innerHTML = ls.slice(0, limite).map(l => `<tr>${cols.map(c => `<td class="${c.r ? 'r num' : ''}">${c.f ? c.f(l[c.k], l) : esc(l[c.k])}</td>`).join('')}</tr>`).join('')
      || `<tr><td colspan="${cols.length}" class="vazio">Nenhum registro.</td></tr>`;
    el.querySelector('.rodape-tab').textContent = `${ls.length} registro(s)${ls.length > limite ? ` · exibindo ${limite}` : ''}`;
  };
  setTimeout(() => {
    const el = document.getElementById(id); if (!el) return;
    el.querySelectorAll('th').forEach(th => th.onclick = () => { const k = th.dataset.k; st.dir = st.ord === k ? -st.dir : 1; st.ord = k; render(); });
    const b = el.querySelector('.busca'); if (b) b.oninput = () => { st.q = b.value; render(); };
    render();
  });
  return `<div id="${id}">${busca ? `<input class="busca" placeholder="Buscar…" style="margin-bottom:8px">` : ''}
    <div class="tab-wrap"><table><thead><tr>${cols.map(c => `<th data-k="${c.k}" class="${c.r ? 'r' : ''}">${c.t}</th>`).join('')}</tr></thead><tbody></tbody></table></div>
    <div class="rodape-tab"></div></div>`;
}

/* ------------------------------------------------------------------ páginas */
const PAG = {};

function kpisOtif(m) {
  return `<div class="kpis linha compacta" style="--n:9">
    ${kpi('OTIF', pct(m.otif), '', { destaque: true, barra: m.otif })}
    ${kpi('VL total', num1(m.vl_total), `${num(m.qt_geral)} NFs`)}
    ${kpi('VL no prazo', num1(m.vl_no_prazo), `${num(m.qt_entregue)} NFs`)}
    ${kpi('VL reprogramado', num1(m.vl_reprogramado), `${num(m.qt_reprogramada)} NFs`)}
    ${kpi('VL devolvido', num1(m.vl_devolvido), `${num(m.qt_devolvida)} NFs`)}
    ${kpi('VL sinistrado', num1(m.vl_sinistrado), `${num(m.qt_sinistrada)} NFs`)}
    ${kpi('% Entregue', pct(m.pct_entregue), '', { barra: m.pct_entregue })}
    ${kpi('% Devolvido', pct(m.pct_devolvido), '', { barra: m.pct_devolvido })}
    ${kpi('% Reprogramado', pct(m.pct_reprogramado), '', { barra: m.pct_reprogramado })}
  </div>`;
}
/* OTIF por supervisor: barras horizontais, cores do BI, do maior para o menor */
const barrasSup = lista => legOtif + barras([...lista].sort((a, b) => (b.otif ?? -1) - (a.otif ?? -1)).map(s => ({ n: s.equipe, v: s.otif, s })),
  { fmt: v => pct(v), max: 1, corFn: corOtif, extra: i => `${num(i.s.qt_geral)} NFs · ${pct(i.s.pct_reprogramado)} reprog.` });
const colunasBR = porBr => legOtif + colunas(porBr.filter(b => b.otif != null).sort((a, b) => b.otif - a.otif).map(b => ({ n: b.br, v: b.otif })));
const otifTxt = v => `<b>${pct(v)}</b>`;
const supCards = (lista) => `<div class="sups">${lista.map(s => `<div class="sup" data-eq="${esc(s.equipe)}">
  <div class="nome">${esc(s.equipe)}</div><div class="v num">${pct(s.otif)}</div>
  <div class="s">${num(s.qt_geral)} entregas · ${pct(s.pct_reprogramado)} reprogramado</div></div>`).join('')}</div>`;
function ligarSupCards() {
  document.querySelectorAll('.sup[data-eq]').forEach(c => c.onclick = () => { location.hash = 'supervisor/' + encodeURIComponent(c.dataset.eq); });
}

PAG.home = { t: 'Visão geral', s: 'Consolidado dos indicadores', async r(el) {
  const d = await api('/api/home?' + qs()), m = d.otif;
  el.innerHTML = `${faixaZap()}<div class="kpis linha" style="--n:8">
      ${kpi('OTIF', pct(m.otif), `${num(m.qt_geral)} entregas`, { destaque: true, barra: m.otif })}
      ${kpi('% Entregue', pct(m.pct_entregue), '', { barra: m.pct_entregue })}
      ${kpi('% Devolvido', pct(m.pct_devolvido), '', { barra: m.pct_devolvido })}
      ${kpi('% Reprogramado', pct(m.pct_reprogramado), '', { barra: m.pct_reprogramado })}
      ${kpi('NFs sem status', num(d.nf_sem_status), 'Not Delivered em aberto')}
      ${kpi('Trânsito', num(d.transito_nf), `${num(d.transito_fora_sla)} fora do SLA / atenção`)}
      ${kpi('Falta', moeda0(d.falta), `Sobra ${moeda0(d.sobra)}`)}
      ${kpi("SAV's", num(d.sav_total), `${num(d.sav_pendente)} pendente(s)`)}
    </div>
    <div class="grade">
      ${painel('OTIF por supervisor <small>clique para abrir</small>', supCards(d.por_supervisor), 'c12')}
      ${painel('Tendência do OTIF <small>mês a mês</small>', linha(d.mensal.map(x => ({ n: x.mes, v: x.otif }))), 'c7')}
      ${painel('Distribuição do volume', donut([
        { n: 'Entregue no prazo', v: m.vl_no_prazo }, { n: 'Not delivered', v: m.vl_not_delivered, c: 'var(--s2)' },
        { n: 'Devolvido', v: m.vl_devolvido, c: 'var(--s3)' }, { n: 'Sinistrado', v: m.vl_sinistrado, c: 'var(--s4)' }], pct(m.otif), 'OTIF'), 'c5')}
    </div>`;
  ligarSupCards();
} };

PAG.otif = { t: 'OTIF Geral', s: 'OTIF Logística — base Folhão', async r(el) {
  const d = await api('/api/otif?' + qs()), m = d.medidas;
  el.innerHTML = kpisOtif(m) + `<div class="grade">
    ${painel('OTIF por supervisor <small>do maior para o menor</small>', barrasSup(d.por_supervisor), 'c12')}
    ${painel('OTIF acumulado do ano <small>por mês de entrega</small>', linha(d.mensal.map(x => ({ n: x.mes, v: x.otif })), undefined, 1200), 'c12')}
    ${painel('OTIF por BR (carro)', colunasBR(d.por_br), 'c12')}
    ${painel('Por BR (carro) <small>detalhe</small>', tabela('t-br', [
      { k: 'br', t: 'BR' }, { k: 'equipe', t: 'Supervisor' }, { k: 'otif', t: 'OTIF', r: 1, f: v => `<span class="chip" style="background:${corOtif(v)}22;color:${v >= 0.5 && v < 0.975 ? '#8a6400' : corOtif(v)}">${pct(v)}</span>` },
      { k: 'qt_geral', t: 'NFs', r: 1, f: num },
      { k: 'qt_devolvida', t: 'Devolvidas', r: 1, f: num }, { k: 'qt_reprogramada', t: 'Reprogramadas', r: 1, f: num },
      { k: 'pct_reprogramado', t: '% Reprog.', r: 1, f: v => pct(v) }], d.por_br.filter(b => !estado.xf.br || xfTem('br', b.br))), 'c12')}
  </div>`;
} };

PAG['otif-td'] = { t: 'OTIF por TD / Área', s: 'Onde estão as reprogramações', async r(el) {
  const d = await api('/api/otif?' + qs()), m = d.medidas;
  el.innerHTML = kpisOtif(m) + `<div class="grade">
    ${painel('OTIF por área <small>do maior para o menor</small>', legOtif + barras([...d.por_area].sort((a, b) => (b.otif ?? -1) - (a.otif ?? -1)).map(a => ({ n: a.area, v: a.otif, q: a.qt })),
      { fmt: v => pct(v), max: 1, corFn: corOtif, extra: i => `${num(i.q)} NFs` }), 'c12')}
    ${painel('OTIF por supervisor <small>do maior para o menor</small>', barrasSup(d.por_supervisor), 'c12')}
    ${painel(`NFs not delivered <small>${num(d.total_not_delivered)} no período</small>`, tabela('t-nd', [
      { k: 'data', t: 'Entrega' }, { k: 'invoice', t: 'NF' }, { k: 'equipe', t: 'Supervisor' }, { k: 'br', t: 'BR' },
      { k: 'retail', t: 'Cliente' }, { k: 'cidade', t: 'Cidade' }, { k: 'vol', t: 'VL', r: 1, f: num1 }, { k: 'base', t: 'Base' }, { k: 'motivo', t: 'Motivo' }], d.not_delivered), 'c12')}
    ${painel('Motivos das NFs not delivered <small>Impactos</small>', barras(d.motivos.map(x => ({ n: x.motivo, v: x.qt })), { cor: 'var(--s3)' }), 'c12')}
  </div>`;
} };

PAG.supervisor = { t: 'OTIF por Supervisor', s: '', async r(el, arg) {
  const me = estado.me;
  const eqs = estado.filtros.equipes;
  const eq = me.ve_tudo ? (arg || estado.equipe || eqs[0]) : me.equipe;
  if (!eq) { el.innerHTML = '<div class="aviso">Seu usuário não está vinculado a uma equipe. Fale com o administrador.</div>'; return; }
  $('#titulo').innerHTML = `OTIF — ${esc(eq)}<small>OTIF Logística da equipe</small>`;
  const d = await api('/api/otif?' + qs({ equipe: eq })), m = d.medidas;
  el.innerHTML = (me.ve_tudo ? `<div class="filtros" style="margin-bottom:12px">${eqs.map(e => `<button class="btn ${e === eq ? '' : 'sec'}" data-eq="${esc(e)}">${esc(e)}</button>`).join('')}</div>` : '')
    + kpisOtif(m) + `<div class="grade">
    ${painel('OTIF por BR (carro)', colunasBR(d.por_br), 'c12')}
    ${painel('OTIF mês a mês', linha(d.mensal.map(x => ({ n: x.mes, v: x.otif })), undefined, 1200), 'c12')}
    ${painel(`NFs not delivered <small>${num(d.total_not_delivered)}</small>`, tabela('t-ndsup', [
      { k: 'data', t: 'Entrega' }, { k: 'invoice', t: 'NF' }, { k: 'br', t: 'BR' }, { k: 'retail', t: 'Cliente' }, { k: 'cidade', t: 'Cidade' },
      { k: 'vol', t: 'VL', r: 1, f: num1 }, { k: 'base', t: 'Base' }, { k: 'motivo', t: 'Motivo' }], d.not_delivered), 'c12')}
  </div>`;
  el.querySelectorAll('button[data-eq]').forEach(b => b.onclick = () => { location.hash = 'supervisor/' + encodeURIComponent(b.dataset.eq); });
} };

PAG['not-delivered'] = { t: 'Not Delivered', s: "Bases de NF's sem status por supervisor", async r(el, arg) {
  const area = arg || '';
  const d = await api('/api/not-delivered?' + qs({ area }));
  el.innerHTML = `<div class="filtros" style="margin-bottom:12px"><label>Área <select id="f-area"><option value="">Todas</option>${d.areas.map(a => `<option ${a === area ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></label>
    <span class="chip">Arquivos: ${d.arquivos.map(esc).join(' · ')}</span></div>
    <div class="kpis">${kpi('NFs sem status', num(d.qt_nf), '', { destaque: true })}${kpi('Volume', num1(d.volume))}${kpi('Com 3+ dias de atraso', num(d.acima_3_dias), 'Medida "QtdNotasAcimaDe10" do BI usa ≥ 3 dias')}</div>
    <div class="grade">
      ${painel('Por supervisor', barrasDuplas(d.por_supervisor, { k: 'qt', n: 'NFs', c: 'var(--s1)' }, { k: 'acima_3', n: '3+ dias', c: 'var(--s4)' }, num), 'c6')}
      ${painel('Por área', barras(d.por_area.map(a => ({ n: a.k, v: a.qt }))), 'c6')}
      ${painel('Notas', tabela('t-nfs', [
        { k: 'dias', t: 'Dias atraso', r: 1, f: v => v == null ? '—' : `<span class="chip ${v >= 3 ? 'ru' : 'al'}">${num(v)}</span>` },
        { k: 'supervisor', t: 'Supervisor' }, { k: 'data', t: 'Entrega' }, { k: 'invoice', t: 'NF' }, { k: 'br', t: 'BR' },
        { k: 'retail', t: 'Cliente' }, { k: 'cidade', t: 'Cidade' }, { k: 'zv', t: 'ZV' }, { k: 'planta', t: 'Planta' },
        { k: 'vol', t: 'Volume', r: 1, f: num1 }, { k: 'valor', t: 'Valor da nota', r: 1, f: moeda }, { k: 'motivo', t: 'Motivo' }], d.linhas), 'c12',
        `<a class="btn sec" href="/api/not-delivered/exportar?${qs({ area })}">Exportar Excel</a>`)}
    </div>`;
  $('#f-area').onchange = e => { location.hash = 'not-delivered/' + encodeURIComponent(e.target.value); };
} };

PAG.transito = { t: 'Trânsito', s: 'Base Trânsito (reversa)', async r(el, arg) {
  const aging = arg || '';
  const d = await api('/api/transito?' + qs({ aging }));
  el.innerHTML = `<div class="filtros" style="margin-bottom:12px"><label>Aging <select id="f-ag"><option value="">Todos</option>${d.agings.map(a => `<option ${a === aging ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></label></div>
    <div class="kpis">${kpi('NFs em trânsito', num(d.qt_nf), '', { destaque: true })}${kpi('Valor total', moeda(d.valor))}</div>
    <div class="grade">
      ${painel('Por aging', barras(d.por_aging.map(a => ({ n: a.k, v: a.qt, c: /fora|aten|baixar/i.test(a.k) ? 'var(--s4)' : 'var(--s1)' }))), 'c4')}
      ${painel('Por supervisor', barras(d.por_supervisor.map(a => ({ n: a.k, v: a.qt }))), 'c4')}
      ${painel('Por cidade <small>top 15</small>', barras(d.por_cidade.map(a => ({ n: a.k, v: a.qt })), { cor: 'var(--s3)' }), 'c4')}
      ${painel('Notas', tabela('t-tr', [
        { k: 'nf_original', t: 'NF original' }, { k: 'origem', t: 'Origem' }, { k: 'destino', t: 'Destino' },
        { k: 'recebedor', t: 'Recebedor' }, { k: 'cidade', t: 'Cidade' }, { k: 'supervisor', t: 'Supervisor' },
        { k: 'dias', t: 'Dias', r: 1, f: num }, { k: 'aging', t: 'Aging' }, { k: 'sla', t: 'SLA' }, { k: 'data_entrega', t: 'Entrega' },
        { k: 'vol', t: 'Volume', r: 1, f: num1 }, { k: 'valor', t: 'Valor', r: 1, f: moeda }, { k: 'devolutiva', t: 'Devolutiva BAT' }], d.linhas), 'c12')}
    </div>`;
  $('#f-ag').onchange = e => { location.hash = 'transito/' + encodeURIComponent(e.target.value); };
} };

PAG['falta-sobra'] = { t: 'Falta e Sobra', s: 'Discrepâncias por carro (BR) e supervisor', async r(el) {
  const d = await api('/api/falta-sobra?' + qs());
  const F = { k: 'falta', n: 'Falta', c: 'var(--s4)' }, S = { k: 'sobra', n: 'Sobra', c: 'var(--s1)' };
  el.innerHTML = `<div class="kpis">${kpi('Falta', moeda(d.falta), '', { destaque: true })}${kpi('Sobra', moeda(d.sobra))}${kpi('Diferença', moeda(d.diferenca), 'Falta − Sobra')}</div>
    <div class="grade">
      ${painel('Por supervisor', barrasDuplas(d.por_supervisor, F, S), 'c4')}
      ${painel('Por carro (BR)', barrasDuplas(d.por_carro.slice(0, 15), F, S), 'c4')}
      ${painel('Por cidade', barrasDuplas(d.por_cidade.slice(0, 15), F, S), 'c4')}
      ${painel('Lançamentos', tabela('t-fs', [
        { k: 'data', t: 'Data PC' }, { k: 'carro', t: 'BR' }, { k: 'cidade', t: 'Cidade' }, { k: 'tipo', t: 'Tipo', f: v => `<span class="chip ${v === 'FALTA' ? 'ru' : 'ok'}">${esc(v)}</span>` },
        { k: 'valor', t: 'Valor', r: 1, f: moeda }, { k: 'classificacao', t: 'Classificação' }, { k: 'desvio', t: 'Desvio' },
        { k: 'status', t: 'Status' }, { k: 'aging', t: 'Aging' }, { k: 'coordenador', t: 'Coordenador/GTV' }], d.linhas), 'c12')}
    </div>`;
} };

PAG.sav = { t: "SAV's", s: 'Atendimentos em aberto', async r(el) {
  const d = await api('/api/sav?' + qs());
  el.innerHTML = `<div class="kpis">${kpi("Total de SAV's", num(d.total), '', { destaque: true })}${kpi('Respondido', num(d.respondido))}${kpi('Pendente', num(d.pendente))}</div>
    <div class="grade">
      ${painel('Por classificação', barras(d.por_classificacao.map(a => ({ n: a.k, v: a.qt }))), 'c4')}
      ${painel('Por supervisor <small>coluna Bairro da planilha</small>', barras(d.por_supervisor.map(a => ({ n: a.k, v: a.qt }))), 'c4')}
      ${painel('Por tipo de manifestação', barras(d.por_tipo.map(a => ({ n: a.k, v: a.qt })), { cor: 'var(--s3)' }), 'c4')}
      ${painel('Atendimentos', tabela('t-sav', [
        { k: 'abertura', t: 'Abertura' }, { k: 'codigo', t: 'Código' }, { k: 'tipo', t: 'Tipo' }, { k: 'pessoa', t: 'Cliente' },
        { k: 'cidade', t: 'Cidade' }, { k: 'bairro', t: 'Supervisor' }, { k: 'status', t: 'Status' }, { k: 'classificacao', t: 'Classificação' },
        { k: 'descricao', t: 'Descrição', f: v => `<div style="max-width:420px;white-space:pre-wrap">${esc(v)}</div>` }], d.linhas), 'c12')}
    </div>`;
} };

PAG.impactos = { t: 'Motivos / Impactos', s: 'Justificativa das NFs not delivered', async r(el, arg) {
  const soSem = arg === 'sem';
  const d = await api('/api/impactos?' + qs({ sem_motivo: soSem ? '1' : '' }));
  const me = estado.me;
  const aviso = !d.pode_editar ? '<div class="info">Seu perfil é somente leitura nesta tela.</div>'
    : me.perfil === 1 ? '<div class="info">Como administrador você pode lançar motivos de qualquer equipe.</div>'
    : `<div class="info">Você pode lançar e corrigir motivos apenas das NFs da equipe <b>${esc(me.equipe || '—')}</b>.</div>`;
  el.innerHTML = aviso + `<datalist id="dl-motivos">${d.motivos.map(m => `<option value="${esc(m)}">`).join('')}</datalist>
    <div class="painel"><h3>NFs not delivered <small>${d.linhas.length} no filtro · o motivo lançado aqui tem prioridade sobre a planilha Motivos1.xlsx</small>
      <span class="acoes"><a class="btn sec" href="#impactos${soSem ? '' : '/sem'}">${soSem ? 'Mostrar todas' : 'Só sem motivo'}</a>
      <a class="btn sec" href="/api/impactos/exportar?${qs({ sem_motivo: soSem ? '1' : '' })}">Exportar Excel</a></span></h3>
    ${tabela('t-imp', [
      { k: 'data', t: 'Entrega' }, { k: 'invoice', t: 'NF' }, { k: 'equipe', t: 'Supervisor' }, { k: 'br', t: 'BR' }, { k: 'retail', t: 'Cliente' },
      { k: 'vol', t: 'Vol.', r: 1, f: num1 },
      { k: 'motivo', t: 'Motivo', f: (v, l) => l.pode_editar ? `<input list="dl-motivos" data-inv="${esc(l.invoice)}" data-c="motivo" value="${esc(v)}" style="min-width:170px">` : esc(v) },
      { k: 'comentario', t: 'Comentário', f: (v, l) => l.pode_editar ? `<input data-inv="${esc(l.invoice)}" data-c="comentario" value="${esc(v)}" style="min-width:200px">` : esc(v) },
      { k: 'data_reagendamento', t: 'Reagendamento', f: (v, l) => l.pode_editar ? `<input type="date" data-inv="${esc(l.invoice)}" data-c="data_reagendamento" value="${esc(paraISO(v))}">` : esc(v) },
      { k: 'origem', t: 'Origem', f: (v, l) => v === 'site' ? `<span class="chip ok" title="${esc(l.usuario)}">site</span>` : v ? `<span class="chip">${esc(v)}</span>` : '' },
    ], d.linhas, { limite: 400 })}</div>`;
  el.addEventListener('change', async e => {
    const i = e.target.closest('input[data-inv]'); if (!i) return;
    const inv = i.dataset.inv, linha = el.querySelectorAll(`input[data-inv="${CSS.escape(inv)}"]`);
    const corpo = { invoice: inv }; linha.forEach(x => corpo[x.dataset.c] = x.value);
    try { await api('/api/impactos', { method: 'POST', body: JSON.stringify(corpo) });
      const reg = d.linhas.find(l => l.invoice === inv); Object.assign(reg, corpo, { origem: 'site' });
      toast(`NF ${inv} salva`); if (corpo.motivo.trim()) avisarZap('motivo' + reg.equipe, [inv], n => `Motivos lançados: ${n} NF(s)${reg.equipe ? ` · equipe ${reg.equipe}` : ''}`); } catch (err) { toast(err.message); }
  });
} };
function paraISO(v) { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v || ''); return m ? `${m[3]}-${m[2]}-${m[1]}` : (v || ''); }

PAG.usuarios = { t: 'Usuários e perfis', s: 'Importados da QLP — ajuste perfil e equipe', async r(el) {
  const d = await api('/api/admin/usuarios');
  const opP = p => `<option value="0">Sem acesso</option>` + Object.entries(d.perfis).map(([k, n]) => `<option value="${k}" ${+k === p ? 'selected' : ''}>${k} · ${n}</option>`).join('');
  const opE = e => `<option value="">—</option>` + d.equipes.map(x => `<option ${x === e ? 'selected' : ''}>${esc(x)}</option>`).join('');
  /* inativos da QLP ficam fora da tela; bloqueado no portal = Suspenso */
  const sitUsr = u => u.ativo ? 'Ativo' : u.situacao === 'AFASTADO' ? 'Afastado' : 'Suspenso';
  const ativos = d.usuarios.filter(u => u.ativo || u.situacao !== 'INATIVO').map(u => ({ ...u, sit: sitUsr(u) }))
    .sort((a, b) => b.ativo - a.ativo);
  const qtSit = n => ativos.filter(u => u.sit === n).length;
  el.innerHTML = `<div class="info">Perfis automáticos pelo <b>CARGO</b> da QLP (Supervisor de Operações → 2, Analista de Operação/Logística → 3, Assistente de Operações/Logística → 4) e equipe pelo <b>LÍDER IMEDIATO</b>. O que você alterar aqui fica marcado como <b>manual</b> e não é sobrescrito na reimportação. Gerente (5) deve ser definido manualmente.</div>
    <div class="painel"><h3>Usuários <small>${qtSit('Ativo')} ativos · ${qtSit('Suspenso')} suspensos · ${qtSit('Afastado')} afastados</small>
      <span class="acoes"><button class="btn sec" id="b-imp">Reimportar QLP</button></span></h3>
    ${tabela('t-usr', [
      { k: 'matricula', t: 'Matrícula' }, { k: 'nome', t: 'Nome' }, { k: 'cargo', t: 'Cargo' }, { k: 'lider', t: 'Líder imediato' },
      { k: 'sit', t: 'Situação', f: (v, u) => `<span class="chip${v === 'Ativo' ? '' : ' al'}" data-sit="${esc(u.matricula)}">${v}</span>` },
      { k: 'perfil', t: 'Perfil', f: (v, u) => `<select data-m="${esc(u.matricula)}" data-c="perfil">${opP(v)}</select>` },
      { k: 'equipe', t: 'Equipe', f: (v, u) => `<select data-m="${esc(u.matricula)}" data-c="equipe">${opE(v)}</select>` },
      { k: 'email', t: 'E-mail', f: (v, u) => `<input type="email" data-mail="${esc(u.matricula)}" value="${esc(v)}" style="min-width:230px">` },
      { k: 'aprova_hosp', t: 'Aprova hospedagem', f: (v, u) => u.perfil === 1 ? 'sim' : [4, 5].includes(u.perfil) ? `<input type="checkbox" data-ap="${esc(u.matricula)}" ${v ? 'checked' : ''} style="width:auto">` : '' },
      { k: 'ativo', t: 'Ativo', f: (v, u) => `<input type="checkbox" data-m="${esc(u.matricula)}" data-c="ativo" ${v ? 'checked' : ''} style="width:auto">` },
      { k: 'senha', t: 'Senha', f: (v, u) => `<span class="chip">${{ propria: 'própria', codigo: 'código gerado', cpf: '1º acesso' }[v] || 'sem senha'}</span>
        ${u.perfil > 1 ? `<button class="btn sec" data-cod="${esc(u.matricula)}">Gerar código</button>` : ''}` },
      { k: 'ajuste_manual', t: 'Ajuste', f: v => v ? '<span class="chip al">manual</span>' : '<span class="chip">QLP</span>' },
    ], ativos, { limite: 1000 })}</div>`;
  el.addEventListener('change', async e => {
    const ap = e.target.closest('[data-ap]');
    if (ap) {
      try { await api('/api/admin/aprovador', { method: 'POST', body: JSON.stringify({ matricula: ap.dataset.ap, aprova: ap.checked }) });
        ativos.find(u => u.matricula === ap.dataset.ap).aprova_hosp = ap.checked ? 1 : 0; toast(ap.checked ? 'Agora aprova hospedagens' : 'Não aprova mais hospedagens'); } catch (err) { toast(err.message); }
      return;
    }
    const em = e.target.closest('[data-mail]');
    if (em) {
      try { await api('/api/admin/email', { method: 'POST', body: JSON.stringify({ matricula: em.dataset.mail, email: em.value.trim() }) });
        ativos.find(u => u.matricula === em.dataset.mail).email = em.value.trim(); toast('E-mail salvo'); } catch (err) { toast(err.message); }
      return;
    }
    const x = e.target.closest('[data-m]'); if (!x) return;
    const m = x.dataset.m, campos = el.querySelectorAll(`[data-m="${CSS.escape(m)}"]`), c = { matricula: m };
    campos.forEach(f => c[f.dataset.c] = f.type === 'checkbox' ? f.checked : f.value);
    try { await api('/api/admin/usuario', { method: 'POST', body: JSON.stringify(c) }); const u = ativos.find(u => u.matricula === m); Object.assign(u, c, { perfil: +c.perfil, ativo: c.ativo ? 1 : 0, ajuste_manual: 1 }); u.sit = sitUsr(u);
      const s = el.querySelector(`[data-sit="${CSS.escape(m)}"]`); if (s) { s.textContent = u.sit; s.className = 'chip' + (u.ativo ? '' : ' al'); } toast('Usuário atualizado'); }
    catch (err) { toast(err.message); rota(); }
  });
  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-cod]'); if (!b) return;
    const u = ativos.find(x => x.matricula === b.dataset.cod);
    if (!confirm(`Gerar um código para ${u.nome}? A senha atual deixa de valer.`)) return;
    try {
      const r = await api('/api/admin/codigo', { method: 'POST', body: JSON.stringify({ matricula: u.matricula }) });
      u.senha = 'codigo'; b.parentElement.innerHTML = `<b style="user-select:all">${esc(r.codigo)}</b><br><small>vale ${r.horas} h; anote agora</small>`;
    } catch (err) { toast(err.message); }
  });
  $('#b-imp').onclick = async () => { const r = await api('/api/admin/importar', { method: 'POST', body: '{}' }); toast('Pedido enviado: o PC importa a QLP em até 1 minuto'); };
} };

PAG.fontes = { t: 'Fontes de dados', s: 'Arquivos lidos da pasta "Material para DDS"', async r(el) {
  const d = await api('/api/admin/fontes');
  el.innerHTML = `<div class="painel"><h3>Situação das bases<span class="acoes"><button class="btn sec" id="b-rec">Recarregar tudo</button></span></h3>
    ${tabela('t-f', [{ k: 'fonte', t: 'Fonte' }, { k: 'arquivos', t: 'Arquivos', r: 1 }, { k: 'linhas', t: 'Linhas', r: 1, f: num },
      { k: 'atualizado', t: 'Última modificação' }, { k: 'obs', t: 'Observação' }], d.fontes, { busca: false })}</div>
    <div class="info" style="margin-top:14px">O PC confere a pasta a cada minuto e envia para a nuvem o que mudou. Última atualização: <b>${esc(d.atualizado || '—')}</b>. Use "Recarregar tudo" para pedir ao PC que envie tudo de novo.</div>`;
  $('#b-rec').onclick = async () => { await api('/api/admin/recarregar', { method: 'POST', body: '{}' }); toast('Pedido enviado: o PC relê as planilhas em até 1 minuto'); };
} };

/* ------------------------------------------------------------------ agregados */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dBR = v => v ? v.split('-').reverse().join('/') : '';
/* 1ª quinzena: 01 a 15 · 2ª quinzena: 16 ao fim do mês */
function datasQuinzena(mes, q) {
  const [a, m] = mes.split('-').map(Number), fim = iso(new Date(a, m, 0));
  return { de: q === '2' ? `${mes}-16` : `${mes}-01`, ate: q === '1' ? `${mes}-15` : fim };
}
const hoje = iso(new Date());
const ag = { mes: hoje.slice(0, 7), q: +hoje.slice(8) <= 15 ? '1' : '2', localidade: '', custo: '', dia: hoje };
Object.assign(ag, datasQuinzena(ag.mes, ag.q));
const qsAg = () => new URLSearchParams({ de: ag.de, ate: ag.ate, equipe: estado.equipe, localidade: ag.localidade, custo: ag.custo, ...xfQ() }).toString();
const opcoes = (lista, sel, vazio) => (vazio != null ? `<option value="">${vazio}</option>` : '') + lista.map(x => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('');

const filtroAg = d => `<div class="filtros" id="f-ag" style="margin-bottom:14px">
  <label>Mês <input type="month" data-f="mes" value="${ag.mes}"></label>
  <label>Quinzena <select data-f="q">${[['1', '1ª (01 a 15)'], ['2', '2ª (16 ao fim)'], ['m', 'Mês inteiro'], ['', 'Por datas']].map(([v, n]) => `<option value="${v}" ${v === ag.q ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
  <label>De <input type="date" data-f="de" value="${ag.de}"></label>
  <label>Até <input type="date" data-f="ate" value="${ag.ate}"></label>
  <label>Localidade <select data-f="localidade">${opcoes(d.localidades, ag.localidade, 'Todas')}</select></label>
  <label>Centro de custo <select data-f="custo">${opcoes(d.custos, ag.custo, 'Todos')}</select></label></div>`;
function ligarFiltroAg() {
  $('#f-ag').onchange = e => {
    const k = e.target.dataset.f; ag[k] = e.target.value;
    if (k === 'de' || k === 'ate') ag.q = '';
    else if ((k === 'mes' || k === 'q') && ag.mes && ag.q) Object.assign(ag, datasQuinzena(ag.mes, ag.q));
    if (DATAS_AG.includes(k)) guardarDatas();
    rota();
  };
}

PAG.agregados = { t: 'Agregados', s: 'Resumo das viagens de agregado lançadas no site', semData: true, async r(el) {
  const d = await api('/api/agregados?' + qsAg());
  const F = { k: 'frete', n: 'Frete pago', c: 'var(--s1)' }, R = { k: 'rem', n: 'Valor Rem BAT', c: 'var(--s2)' };
  const porFrete = lista => barras(lista.map(x => ({ n: x.k, v: x.frete, q: x.qt })), { fmt: moeda0, extra: i => `${num(i.q)} viagem(ns)` });
  el.innerHTML = filtroAg(d) + `<div class="kpis linha" style="--n:5">
      ${kpi('Viagens', num(d.qt), d.sem_km ? `${num(d.sem_km)} sem km informado` : '', { destaque: true })}
      ${kpi('Frete pago', moeda0(d.frete))}
      ${kpi('Valor Rem BAT', moeda0(d.rem))}
      ${kpi('Margem', moeda0(d.margem), `${pct(d.margem_pct)} do Rem BAT`)}
      ${kpi('Agregados ativos', num(d.ativos), 'placas no período')}
      ${kpi('Km rodado', num(d.km))}
      ${kpi('Km extra', num(d.km_extra), `${pct(d.pct_km_extra)} do km rodado`)}
      ${kpi('Custo por viagem', moeda(d.custo_viagem))}
      ${kpi('Custo por km', moeda(d.custo_km))}
      ${kpi('Custo Horizonte', moeda0(d.horizonte_frete), `${num(d.horizonte_qt)} viagem(ns) sem Rem BAT`)}
    </div>
    <div class="grade">
      ${painel('Frete × Rem BAT por quinzena', barrasDuplas(d.por_quinzena, F, R, moeda0), 'c6')}
      ${painel('Frete × Rem BAT por centro de custo', barrasDuplas(d.por_custo, F, R, moeda0), 'c6')}
      ${painel('Viagens por dia', colunas(d.por_dia.map(x => ({ n: x.k, v: x.qt })), { fmt: num, corFn: () => 'var(--s1)' }), 'c12 finas')}
      ${painel('Frete por agregado <small>15 maiores</small>', porFrete(d.por_agregado.slice(0, 15)), 'c6')}
      ${painel('Km extra por agregado <small>15 maiores</small>', barras([...d.por_agregado].filter(x => x.km_extra).sort((a, b) => b.km_extra - a.km_extra).slice(0, 15).map(x => ({ n: x.k, v: x.km_extra })), { cor: 'var(--s4)', fmt: v => num(v) + ' km' }), 'c6')}
      ${painel('Frete por localidade', porFrete(d.por_localidade), 'c6')}
      ${painel('Fiorino × Van', porFrete(d.por_veiculo), 'c6')}
    </div>`;
  ligarFiltroAg();
} };

PAG['viagem-agregado'] = { t: 'Viagem de agregado', s: 'Lançamento das viagens', semData: true, async r(el) {
  const d = await api('/api/agregados/viagens?' + qsAg()), me = estado.me;
  const cad = Object.fromEntries(d.cadastro.map(a => [a.placa, a]));
  const campo = (rot, html, cls = '') => `<label class="campo ${cls}"><span>${rot}</span>${html}</label>`;
  const semLocal = d.pode_editar && !d.localidades.length;
  el.innerHTML = filtroAg(d)
    + d.quinzenas.map(q => `<div class="${q.aberta ? 'info' : 'aviso'}" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span><b>${esc(q.nome)}</b>: ${q.no_prazo ? `aberta para lançamento até ${q.prazo}` : q.reaberta ? 'reaberta pelo administrador' : `fechada em ${q.prazo}`}</span>
      ${me.perfil === 1 && !q.no_prazo ? `<button class="btn sec" data-qzn="${q.qzn}" data-abrir="${q.reaberta ? '' : '1'}">${q.reaberta ? 'Fechar de novo' : 'Reabrir'}</button>` : ''}</div>`).join('')
    + (!d.pode_editar ? '<div class="info">Seu perfil é somente leitura nesta tela.</div>'
      : semLocal ? '<div class="aviso">Nenhuma localidade está ligada à sua equipe. Fale com o administrador.</div>' : `
    <form class="painel" id="f-viagem" autocomplete="off" style="margin-bottom:14px"><h3 id="v-tit">Nova viagem</h3>
      <input type="hidden" name="id">
      <div class="form-ag">
        ${campo('Dia', `<input type="date" name="dia" required value="${ag.dia}">`)}
        ${campo('Placa', '<input name="placa" required maxlength="8" style="text-transform:uppercase"><div class="sug" id="sug-placa" hidden></div>', 'com-sug')}
        ${campo('Cod', '<input name="cod" required>')}
        ${campo('Proprietário', '<input name="proprietario" required>', 'l2')}
        ${campo('Motorista', '<input name="motorista">', 'l2')}
        ${campo('Base do agregado', `<select name="base" required>${opcoes(d.bases, '', 'Selecione')}</select>`)}
        ${campo('Veículo', `<select name="veiculo">${opcoes(d.veiculos, 'FIORINO')}</select>`)}
        ${campo('Localidade', `<select name="localidade" required>${opcoes(d.localidades, '', 'Selecione')}</select>`)}
        ${campo('Centro de custo', `<select name="custo" required>${opcoes(d.custos, '', 'Selecione')}</select>`)}
        ${campo('Km inicial', '<input type="number" name="km_inicial" min="0" step="any">')}
        ${campo('Km final', '<input type="number" name="km_final" min="0" step="any">')}
        ${campo('Km rodado', '<input name="km_rodado" readonly tabindex="-1">')}
        ${campo('Km extra', '<input name="km_extra" readonly tabindex="-1">')}
        ${campo('Obs', '<input name="obs" maxlength="300">', 'l2')}
        <label class="marca-op"><input type="checkbox" name="van500"> Van (diária de R$ 500)</label>
        <label class="marca-op" id="op-segunda" hidden><input type="checkbox" name="segunda"> <span></span></label>
      </div>
      <div class="info" id="v-aviso" hidden></div>
      <div class="totais-ag"><span>Diária <b id="p-diaria">—</b></span><span>Frete Spot <b id="p-frete">—</b></span><span>Valor Rem BAT <b id="p-rem">—</b></span>
        <span class="acoes"><button type="button" class="btn sec" id="v-limpar">Limpar</button> <button class="btn" id="v-salvar">Salvar viagem</button></span></div>
    </form>`)
    + painel(`Viagens lançadas <small>${dBR(ag.de)} a ${dBR(ag.ate)}</small>`, tabela('t-vag', [
      { k: 'id', t: '', f: (v, l) => l.pode_editar ? `<button class="btn sec mini" data-ed="${v}">Editar</button> <button class="btn sec mini" data-ex="${v}">Excluir</button>` : '' },
      { k: 'dia', t: 'Dia', f: dBR }, { k: 'placa', t: 'Placa', f: (v, l) => esc(v) + (l.segunda ? ' <span class="chip al">2ª viagem</span>' : '') },
      { k: 'motorista', t: 'Motorista' }, { k: 'localidade', t: 'Localidade' }, { k: 'custo', t: 'Custo' },
      { k: 'diaria', t: 'Diária', r: 1, f: moeda }, { k: 'km_rodado', t: 'Km', r: 1, f: v => v == null ? '<span class="chip al">sem km</span>' : num(v) }, { k: 'km_extra', t: 'Km extra', r: 1, f: num },
      { k: 'frete', t: 'Frete', r: 1, f: moeda }, { k: 'rem', t: 'Rem BAT', r: 1, f: moeda }, { k: 'obs', t: 'Obs' }, { k: 'usuario', t: 'Lançado por' }],
      d.linhas, { limite: 1000 }), 'c12', `<a class="btn sec" href="#agregados-cadastro">Cadastro de agregados</a><a class="btn sec" href="/api/agregados/exportar?${qsAg()}">Exportar Excel</a>`);
  ligarFiltroAg();

  const post = (acao, c) => api('/api/agregados/' + acao, { method: 'POST', body: JSON.stringify(c) });
  el.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    try {
      if (b.dataset.qzn) { await post('quinzena', { qzn: b.dataset.qzn, abrir: !!b.dataset.abrir }); rota(); }
      else if (b.dataset.ex) {
        const l = d.linhas.find(x => x.id === +b.dataset.ex);
        if (confirm(`Excluir a viagem de ${dBR(l.dia)} da placa ${l.placa}?`)) { await post('excluir', { id: l.id }); toast('Viagem excluída'); rota(); }
      } else if (b.dataset.ed) editar(d.linhas.find(x => x.id === +b.dataset.ed));
    } catch (err) { toast(err.message); }
  });

  const f = $('#f-viagem'); if (!f) return;
  const c = f.elements, norm = v => v.toUpperCase().replace(/[^A-Z0-9]/g, '');
  let seq = 0, espera, autoMot = '';
  const ler = () => Object.fromEntries([...c].filter(x => x.name).map(x => [x.name, x.type === 'checkbox' ? x.checked : x.value]));
  function aplicaPlaca() {
    const p = norm(c.placa.value), a = cad[p], cheia = p.length === 7;
    for (const k of ['cod', 'proprietario']) { if (a) c[k].value = a[k]; else if (c[k].readOnly) c[k].value = ''; c[k].readOnly = !!a; }
    if (a) { c.veiculo.value = a.veiculo; c.base.value = a.base; } else if (c.veiculo.disabled) c.base.value = '';
    c.veiculo.disabled = !!a; c.base.disabled = !!(a && a.base);
    c.van500.checked = !!(a && a.van500);
    if (!c.motorista.value || c.motorista.value === autoMot) c.motorista.value = autoMot = a ? a.proprietario : '';
    c.localidade.value = a && d.localidades.includes(a.base) ? a.base : '';
    const av = $('#v-aviso'); av.hidden = !cheia || !!(a && a.base);
    av.textContent = a ? 'Esta placa está sem base no cadastro. Selecione a base: ela fica gravada ao salvar a viagem.'
      : 'Placa nova. Preencha código, proprietário, base e veículo: o agregado é cadastrado ao salvar a viagem.';
  }
  /* lista de placas: só as que começam com o que foi digitado */
  const sug = $('#sug-placa'); let pos = -1;
  const sugerir = () => {
    const p = norm(c.placa.value), ls = d.cadastro.filter(a => a.placa.startsWith(p)).sort((a, b) => a.placa < b.placa ? -1 : 1);
    sug.innerHTML = ls.map(a => `<div data-placa="${esc(a.placa)}"><b>${esc(a.placa)}</b> ${esc(a.proprietario)}</div>`).join('');
    sug.hidden = !ls.length || !!cad[p]; sug.scrollTop = 0; pos = -1;
  };
  const escolher = p => { c.placa.value = p; c.placa.dispatchEvent(new Event('input', { bubbles: true })); };
  c.placa.addEventListener('input', sugerir); c.placa.onfocus = sugerir; c.placa.onblur = () => { sug.hidden = true; };
  sug.onmousedown = e => { e.preventDefault(); const i = e.target.closest('[data-placa]'); if (i) escolher(i.dataset.placa); };
  c.placa.onkeydown = e => {
    if (sug.hidden) return;
    const it = [...sug.children];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); it[pos]?.classList.remove('sel');
      pos = (pos + (e.key === 'ArrowDown' ? 1 : pos < 0 ? 0 : -1) + it.length) % it.length;
      it[pos].classList.add('sel'); it[pos].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') { e.preventDefault(); const i = it[pos] || (it.length === 1 && it[0]); if (i) escolher(i.dataset.placa); }
    else if (e.key === 'Escape') sug.hidden = true;
  };
  async function previa() {
    const n = ++seq, corpo = ler();
    const limpa = () => { $('#op-segunda').hidden = true; c.segunda.checked = false; ['diaria', 'frete', 'rem'].forEach(k => $('#p-' + k).textContent = '—'); };
    const ini = c.km_inicial.value, fim = c.km_final.value, menor = ini !== '' && fim !== '' && +fim < +ini;
    c.km_final.setCustomValidity(menor ? 'O km final não pode ser menor que o inicial.' : '');
    if (menor || !corpo.dia) { c.km_rodado.value = c.km_extra.value = ''; return limpa(); }
    try {
      const r = await post('previa', corpo); if (n !== seq || !f.isConnected) return;
      c.km_rodado.value = r.km_rodado ?? ''; c.km_extra.value = r.km_rodado == null ? '' : r.km_extra;
      if (norm(corpo.placa).length !== 7 || !c.base.value) return limpa();   // os km já aparecem; os valores esperam a placa
      ['diaria', 'frete', 'rem'].forEach(k => $('#p-' + k).textContent = moeda(r[k]));
      if (!corpo.custo) $('#p-rem').textContent = 'selecione o custo';
      const op = $('#op-segunda'), repete = r.outras_no_dia > 0;
      if (repete && op.hidden && !corpo.id) c.segunda.checked = true;
      if (!repete) c.segunda.checked = false;
      op.hidden = !repete; op.querySelector('span').textContent = `Segunda viagem (a placa já tem ${r.outras_no_dia} neste dia)`;
      $('#v-salvar').disabled = !r.quinzena.aberta;
      $('#v-salvar').textContent = r.quinzena.aberta ? (corpo.id ? 'Salvar alteração' : 'Salvar viagem') : 'Quinzena fechada';
    } catch (err) { if (n === seq) { limpa(); toast(err.message); } }
  }
  f.oninput = e => { if (e.target.name === 'placa') aplicaPlaca(); if (e.target.name === 'base' && !c.localidade.value && d.localidades.includes(c.base.value)) c.localidade.value = c.base.value; clearTimeout(espera); espera = setTimeout(previa, 250); };
  function editar(l) {
    c.placa.value = l.placa; aplicaPlaca();
    for (const k of ['id', 'dia', 'motorista', 'localidade', 'custo', 'obs']) c[k].value = l[k] ?? '';
    c.km_inicial.value = l.km_inicial ?? ''; c.km_final.value = l.km_final ?? ''; c.van500.checked = !!l.van500; c.segunda.checked = !!l.segunda; $('#op-segunda').hidden = !l.segunda;
    $('#v-tit').textContent = `Editando viagem de ${dBR(l.dia)} · ${l.placa}`;
    f.scrollIntoView({ block: 'center' }); previa();
  }
  $('#v-limpar').onclick = () => rota();
  f.onsubmit = async e => {
    e.preventDefault(); const b = $('#v-salvar'); b.disabled = true;
    try {
      const r = await post('viagem', ler()); ag.dia = c.dia.value;
      const loc = c.localidade.value; if (!c.id.value) avisarZap('viagem' + loc, [Symbol()], n => `Viagens de agregado lançadas: ${n}${loc ? ` · ${loc}` : ''}`);
      toast(`Viagem salva: frete ${moeda(r.frete)}`); rota();
    } catch (err) { toast(err.message); b.disabled = false; }
  };
} };

PAG['agregados-cadastro'] = { t: 'Cadastro de agregados', s: 'Placas, proprietários e bases', semData: true, async r(el) {
  const d = await api('/api/agregados/cadastro');
  el.innerHTML = `<div style="margin-bottom:12px"><a class="btn sec" style="text-decoration:none" href="#viagem-agregado">← Viagem de agregado</a></div>`
    + (d.pode_incluir ? `<form class="painel" id="f-cad" autocomplete="off" style="margin-bottom:14px"><h3>Novo agregado</h3><div class="form-ag">
      <label class="campo"><span>Placa</span><input name="placa" required maxlength="8" style="text-transform:uppercase"></label>
      <label class="campo"><span>Cod</span><input name="cod" required></label>
      <label class="campo l2"><span>Proprietário</span><input name="proprietario" required></label>
      <label class="campo"><span>Base</span><select name="base" required>${opcoes(d.bases, '', 'Selecione')}</select></label>
      <label class="campo"><span>Veículo</span><select name="veiculo">${opcoes(d.veiculos, 'FIORINO')}</select></label>
      <label class="marca-op"><input type="checkbox" name="van500"> Van (diária de R$ 500)</label>
      </div><button class="btn">Salvar agregado</button></form>` : '')
    + painel(`Agregados <small>${d.linhas.length} placas</small>`, tabela('t-cad', [
      { k: 'placa', t: 'Placa' }, { k: 'cod', t: 'Cod' }, { k: 'proprietario', t: 'Proprietário' },
      { k: 'base', t: 'Base', f: v => v ? esc(v) : '<span class="chip al">sem base</span>' }, { k: 'veiculo', t: 'Veículo' },
      { k: 'van500', t: 'Diária 500', f: v => v ? '<span class="chip ok">sim</span>' : '' },
      { k: 'atualizado_em', t: '', f: (v, l) => d.adm || (d.pode_incluir && !l.base) ? `<button class="btn sec mini" data-p="${esc(l.placa)}">Editar</button>` : '' }], d.linhas, { limite: 1000 }), 'c12');
  const f = $('#f-cad'); if (!f) return;
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    const a = d.linhas.find(x => x.placa === b.dataset.p);
    for (const k of ['placa', 'cod', 'proprietario', 'base', 'veiculo']) f.elements[k].value = a[k];
    f.elements.van500.checked = !!a.van500; f.querySelector('h3').textContent = 'Editar agregado'; f.scrollIntoView({ block: 'center' });
  });
  f.onsubmit = async e => {
    e.preventDefault(); const c = Object.fromEntries(new FormData(f)); c.van500 = f.elements.van500.checked;
    try { const a = await api('/api/agregados/cadastro', { method: 'POST', body: JSON.stringify(c) }); toast(`Agregado ${a.placa} salvo`); rota(); }
    catch (err) { toast(err.message); }
  };
} };

/* ------------------------------------------------------------------ pernoites */
const pn = { mes: hoje.slice(0, 7), base: '', status: '', rasc: null };
Object.assign(pn, datasQuinzena(pn.mes, 'm'));
const qsPn = extra => new URLSearchParams({ de: pn.de, ate: pn.ate, equipe: estado.equipe, base: pn.base, ...xfQ(), ...(extra || {}) }).toString();
const ST_PN = { SOLICITADA: ['Aguardando aprovação', 'al'], APROVADA: ['Aprovada', 'ok'], RECUSADA: ['Recusada', 'ru'] };
const filtroPn = (d, comStatus) => `<div class="filtros" id="f-pn" style="margin-bottom:14px">
  <label>Mês <input type="month" data-f="mes" value="${pn.mes}"></label>
  <label>De <input type="date" data-f="de" value="${pn.de}"></label><label>Até <input type="date" data-f="ate" value="${pn.ate}"></label>
  <label>Base <select data-f="base">${opcoes(d.bases, pn.base, 'Todas')}</select></label>
  ${comStatus ? `<label>Situação <select data-f="status"><option value="">Todas</option>${Object.entries(ST_PN).map(([k, [n]]) => `<option value="${k}" ${k === pn.status ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}</div>`;
function ligarFiltroPn() {
  $('#f-pn').onchange = e => {
    const k = e.target.dataset.f; pn[k] = e.target.value;
    if (k === 'mes' && pn.mes) Object.assign(pn, datasQuinzena(pn.mes, 'm'));
    if (DATAS_PN.includes(k)) guardarDatas();
    rota();
  };
}

PAG.pernoites = { t: 'Pernoites', s: 'Hospedagens aprovadas', semData: true, async r(el) {
  const d = await api('/api/pernoites?' + qsPn());
  const H = { k: 'hospedagem', n: 'Hospedagem', c: 'var(--s1)' }, D = { k: 'diarias', n: 'Diárias', c: 'var(--s2)' };
  const custo = (lista, n = 15) => barras(lista.slice(0, n).map(x => ({ n: x.k, v: x.total, q: x.pernoites })), { fmt: moeda0, extra: i => `${num(i.q)} pernoite(s)` });
  el.innerHTML = filtroPn(d) + `<div class="kpis linha" style="--n:5">
      ${kpi('Pernoites', num(d.pernoites), `${num(d.qt)} hospedagens`, { destaque: true })}
      ${kpi('Valor total', moeda0(d.total))}
      ${kpi('Hospedagem', moeda0(d.hospedagem), d.sem_valor ? `${num(d.sem_valor)} sem valor informado` : '')}
      ${kpi('Diárias', moeda0(d.diarias))}
      ${kpi('Hospedagem por pernoite', moeda(d.por_noite))}
      ${kpi('Funcionários', num(d.funcionarios))}
      ${kpi('Cidades', num(d.cidades_qt))}
      ${kpi('Custo por funcionário', moeda(d.funcionarios ? d.total / d.funcionarios : null))}
      ${(c => kpi('Maior cidade', c ? esc(c.k.split('/')[0]) : '—', c ? moeda0(c.total) : ''))(d.por_cidade.find(c => !estado.xf.cidade || xfTem('cidade', c.k)))}
      ${kpi('Aguardando aprovação', num(d.pendentes))}
    </div><div class="grade">
      ${painel('Hospedagem × diárias por mês', barrasDuplas(d.por_mes, H, D, moeda0), 'c6')}
      ${painel('Custo por supervisor', custo(d.por_equipe), 'c6')}
      ${painel('Pernoites por dia de entrada', colunas(d.por_dia.map(x => ({ n: x.k, v: x.pernoites })), { fmt: num, corFn: () => 'var(--s1)' }), 'c12 finas')}
      ${painel('Custo por cidade <small>15 maiores</small>', custo(d.por_cidade), 'c6')}
      ${painel('Hospedagem por hotel <small>15 maiores, sem diárias</small>', barras([...d.por_hotel].sort((a, b) => b.hospedagem - a.hospedagem).slice(0, 15).map(x => ({ n: x.k, v: x.hospedagem, m: x.por_noite })), { fmt: moeda0, extra: i => `${moeda0(i.m)} por noite` }), 'c6')}
      ${painel('Custo por funcionário <small>15 maiores</small>', custo(d.por_funcionario), 'c6')}
      ${painel('Custo por base', custo(d.por_base), 'c6')}
    </div>`;
  ligarFiltroPn();
} };

PAG.hospedagem = { t: 'Solicitação de hospedagem', s: 'Pedido, aprovação e valores', semData: true, async r(el) {
  const d = await api('/api/pernoites/lista?' + qsPn({ status: pn.status })), me = estado.me, adm = d.aprova;
  const campo = (rot, html, cls = '') => `<label class="campo ${cls}"><span>${rot}</span>${html}</label>`;
  const dl = (id, lista) => `<datalist id="${id}">${lista.map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
  el.innerHTML = filtroPn(d, true) + (!d.pode_solicitar && !adm ? '<div class="info">Seu perfil é somente leitura nesta tela.</div>' : `
    ${d.pode_solicitar ? '' : '<div class="info">Você aprova hospedagens. Clique em <b>Analisar</b> para informar hotel e valor e aprovar.</div>'}
    <form class="painel" id="f-hosp" ${d.pode_solicitar ? '' : 'hidden'} autocomplete="off" style="margin-bottom:14px"><h3 id="h-tit">Nova solicitação</h3>
      ${dl('dl-func', d.funcionarios.map(f => f.nome))}${dl('dl-cid', d.cidades)}<datalist id="dl-hot"></datalist><input type="hidden" name="id">
      <div class="form-ag">
        ${campo('Funcionário', '<input name="funcionario" list="dl-func" required>', 'l2')}
        ${campo('Matrícula', '<input name="matricula" required>')}
        ${campo('BR', '<input name="br">')}
        ${campo('Base', `<select name="base" required>${opcoes(d.bases, '', 'Selecione')}</select>`)}
        ${campo('Supervisor', adm ? `<select name="equipe" required>${opcoes(d.equipes, '', 'Selecione')}</select>` : `<input name="equipe" value="${esc(me.equipe)}" readonly>`)}
        ${campo('Entrada', '<input type="date" name="entrada" required>')}
        ${campo('Pernoites', '<input type="number" name="pernoites" min="1" max="60" value="1" required>')}
        ${campo('Cidade do pernoite', '<input name="cidade" list="dl-cid" required>', 'l2')}
        ${campo('Hotel', '<input name="hotel" list="dl-hot">', 'l2')}
        ${adm ? campo('Hospedagem (R$)', '<input type="number" name="hospedagem" min="0" step="0.01">') + campo('Diárias (R$)', '<input type="number" name="diarias" min="0" step="0.01">') : ''}
        ${campo('Observação', '<input name="obs" maxlength="300">', 'l2')}
      </div>
      <div class="totais-ag"><span id="h-dica">Ao enviar, o solicitante e o aprovador recebem um e-mail.</span><span class="acoes"><button type="button" class="btn sec" id="h-limpar">Limpar</button>
        <button class="btn sec" id="h-salvar" value="">Enviar solicitação</button> ${adm ? '<button class="btn" id="h-aprovar" value="1" hidden>Salvar e aprovar</button>' : ''}</span></div>
    </form>`)
    + painel(`Solicitações <small>entrada de ${dBR(pn.de)} a ${dBR(pn.ate)}</small>`, tabela('t-hosp', [
      { k: 'id', t: '', f: (v, l) => (l.pode_editar ? `<button class="btn sec mini" data-ed="${v}">${adm && l.status === 'SOLICITADA' ? 'Analisar' : 'Editar'}</button> ` : '')
        + (adm && l.status === 'SOLICITADA' ? `<button class="btn sec mini" data-rec="${v}">Recusar</button> ` : '') + (l.pode_excluir ? `<button class="btn sec mini" data-ex="${v}">Excluir</button>` : '') },
      { k: 'status', t: 'Situação', f: (v, l) => `<span class="chip ${ST_PN[v][1]}" title="${esc(l.motivo || '')}">${ST_PN[v][0]}</span>` },
      { k: 'entrada', t: 'Entrada', f: dBR }, { k: 'funcionario', t: 'Funcionário' }, { k: 'equipe', t: 'Supervisor' }, { k: 'cidade', t: 'Cidade' },
      { k: 'hotel', t: 'Hotel' }, { k: 'pernoites', t: 'Pernoites', r: 1, f: num },
      { k: 'hospedagem', t: 'Hospedagem', r: 1, f: v => v == null ? '<span class="chip al">sem valor</span>' : moeda(v) },
      { k: 'diarias', t: 'Diárias', r: 1, f: moeda }, { k: 'total', t: 'Total', r: 1, f: moeda },
      { k: 'solicitado_em', t: 'Solicitada em', f: v => v ? `${dBR(v.slice(0, 10))} ${v.slice(11, 16)}` : '<span class="chip">planilha</span>' }, { k: 'solicitante_nome', t: 'Solicitante' },
      { k: 'email_status', t: 'E-mail', f: (v, l) => l.origem === 'planilha' ? '' : !v ? '<span class="chip al" title="Nenhum e-mail cadastrado para o solicitante e o aprovador">sem destinatário</span>'
        : `<span class="chip ${v === 'enviado' ? 'ok' : v === 'erro' ? 'ru' : 'al'}" title="${esc(l.email_erro || '')}">${v === 'fila' ? 'na fila' : v}</span>${me.perfil === 1 && v === 'erro' ? ` <button class="btn sec mini" data-mail="${l.email_id}">Reenviar</button>` : ''}` },
      { k: 'obs', t: 'Obs' }], d.linhas, { limite: 1000 }), 'c12', `<a class="btn sec" href="/api/pernoites/exportar?${qsPn()}">Exportar Excel</a>`);
  ligarFiltroPn();

  const post = (acao, c) => api('/api/pernoites/' + acao, { method: 'POST', body: JSON.stringify(c) });
  const acha = v => d.linhas.find(x => x.id === +v);
  el.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    try {
      if (b.dataset.ed) editar(acha(b.dataset.ed));
      else if (b.dataset.rec) {
        const m = prompt('Motivo da recusa:'); if (m === null) return;
        await post('decidir', { id: b.dataset.rec, aprovar: false, motivo: m }); toast('Solicitação recusada'); rota();
      } else if (b.dataset.ex) {
        const l = acha(b.dataset.ex);
        if (confirm(`Excluir a hospedagem de ${l.funcionario} em ${dBR(l.entrada)}?`)) { await post('excluir', { id: l.id }); toast('Hospedagem excluída'); rota(); }
      } else if (b.dataset.mail) { await post('reenviar', { id: b.dataset.mail }); toast('E-mail voltou para a fila'); rota(); }
    } catch (err) { toast(err.message); }
  });

  const f = $('#f-hosp'); if (!f) return;
  const c = f.elements, cad = Object.fromEntries(d.funcionarios.map(x => [x.nome.toUpperCase().trim(), x]));
  function aplicaFunc() {
    const a = cad[c.funcionario.value.toUpperCase().trim()];
    for (const k of ['matricula', 'br', 'base', 'equipe']) {
      if (a) c[k].value = a[k];
      if (!adm && k !== 'equipe') { if (k === 'base') c[k].disabled = !!a; else c[k].readOnly = !!a; }
    }
  }
  const hoteis = () => { $('#dl-hot').innerHTML = d.hoteis.filter(h => !c.cidade.value || h.cidade === c.cidade.value).map(h => `<option value="${esc(h.hotel)}">`).join(''); };
  f.oninput = e => {
    if (e.target.name === 'funcionario') aplicaFunc();
    if (e.target.name === 'cidade') hoteis();
    if (adm && e.target.name === 'pernoites') c.diarias.value = c.pernoites.value * d.valor_diaria || '';
  };
  function preencher(l) {
    for (const k of ['id', 'funcionario', 'matricula', 'br', 'base', 'equipe', 'entrada', 'pernoites', 'cidade', 'hotel', 'hospedagem', 'diarias', 'obs']) if (c[k] && k in l) c[k].value = l[k] ?? '';
    hoteis();
  }
  function editar(l) {
    f.hidden = false; preencher(l); $('#h-tit').textContent = `${adm && l.status === 'SOLICITADA' ? 'Analisando' : 'Editando'} solicitação nº ${l.id}`;
    $('#h-dica').textContent = ''; $('#h-salvar').textContent = 'Salvar'; if (adm) $('#h-aprovar').hidden = l.status === 'APROVADA';
    f.scrollIntoView({ block: 'center' });
  }
  // depois de enviar, repete entrada, cidade e hotel: o ajudante costuma ir para o mesmo lugar
  if (pn.rasc) { preencher(pn.rasc); pn.rasc = null; } else { c.entrada.value = hoje; hoteis(); }
  if (adm && !c.diarias.value) c.diarias.value = c.pernoites.value * d.valor_diaria;
  $('#h-limpar').onclick = () => rota();
  f.onsubmit = async e => {
    e.preventDefault(); const aprovar = e.submitter?.value === '1', corpo = {};
    [...c].filter(x => x.name).forEach(x => { corpo[x.name] = x.value; });
    f.querySelectorAll('button').forEach(b => { b.disabled = true; });
    try {
      const r = await post('salvar', corpo);
      if (aprovar) await post('decidir', { id: r.id, aprovar: true });
      if (!corpo.id) pn.rasc = { entrada: corpo.entrada, cidade: corpo.cidade, hotel: corpo.hotel, pernoites: corpo.pernoites };
      toast(aprovar ? 'Hospedagem aprovada' : corpo.id ? 'Hospedagem salva' : `Solicitação nº ${r.id} enviada`); rota();
    } catch (err) { toast(err.message); f.querySelectorAll('button').forEach(b => { b.disabled = false; }); }
  };
} };

/* ------------------------------------------------------------------ datas: cada página guarda a última escolha de cada usuário */
const DATAS_AG = ['mes', 'q', 'de', 'ate'], DATAS_PN = ['mes', 'de', 'ate'];
const pega = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k]]));
const PADRAO_AG = pega(ag, DATAS_AG), PADRAO_PN = pega(pn, DATAS_PN);
function filtroDaPagina(nome) {       // [onde ficam as datas, campos, valor inicial de quem nunca escolheu]
  if (nome === 'agregados' || nome === 'viagem-agregado') return [ag, DATAS_AG, PADRAO_AG];
  if (nome === 'pernoites' || nome === 'hospedagem') return [pn, DATAS_PN, PADRAO_PN];
  return PAG[nome].semData ? null : [estado, ['de', 'ate'], { de: estado.filtros.data_min || '', ate: estado.filtros.data_max || '' }];
}
function aplicarDatas(nome) {
  const f = filtroDaPagina(nome); if (!f) return;
  Object.assign(f[0], f[2], estado.datas[nome]);
  if (f[0] === estado && $('#f-de')) { $('#f-de').value = estado.de; $('#f-ate').value = estado.ate; }
}
function guardarDatas() {
  const nome = estado.pagina, f = filtroDaPagina(nome); if (!f) return;
  const datas = estado.datas[nome] = pega(f[0], f[1]);
  api('/api/preferencias', { method: 'POST', body: JSON.stringify({ pagina: nome, datas }) }).catch(e => { if (e.message !== 'sessão') toast('A data não foi salva: ' + e.message); });
}

/* ------------------------------------------------------------------ gráficos que se filtram entre si, como no Power BI (nuvem)
   Clique: filtra a página pelo item (de novo, limpa). Ctrl + clique: soma ao que já está escolhido.
   O gráfico clicado continua inteiro, com o item em destaque; os demais, os cards e a tabela mostram só a seleção.
   A conta é feita em nuvem.js (cruzar) ou na própria página; aqui ficam a seleção e o clique.
   XF_PAG: página -> { início do título do painel: campo }. */
const XF_NOMES = { supervisor: 'Supervisor', br: 'BR', area: 'Área', mes: 'Mês', motivo: 'Motivo', aging: 'Aging', cidade: 'Cidade', carro: 'BR', classificacao: 'Classificação',
  tipo: 'Tipo', quinzena: 'Quinzena', custo: 'Centro de custo', dia: 'Dia', agregado: 'Agregado', localidade: 'Localidade', veiculo: 'Veículo', hotel: 'Hotel',
  funcionario: 'Funcionário', base: 'Base', status: 'Status', faixa: 'Tempo', situacao: 'Situação', ano: 'Ano', motorista: 'Motorista' };
const XF_PAG = {
  home: { 'Tendência do OTIF': 'mes' },
  otif: { 'OTIF por supervisor': 'supervisor', 'OTIF acumulado do ano': 'mes', 'OTIF por BR': 'br' },
  'otif-td': { 'OTIF por área': 'area', 'OTIF por supervisor': 'supervisor', 'Motivos das NFs': 'motivo' },
  supervisor: { 'OTIF por BR': 'br', 'OTIF mês a mês': 'mes' },
  'not-delivered': { 'Por supervisor': 'supervisor', 'Por área': 'area' },
  transito: { 'Por supervisor': 'supervisor', 'Por área': 'area', 'Por aging': 'aging', 'Por cidade': 'cidade' },
  'falta-sobra': { 'Por supervisor': 'supervisor', 'Por área': 'area', 'Por carro': 'carro', 'Por cidade': 'cidade' },
  sav: { 'Por classificação': 'classificacao', 'Por supervisor': 'supervisor', 'Por tipo': 'tipo' },
  falsa: { 'Status atual': 'status', 'Por supervisor': 'supervisor', 'Por BR': 'br', 'Tempo desde': 'faixa' },
  agregados: { 'Frete × Rem BAT por quinzena': 'quinzena', 'Frete × Rem BAT por centro': 'custo', 'Viagens por dia': 'dia', 'Frete por agregado': 'agregado',
    'Km extra por agregado': 'agregado', 'Frete por localidade': 'localidade', 'Fiorino': 'veiculo' },
  pernoites: { 'Hospedagem × diárias': 'mes', 'Custo por supervisor': 'supervisor', 'Pernoites por dia': 'dia', 'Custo por cidade': 'cidade', 'Hospedagem por hotel': 'hotel',
    'Custo por funcionário': 'funcionario', 'Custo por base': 'base' },
  'rd-extras': { 'Por motorista': 'motorista' },
  'rd-pernoites': { 'Por motorista': 'motorista' },
  'rd-faturamento': { 'Faturamento mês a mês': 'mes', 'Viagens por mês': 'mes', 'Faturamento por ano': 'ano', 'Média de viagens': 'ano', 'Variação sobre': 'mes' },
};
estado.xf = {};
let xfTela = '', xfFila = Promise.resolve();
const xfTem = (dim, v) => (estado.xf[dim] || []).includes(v);
/* linha passa na seleção? campos: { campo: linha => valor ou [valores] }; "exceto" é o campo do gráfico que está sendo montado */
const xfPassa = (campos, exceto) => l => Object.entries(estado.xf).every(([d, vs]) => d === exceto || !campos[d] || [].concat(campos[d](l)).some(v => vs.includes(v)));

function xfEntrar(nome, arg) {            // outra página (ou outro supervisor) começa sem seleção
  const tela = nome === 'supervisor' ? `${nome}/${arg || ''}` : nome;
  if (tela !== xfTela) { xfTela = tela; estado.xf = {}; }
}
function xfEscolher(dim, v, soma) {
  const atual = estado.xf, so = Object.keys(atual).length === 1 && atual[dim]?.length === 1 && atual[dim][0] === v;
  if (!soma) estado.xf = so ? {} : { [dim]: [v] };
  else {
    const vs = xfTem(dim, v) ? atual[dim].filter(x => x !== v) : [...(atual[dim] || []), v];
    estado.xf = { ...atual, [dim]: vs };
    if (!vs.length) delete estado.xf[dim];
  }
  xfRedesenhar();
}
/* refaz a página no lugar, sem "Carregando" e sem perder a rolagem */
function xfRedesenhar() {
  const nome = estado.pagina;
  xfFila = xfFila.then(async () => {
    const el = $('#conteudo');
    if (estado.pagina !== nome || !el) return;
    const arg = location.hash.slice(1).split('/')[1], y = window.scrollY, foco = document.activeElement?.dataset?.x, focoDim = document.activeElement?.dataset?.dim;
    const lados = [...el.querySelectorAll('.colunas')].map(c => c.scrollLeft);
    try { await PAG[nome].r(el, arg ? decodeURIComponent(arg) : ''); } catch (e) { if (e.message !== 'sessão') toast(e.message); return; }
    if (estado.pagina !== nome) return;
    xfPreparar(el, nome);
    el.querySelectorAll('.colunas').forEach((c, i) => { c.scrollLeft = lados[i] || 0; });
    if (foco) [...el.querySelectorAll('.xf')].find(i => i.dataset.x === foco && i.dataset.dim === focoDim)?.focus({ preventScroll: true });
    window.scrollTo(0, y);
  });
}
function xfMarcar(i, dim, v) {
  const sel = xfTem(dim, v);
  i.classList.add('xf'); i.classList.toggle('xf-sel', sel);
  i.dataset.dim = dim; i.dataset.x = v;
  i.setAttribute('role', 'button'); i.setAttribute('tabindex', '0'); i.setAttribute('aria-pressed', sel);
}
function xfPreparar(el, nome) {
  const mapa = XF_PAG[nome]; if (!mapa) return;
  el.querySelectorAll('.painel').forEach(p => {
    const t = p.querySelector('h3')?.textContent || '', dim = mapa[Object.keys(mapa).find(k => t.startsWith(k))];
    if (!dim) return;
    p.classList.toggle('xf-ativo', !!estado.xf[dim]);
    p.querySelectorAll('.barras .l, .colunas .col, .rd-var .l').forEach(i => xfMarcar(i, dim, i.querySelector('.n, .cn').textContent.trim().replace(/\*$/, '')));
    p.querySelectorAll('.linha circle').forEach(c => {
      const v = c.querySelector('title').textContent.split(': ')[0], alvo = c.cloneNode(true);     // alvo invisível maior: o ponto é pequeno para clicar
      c.classList.toggle('xf-ponto', xfTem(dim, v));
      alvo.setAttribute('r', 16); alvo.setAttribute('class', 'xf-alvo'); xfMarcar(alvo, dim, v);
      c.after(alvo);
    });
  });
  const chips = Object.entries(estado.xf).flatMap(([d, vs]) => vs.map(v => `<button class="chip xf-chip" data-dim="${esc(d)}" data-x="${esc(v)}" title="Tirar este filtro">${esc(XF_NOMES[d] || d)}: <b>${esc(v)}</b> ✕</button>`));
  const b = document.createElement('div');
  b.className = 'xf-barra';
  b.innerHTML = chips.length ? `${chips.join('')}<button class="btn sec" id="xf-limpar">Limpar filtros</button>` : '<span>Clique em um gráfico para filtrar a página.<span class="xf-ctrl"> Ctrl + clique soma filtros.</span></span>';
  el.prepend(b);
}
document.addEventListener('click', e => {
  if (e.target.closest('#xf-limpar')) { estado.xf = {}; xfRedesenhar(); return; }
  const c = e.target.closest('.xf-chip'); if (c) { xfEscolher(c.dataset.dim, c.dataset.x, true); return; }
  const i = e.target.closest('.xf'); if (i) xfEscolher(i.dataset.dim, i.dataset.x, e.ctrlKey || e.metaKey);
});
document.addEventListener('keydown', e => {
  const i = (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('.xf');
  if (i) { e.preventDefault(); xfEscolher(i.dataset.dim, i.dataset.x, e.ctrlKey || e.metaKey); }
});

/* ------------------------------------------------------------------ avisos no WhatsApp (nuvem)
   O WhatsApp não permite envio automático em grupo: o botão abre a mensagem pronta e a pessoa escolhe o grupo.
   Só resumo: sem valores, nomes de funcionários ou hotéis. Lançamentos seguidos se juntam em uma mensagem. */
const SITE_ZAP = 'https://horizonteopmg.github.io';
const linkZap = linhas => 'https://wa.me/?text=' + encodeURIComponent(['*Portal Horizonte*', ...linhas, SITE_ZAP].join('\n'));
const pendZap = new Map();     // assunto → { itens, texto(quantidade) }

function avisarZap(assunto, itens, texto) {
  const p = pendZap.get(assunto) || { itens: new Set() };
  itens.forEach(i => p.itens.add(i)); p.texto = texto; pendZap.set(assunto, p);
  mostrarZap();
}
function mostrarZap() {
  $('#zap')?.remove();
  const app = $('#app'); if (!app || !pendZap.size) return;
  const linhas = [...pendZap.values()].map(p => '• ' + p.texto(p.itens.size));
  const b = document.createElement('div'); b.id = 'zap'; b.className = 'zap'; b.setAttribute('role', 'status');
  b.innerHTML = `<b>Avisar o grupo?</b><div>${linhas.map(esc).join('<br>')}</div>
    <span><a class="btn zap-btn" target="_blank" rel="noopener" href="${esc(linkZap(linhas))}">Avisar no WhatsApp</a>
    <button class="btn sec" type="button">Dispensar</button></span>`;
  const fim = () => { pendZap.clear(); b.remove(); };
  b.querySelector('a').addEventListener('click', () => setTimeout(fim, 300));
  b.querySelector('button').onclick = fim;
  app.append(b);
}

/* Visão geral do administrador: aviso de indicadores atualizados (lembra, neste navegador, o que já foi avisado) */
function faixaZap() {
  const F = estado.filtros, at = F.atualizado; if (estado.me.perfil !== 1 || !at) return '';
  const href = linkZap([`Indicadores atualizados em ${at}`, ...(F.data_max ? [`OTIF com dados até ${dBR(F.data_max)}`] : [])]);
  const ja = localStorage.getItem('zap_indicadores') === at;
  return `<div class="info zap-faixa"><span>Indicadores atualizados em <b>${esc(at)}</b>${F.data_max ? `, OTIF até <b>${dBR(F.data_max)}</b>` : ''}.<small id="zap-ja" ${ja ? '' : 'hidden'}> Mensagem já aberta neste navegador.</small></span>
    <a class="btn zap-btn" target="_blank" rel="noopener" href="${esc(href)}" onclick="localStorage.setItem('zap_indicadores', estado.filtros.atualizado); document.getElementById('zap-ja').hidden = false">Avisar no WhatsApp</a></div>`;
}

/* ------------------------------------------------------------------ hospedagem (nuvem): lista por solicitante, limite de horário e vouchers
   O montar_site.py coloca este arquivo dentro do app.js; substitui a tela de hospedagem do portal local. */
PAG.hospedagem = { t: 'Solicitação de hospedagem', s: 'Lista de pernoites, aprovação e vouchers', semData: true, async r(el) {
  const d = await api('/api/pernoites/lista?' + qsPn({ status: pn.status })), me = estado.me, adm = d.aprova, T = d.tela;
  const campo = (rot, html, cls = '') => `<label class="campo ${cls}"><span>${rot}</span>${html}</label>`;
  const dl = (id, lista) => `<datalist id="${id}">${lista.map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;
  const chipMail = (v, erro) => !v ? '<span class="chip al">sem destinatário</span>'
    : `<span class="chip ${v === 'enviado' ? 'ok' : v === 'erro' ? 'ru' : 'al'}" title="${esc(erro || '')}">${v === 'fila' ? 'na fila' : v}</span>`;
  const R = T.rascunhos, pode = d.pode_solicitar, X = T.excecao;

  function situacao() {
    if (!pode) return adm ? '<div class="info">Você aprova hospedagens. Clique em <b>Analisar</b> para informar hotel e valor e aprovar.</div>' : '<div class="info">Seu perfil é somente leitura nesta tela.</div>';
    if (T.liberado) {
      const exc = T.no_horario ? '' : `<b>Exceção liberada pelo gerente.</b> Vale para uma lista, só hoje. `;
      return `<div class="${T.extra || exc ? 'aviso' : 'info'}">${exc}${T.extra ? 'Você já encerrou uma lista hoje: o que adicionar agora vai como <b>EXTRA</b>.'
        : `Adicione todas as pernoites e clique em <b>Encerrar solicitação</b>: sai um e-mail só, com a lista inteira.`}${T.no_horario ? ` Horário limite: <b>${esc(T.limite)}</b>.` : ''}</div>`;
    }
    const aviso = `<b>Solicitações encerradas por hoje (limite ${esc(T.limite)}).</b>${R.length ? ` Sua lista com ${R.length} pernoite(s) não foi encerrada a tempo e ainda não foi enviada.` : ''}`;
    if (X) return `<div class="aviso">${aviso}<br>Exceção pedida em ${esc(X.pedido_em)} ao gerente ${esc(T.gerente)}. E-mail: ${chipMail(X.email_status)}
      ${X.resposta ? `<br>O gerente respondeu: “${esc(X.resposta)}”. A resposta não traz uma aprovação clara, então o acesso continua fechado.` : '<br>Quando ele responder aprovando, o acesso abre sozinho em cerca de 1 minuto.'}
      <div style="margin-top:8px"><button class="btn sec mini" data-atualizar="1">Verificar agora</button></div></div>`;
    return `<form class="aviso" id="f-exc">${aviso}<br>Para solicitar mesmo assim, peça a exceção ao gerente ${esc(T.gerente)}. Ele recebe um e-mail e, se aprovar, o acesso abre sozinho.
      <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><input name="motivo" maxlength="500" required placeholder="Motivo da exceção" aria-label="Motivo da exceção" style="flex:1;min-width:220px;padding:8px 10px;border:1px solid var(--borda);border-radius:8px">
      <button class="btn">Pedir exceção por e-mail</button></div></form>`;
  }

  const lista = !pode || !R.length ? '' : `<div style="margin-bottom:14px">${painel(`${T.extra ? 'Sua lista EXTRA' : 'Sua lista'} <small>${R.length} pernoite(s), ainda não enviada</small>`, tabela('t-rasc', [
    { k: 'id', t: '', f: v => `<button class="btn sec mini" data-ed="${v}">Editar</button> <button class="btn sec mini" data-ex="${v}">Tirar</button>` },
    { k: 'funcionario', t: 'Funcionário' }, { k: 'equipe', t: 'Supervisor' }, { k: 'entrada', t: 'Entrada', f: dBR }, { k: 'pernoites', t: 'Pernoites', r: 1, f: num },
    { k: 'cidade', t: 'Cidade' }, { k: 'hotel', t: 'Hotel' }, { k: 'obs', t: 'Obs' }], R, { busca: false, limite: 1000 }), 'c12',
    `<button class="btn" data-encerrar="1" ${T.liberado ? '' : 'disabled'}>Encerrar solicitação${T.extra ? ' extra' : ''}</button>`)}</div>`;

  const vouchers = !T.vouchers.length && !T.supervisores.length ? '' : `<div style="margin-bottom:14px">${painel('Vouchers <small>ficam 24 horas no portal</small>',
    (T.supervisores.length ? `<form id="f-vou" class="form-ag" style="margin-bottom:10px">
        ${campo('Supervisor', `<select name="supervisor" required><option value="">Selecione</option>${T.supervisores.map(s => `<option value="${esc(s.matricula)}" ${s.email ? '' : 'disabled'}>${esc(s.nome)}${s.email ? '' : ' (sem e-mail)'}</option>`).join('')}</select>`, 'l2')}
        ${campo('Arquivos PDF', '<input type="file" name="arquivos" accept="application/pdf,.pdf" multiple required>', 'l2')}
        ${campo('Observação', '<input name="obs" maxlength="500">')}
        <div class="campo"><button class="btn full">Enviar por e-mail</button></div></form>` : '')
    + (T.vouchers.length ? tabela('t-vou', [
      { k: 'id', t: '', f: v => `<button class="btn sec mini" data-baixar="${v}">Baixar</button>` }, { k: 'nome', t: 'Arquivo' }, { k: 'supervisor', t: 'Supervisor' },
      { k: 'criado_em', t: 'Enviado em' }, { k: 'ate', t: 'Disponível até' }, { k: 'email_status', t: 'E-mail', f: (v, l) => chipMail(v, l.email_erro) }], T.vouchers, { busca: false, limite: 1000 })
      : '<div class="vazio">Nenhum voucher nas últimas 24 horas.</div>'), 'c12')}</div>`;

  el.innerHTML = situacao() + (!pode && !adm ? '' : `
    <form class="painel" id="f-hosp" ${pode && T.liberado ? '' : 'hidden'} autocomplete="off" style="margin-bottom:14px"><h3 id="h-tit">${T.extra ? 'Adicionar pernoite extra' : 'Adicionar pernoite'}</h3>
      ${dl('dl-func', d.funcionarios.map(f => f.nome))}${dl('dl-cid', d.cidades)}<datalist id="dl-hot"></datalist><input type="hidden" name="id">
      <div class="form-ag">
        ${campo('Funcionário', '<input name="funcionario" list="dl-func" required>', 'l2')}
        ${campo('Matrícula', '<input name="matricula" required>')}
        ${campo('BR', '<input name="br">')}
        ${campo('Base', `<select name="base" required>${opcoes(d.bases, '', 'Selecione')}</select>`)}
        ${campo('Supervisor', adm ? `<select name="equipe" required>${opcoes(d.equipes, '', 'Selecione')}</select>` : `<input name="equipe" value="${esc(me.equipe)}" readonly>`)}
        ${campo('Entrada', '<input type="date" name="entrada" required>')}
        ${campo('Pernoites', '<input type="number" name="pernoites" min="1" max="60" value="1" required>')}
        ${campo('Cidade do pernoite', '<input name="cidade" list="dl-cid" required>', 'l2')}
        ${campo('Hotel', '<input name="hotel" list="dl-hot">', 'l2')}
        ${adm ? campo('Hospedagem (R$)', '<input type="number" name="hospedagem" min="0" step="0.01">') + campo('Diárias (R$)', '<input type="number" name="diarias" min="0" step="0.01">') : ''}
        ${campo('Observação', '<input name="obs" maxlength="300">', 'l2')}
      </div>
      <div class="totais-ag"><span id="h-dica">Entra na sua lista. Nada é enviado até você encerrar.</span><span class="acoes"><button type="button" class="btn sec" id="h-limpar">Limpar</button>
        <button class="btn" id="h-salvar" value="">Adicionar à lista</button> ${adm ? '<button class="btn" id="h-aprovar" value="1" hidden>Salvar e aprovar</button>' : ''}</span></div>
    </form>`) + lista + vouchers + filtroPn(d, true)
    + painel(`Solicitações <small>entrada de ${dBR(pn.de)} a ${dBR(pn.ate)}</small>`, tabela('t-hosp', [
      { k: 'id', t: '', f: (v, l) => (l.pode_editar ? `<button class="btn sec mini" data-ed="${v}">${adm && l.status === 'SOLICITADA' ? 'Analisar' : 'Editar'}</button> ` : '')
        + (adm && l.status === 'SOLICITADA' ? `<button class="btn sec mini" data-rec="${v}">Recusar</button> ` : '') + (l.pode_excluir ? `<button class="btn sec mini" data-ex="${v}">Excluir</button>` : '') },
      { k: 'status', t: 'Situação', f: (v, l) => `<span class="chip ${ST_PN[v][1]}" title="${esc(l.motivo || '')}">${ST_PN[v][0]}</span>${l.extra ? ' <span class="chip al">EXTRA</span>' : ''}` },
      { k: 'lista_id', t: 'Lista', f: v => v ?? '' },
      { k: 'entrada', t: 'Entrada', f: dBR }, { k: 'funcionario', t: 'Funcionário' }, { k: 'equipe', t: 'Supervisor' }, { k: 'cidade', t: 'Cidade' },
      { k: 'hotel', t: 'Hotel' }, { k: 'pernoites', t: 'Pernoites', r: 1, f: num },
      { k: 'hospedagem', t: 'Hospedagem', r: 1, f: v => v == null ? '<span class="chip al">sem valor</span>' : moeda(v) },
      { k: 'diarias', t: 'Diárias', r: 1, f: moeda }, { k: 'total', t: 'Total', r: 1, f: moeda },
      { k: 'solicitado_em', t: 'Solicitada em', f: v => v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '<span class="chip">planilha</span>' }, { k: 'solicitante_nome', t: 'Solicitante' },
      { k: 'email_status', t: 'E-mail', f: (v, l) => l.origem === 'planilha' ? '' : chipMail(v, l.email_erro) + (me.perfil === 1 && v === 'erro' ? ` <button class="btn sec mini" data-mail="${l.email_id}">Reenviar</button>` : '') },
      { k: 'obs', t: 'Obs' }], d.linhas, { limite: 1000 }), 'c12', `<a class="btn sec" href="/api/pernoites/exportar?${qsPn()}">Exportar Excel</a>`);
  ligarFiltroPn();

  const post = (acao, c = {}) => api('/api/pernoites/' + acao, { method: 'POST', body: JSON.stringify(c) });
  const acha = v => [...R, ...d.linhas].find(x => x.id === +v);
  el.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const travar = ['encerrar', 'baixar'].some(k => b.dataset[k]);
    try {
      if (travar) b.disabled = true;
      if (b.dataset.ed) editar(acha(b.dataset.ed));
      else if (b.dataset.atualizar) rota();
      else if (b.dataset.encerrar) {
        if (confirm(`Encerrar a lista com ${R.length} pernoite(s)? O e-mail é enviado e novos pedidos de hoje serão EXTRA.`)) {
          const r = await post('encerrar'), eqs = [...new Set(R.map(l => l.equipe).filter(Boolean))].join(', ');
          avisarZap('lista' + r.lista, [r.lista], () => `Hospedagem: lista nº ${r.lista}${r.extra ? ' (extra)' : ''} enviada com ${r.qt} pernoite(s)${eqs ? ` · equipe ${eqs}` : ''}`); toast(`Lista nº ${r.lista}${r.extra ? ' (extra)' : ''} enviada com ${r.qt} pernoite(s)`); rota(); return;
        }
      } else if (b.dataset.baixar) {
        const v = await api('/api/pernoites/voucher?id=' + b.dataset.baixar);
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([Uint8Array.from(atob(v.conteudo), x => x.charCodeAt(0))], { type: 'application/pdf' }));
        a.download = v.nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      } else if (b.dataset.rec) {
        const m = prompt('Motivo da recusa:'); if (m === null) return;
        await post('decidir', { id: b.dataset.rec, aprovar: false, motivo: m }); toast('Solicitação recusada'); rota();
      } else if (b.dataset.ex) {
        const l = acha(b.dataset.ex), rasc = l.status === 'RASCUNHO';
        if (confirm(`${rasc ? 'Tirar da lista' : 'Excluir'} a hospedagem de ${l.funcionario} em ${dBR(l.entrada)}?`)) { await post('excluir', { id: l.id }); toast(rasc ? 'Tirada da lista' : 'Hospedagem excluída'); rota(); }
      } else if (b.dataset.mail) { await post('reenviar', { id: b.dataset.mail }); toast('E-mail voltou para a fila'); rota(); }
    } catch (err) { toast(err.message); }
    if (travar) b.disabled = false;
  });

  const enviando = (form, texto, faz) => { if (!form) return; form.onsubmit = async e => {
    e.preventDefault(); const b = form.querySelector('button'), t = b.textContent; b.disabled = true; b.textContent = texto;
    try { await faz(form.elements); rota(); } catch (err) { toast(err.message); b.disabled = false; b.textContent = t; }
  }; };
  enviando($('#f-exc'), 'Enviando…', async x => { await post('excecao', { motivo: x.motivo.value }); toast('Pedido enviado ao gerente'); });
  enviando($('#f-vou'), 'Enviando…', async x => {
    const arqs = [...x.arquivos.files];
    if (arqs.reduce((s, a) => s + a.size, 0) > 10 * 1024 * 1024) throw new Error('Os arquivos passam de 10 MB somados.');
    const arquivos = await Promise.all(arqs.map(a => new Promise((ok, erro) => {
      const r = new FileReader(); r.onload = () => ok({ nome: a.name, conteudo: r.result.split(',')[1] || '' }); r.onerror = () => erro(new Error(`Não foi possível ler ${a.name}.`)); r.readAsDataURL(a);
    })));
    const r = await post('voucher', { supervisor: x.supervisor.value, arquivos, obs: x.obs.value }), eq = T.supervisores.find(s => s.matricula === x.supervisor.value)?.equipe;
    avisarZap('voucher' + eq, arqs.map(() => Symbol()), n => `Vouchers de hospedagem disponíveis: ${n}${eq ? ` · equipe ${eq}` : ''} (ficam 24 horas no portal)`); toast(`${r.qt} voucher(s) na fila: o e-mail sai em cerca de 1 minuto`);
  });

  const f = $('#f-hosp'); if (!f) return;
  const c = f.elements, cad = Object.fromEntries(d.funcionarios.map(x => [x.nome.toUpperCase().trim(), x]));
  function aplicaFunc() {
    const a = cad[c.funcionario.value.toUpperCase().trim()];
    for (const k of ['matricula', 'br', 'base', 'equipe']) {
      if (a) c[k].value = a[k];
      if (!adm && k !== 'equipe') { if (k === 'base') c[k].disabled = !!a; else c[k].readOnly = !!a; }
    }
  }
  const hoteis = () => { $('#dl-hot').innerHTML = d.hoteis.filter(h => !c.cidade.value || h.cidade === c.cidade.value).map(h => `<option value="${esc(h.hotel)}">`).join(''); };
  f.oninput = e => {
    if (e.target.name === 'funcionario') aplicaFunc();
    if (e.target.name === 'cidade') hoteis();
    if (adm && e.target.name === 'pernoites') c.diarias.value = c.pernoites.value * d.valor_diaria || '';
  };
  function preencher(l) {
    for (const k of ['id', 'funcionario', 'matricula', 'br', 'base', 'equipe', 'entrada', 'pernoites', 'cidade', 'hotel', 'hospedagem', 'diarias', 'obs']) if (c[k] && k in l) c[k].value = l[k] ?? '';
    hoteis();
  }
  function editar(l) {
    const rasc = l.status === 'RASCUNHO';
    f.hidden = false; preencher(l); $('#h-tit').textContent = rasc ? `Editando ${l.funcionario} na sua lista` : `${adm && l.status === 'SOLICITADA' ? 'Analisando' : 'Editando'} solicitação nº ${l.id}`;
    $('#h-dica').textContent = ''; $('#h-salvar').textContent = 'Salvar'; if (adm) $('#h-aprovar').hidden = rasc || l.status === 'APROVADA';
    f.scrollIntoView({ block: 'center' });
  }
  // depois de adicionar, repete entrada, cidade e hotel: o ajudante costuma ir para o mesmo lugar
  if (pn.rasc) { preencher(pn.rasc); pn.rasc = null; if (!f.hidden) c.funcionario.focus(); } else { c.entrada.value = hoje; hoteis(); }
  if (adm && !c.diarias.value) c.diarias.value = c.pernoites.value * d.valor_diaria;
  $('#h-limpar').onclick = () => rota();
  f.onsubmit = async e => {
    e.preventDefault(); const aprovar = e.submitter?.value === '1', corpo = {};
    [...c].filter(x => x.name).forEach(x => { corpo[x.name] = x.value; });
    f.querySelectorAll('button').forEach(b => { b.disabled = true; });
    try {
      const r = await post('salvar', corpo);
      if (aprovar) await post('decidir', { id: r.id, aprovar: true });
      if (!corpo.id) pn.rasc = { entrada: corpo.entrada, cidade: corpo.cidade, hotel: corpo.hotel, pernoites: corpo.pernoites };
      toast(aprovar ? 'Hospedagem aprovada' : corpo.id ? 'Hospedagem salva' : 'Adicionada à sua lista'); rota();
    } catch (err) { toast(err.message); f.querySelectorAll('button').forEach(b => { b.disabled = false; }); }
  };
} };

/* ------------------------------------------------------------------ redespacho (nuvem): área do motorista e consultas do ADM
   O montar_site.py coloca este arquivo dentro do app.js. Regras e cálculos ficam no banco (12_redespacho_consulta.sql). */
const RD = { seg: '', ref: '', de: '', ate: '', mot: '' };
const rdMot = () => estado.me && estado.me.perfil === 6;
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MESES_RD = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const rdD = s => new Date(s + 'T12:00:00');
const rdIso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const rdSoma = (s, n) => { const d = rdD(s); d.setDate(d.getDate() + n); return rdIso(d); };
const rdBR = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '';
const rdBRano = s => s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '';
const rdHoje = () => rdIso(new Date());
/* segunda da semana a mostrar: de segunda a sexta a semana corrente; sábado e domingo, a seguinte (como no Lovable) */
function rdSegPadrao() {
  const d = new Date(), w = d.getDay();
  d.setDate(d.getDate() + (w === 0 ? 1 : w === 6 ? 2 : 1 - w));
  return rdIso(d);
}
/* períodos da RV (21 a 20), do atual para trás; o nome é o mês em que termina */
function rdPeriodos(n = 12) {
  const h = new Date(), fim = new Date(h.getFullYear(), h.getMonth() + (h.getDate() > 20 ? 1 : 0), 20, 12), out = [];
  for (let i = 0; i < n; i++) {
    const f = new Date(fim.getFullYear(), fim.getMonth() - i, 20, 12), ini = new Date(f.getFullYear(), f.getMonth() - 1, 21, 12);
    out.push({ ref: rdIso(f), nome: `${MESES_RD[f.getMonth()]}/${String(f.getFullYear()).slice(2)}`, txt: `${rdBR(rdIso(ini))} a ${rdBR(rdIso(f))}`, de: rdIso(ini), ate: rdIso(f) });
  }
  return out;
}
const rdPeriodoSel = () => {
  const ps = rdPeriodos();
  return `<label>Período da RV <select id="rd-ref">${ps.map((p, i) => `<option value="${p.ref}" ${p.ref === (RD.ref || ps[0].ref) ? 'selected' : ''}>${i === 0 ? 'Atual' : i === 1 ? 'Anterior' : p.nome} · ${p.txt}</option>`).join('')}</select></label>`;
};
const rdBarra = html => `<div class="filtros rd-filtro">${html}</div>`;
Object.assign(ic, {
  calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  moeda: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
});
/* qual página abre: o motorista só a área dele; o redespacho do ADM só para o ADM */
function rdRota(r) {
  const me = estado.me, rd = /^rd-/.test(r || '');
  if (me.perfil === 6) return PAG[r] && rd && !['rd-extras', 'rd-faturamento', 'rd-lancar'].includes(r) ? r : 'rd-escala';
  if (r === 'rd-extra' && me.perfil === 1) return 'rd-extras';
  if (rd) return PAG[r] && me.perfil === 1 ? r : 'home';
  return PAG[r] && !(['usuarios', 'fontes'].includes(r) && me.perfil !== 1) ? r : 'home';
}
/* menu do ADM: quantas extras esperam aprovação */
const rdRotuloExtras = () => `Extras${estado.me.rd_pendentes ? ` (${estado.me.rd_pendentes})` : ''}`;
const rdPost = (acao, c) => api('/api/rd/extra/' + acao, { method: 'POST', body: JSON.stringify(c) });
const rdSit = (v, l) => v === 'PENDENTE' ? '<span class="chip al">pendente de aprovação</span>' : v === 'APROVADA' ? '<span class="chip ok">aprovada</span>'
  : `<span class="chip ru">recusada</span>${l.motivo ? `<br><small>${esc(l.motivo)}</small>` : ''}`;
const rdTipo = v => v.tipo === 'Extra' ? `<span class="chip al">Extra${v.status === 'PENDENTE' ? ' · pendente de aprovação' : ''}</span>` : '';

/* ---------------------------------------------------------------- escala da semana */
PAG['rd-escala'] = { t: 'Escala', s: 'Trechos da semana', semData: true, async r(el) {
  if (!RD.seg) RD.seg = rdSegPadrao();
  const d = await api('/api/rd/escala?' + new URLSearchParams({ seg: RD.seg })), adm = d.papel === 'adm';
  if ($('#titulo small')) $('#titulo small').textContent = adm ? 'Escala de todos os motoristas' : 'Seus trechos da semana';
  const placa = Object.fromEntries(d.motoristas.map(m => [m.matricula, m.placa]));
  const dias = [0, 1, 2, 3, 4, 5, 6].map(i => rdSoma(d.seg, i)).filter((dia, i) => i < 5 || d.viagens.some(v => v.data === dia));
  const card = dia => {
    const vs = d.viagens.filter(v => v.data === dia), w = rdD(dia).getDay();
    const sem = adm ? d.motoristas.filter(m => !vs.some(v => v.matricula === m.matricula)).map(m => m.nome.split(' ')[0]) : [];
    return `<div class="painel rd-dia ${dia === d.hoje ? 'hoje' : ''}"><h3>${DIAS[w]}<span class="acoes">${rdBR(dia)}${dia === d.hoje ? ' · hoje' : ''}</span></h3>
      ${vs.length ? vs.map(v => `<div class="rd-viagem">${adm ? `<div class="rd-quem"><b>${esc(v.motorista)}</b><small>${esc(v.matricula || '')}${placa[v.matricula] ? ' · ' + esc(placa[v.matricula]) : ''}</small></div>` : ''}
        <div class="rd-trecho">${esc(v.trecho)} ${rdTipo(v)}</div></div>`).join('')
        : `<div class="vazio">${adm ? 'Nenhum motorista escalado' : 'Sem trecho programado'}</div>`}
      ${sem.length && vs.length ? `<div class="rd-sem">Sem escala: ${esc(sem.join(', '))}</div>` : ''}</div>`;
  };
  const fim = rdSoma(d.seg, 4);
  el.innerHTML = rdBarra(`<button class="btn sec mini" id="rd-ant" aria-label="Semana anterior">‹</button><b>Semana de ${rdBR(d.seg)} a ${rdBR(fim)}</b>
      <button class="btn sec mini" id="rd-prox" aria-label="Próxima semana">›</button>${RD.seg !== rdSegPadrao() ? '<button class="btn sec mini" id="rd-hoje">Esta semana</button>' : ''}`)
    + (d.viagens.length ? '' : '<div class="info">Sem escala programada até o momento. A escala desta semana ainda está em construção.</div>')
    + `<div class="rd-semana">${dias.map(card).join('')}</div>`;
  $('#rd-ant').onclick = () => { RD.seg = rdSoma(d.seg, -7); rota(); };
  $('#rd-prox').onclick = () => { RD.seg = rdSoma(d.seg, 7); rota(); };
  if ($('#rd-hoje')) $('#rd-hoje').onclick = () => { RD.seg = rdSegPadrao(); rota(); };
} };

/* ---------------------------------------------------------------- RV */
PAG['rd-rv'] = { t: 'RV', s: 'Remuneração variável do período (21 a 20)', semData: true, async r(el) {
  const d = await api('/api/rd/rv?' + new URLSearchParams({ ref: RD.ref })), adm = d.papel === 'adm';
  const eu = d.por_motorista.find(m => m.matricula === d.eu);
  const pend = d.extras.filter(x => x.status === 'PENDENTE');
  const ext = d.extras.filter(x => x.status === 'APROVADA');
  const formula = `${moeda(d.total_normais)} ÷ ${d.divisor} motoristas`;
  const kpis = adm ? `<div class="kpis">
      ${kpi('Total das viagens normais', moeda(d.total_normais), `${num(d.qt_normais)} viagem(ns)`, { destaque: true })}
      ${kpi('RV por motorista', moeda(d.rv), formula)}
      ${kpi('Extras', moeda(ext.reduce((s, x) => s + x.valor, 0)), `${num(ext.length)} trecho(s) · fora da soma da RV`)}</div>`
    : `<div class="kpis">
      ${kpi('Sua RV no período', moeda((d.rv || 0) + (eu ? eu.extras : 0)), `RV ${moeda(d.rv)} + extras ${moeda(eu ? eu.extras : 0)}`, { destaque: true })}
      ${kpi('RV equalizada', moeda(d.rv), formula)}
      ${kpi('Suas extras', moeda(eu ? eu.extras : 0), `${num(eu ? eu.qt_extras : 0)} trecho(s) aprovado(s) · fora da soma da RV`)}
      ${kpi('Suas viagens normais', num(eu ? eu.viagens : 0), `de ${num(d.qt_normais)} no período`)}</div>`;
  const porMot = !adm ? '' : painel('Por motorista <small>valor = RV + extras do motorista</small>', tabela('rd-t-mot', [
    { k: 'nome', t: 'Motorista' }, { k: 'viagens', t: 'Viagens normais', r: 1, f: num }, { k: 'extras', t: 'Extras', r: 1, f: (v, l) => `${moeda(v)} <small>(${num(l.qt_extras)})</small>` },
    { k: 'total', t: 'Valor', r: 1, f: v => `<b>${moeda(v)}</b>` }], d.por_motorista.map(m => ({ ...m, total: (d.rv || 0) + m.extras })), { busca: false }), 'c12');
  const extras = painel(adm ? 'Extras do período' : 'Suas extras <small>não entram na soma da RV</small>', (pend.length && !adm ? `<div class="aviso">${pend.length} extra(s) pendente(s) de aprovação: só contam depois de aprovadas.</div>` : '')
    + tabela('rd-t-ext', [{ k: 'data', t: 'Data', f: rdBR }, { k: 'trecho', t: 'Trecho' }, ...(adm ? [{ k: 'motorista', t: 'Motorista' }] : []),
      { k: 'status', t: 'Situação', f: v => v === 'PENDENTE' ? '<span class="chip al">pendente de aprovação</span>' : '<span class="chip ok">aprovada</span>' },
      { k: 'valor', t: 'Valor', r: 1, f: moeda }], d.extras, { busca: adm }), 'c12');
  const normais = painel('Todas as viagens normais do período <small>entram na soma da RV</small>', tabela('rd-t-norm', [
    { k: 'data', t: 'Data', f: rdBR }, { k: 'trecho', t: 'Trecho' },
    { k: 'motorista', t: 'Motorista', f: (v, l) => v ? (l.minha && !adm ? `<b class="rd-minha">${esc(v)}</b>` : esc(v)) : '<span class="rd-oculto">Motorista oculto</span>' },
    { k: 'valor', t: 'Valor', r: 1, f: moeda }], d.normais, { busca: adm, limite: 500 }), 'c12');
  el.innerHTML = rdBarra(rdPeriodoSel() + `<span class="chip">${rdBRano(d.de)} a ${rdBRano(d.ate)}</span>`) + kpis
    + `<div class="grade">${porMot}${extras}${normais}</div>`;
  $('#rd-ref').onchange = e => { RD.ref = e.target.value; rota(); };
} };

/* ---------------------------------------------------------------- viagem extra lançada pelo motorista (15_redespacho_extras.sql) */
PAG['rd-extra'] = { t: 'Lançar viagem extra', s: 'Data e trecho; o valor vem do Cadastro TMS', semData: true, async r(el) {
  const d = await api('/api/rd/extra'), valor = Object.fromEntries(d.trechos.map(t => [t.trecho, t.valor]));
  const pend = d.linhas.filter(l => l.status === 'PENDENTE');
  el.innerHTML = `<form class="painel" id="rd-f" autocomplete="off" style="margin-bottom:14px"><h3>Nova viagem extra</h3><div class="form-ag">
      <label class="campo l2">Data da viagem<input type="date" name="data" required min="${d.de}" max="${d.hoje}" value="${d.hoje}"></label>
      <label class="campo l2">Trecho<select name="trecho" required><option value="">Escolha o trecho</option>${d.trechos.map(t => `<option value="${esc(t.trecho)}">${esc(t.trecho)}</option>`).join('')}</select></label>
      <label class="campo l2">Valor<input name="valor" readonly tabindex="-1" placeholder="Automático"></label></div>
      <button class="btn">Lançar extra</button>
      <div class="rodape-tab">Período atual: ${rdBRano(d.de)} a ${rdBRano(d.ate)}. O prazo para lançar viagens deste período é o dia ${rdBRano(d.ate)}. A extra só entra na sua RV depois de aprovada.</div></form>
    ${pend.length ? `<div class="aviso">${num(pend.length)} extra(s) pendente(s) de aprovação, no total de ${moeda(pend.reduce((s, x) => s + x.valor, 0))}.</div>` : ''}
    <div class="grade">${painel('Extras que você lançou', d.linhas.length ? tabela('rd-t-meu', [{ k: 'data', t: 'Data', f: rdBRano }, { k: 'trecho', t: 'Trecho' }, { k: 'valor', t: 'Valor', r: 1, f: moeda },
      { k: 'status', t: 'Situação', f: rdSit }, { k: 'id', t: '', f: (v, l) => l.status === 'PENDENTE' ? `<button class="btn sec mini" data-rdcan="${v}">Cancelar</button>` : '' }], d.linhas, { busca: false }) : '<div class="vazio">Nenhuma extra lançada pelo portal.</div>', 'c12')}</div>`;
  const f = $('#rd-f');
  f.trecho.onchange = () => { f.valor.value = f.trecho.value ? moeda(valor[f.trecho.value]) : ''; };
  f.onsubmit = async e => {
    e.preventDefault();
    const b = f.querySelector('button'); b.disabled = true;
    try { const r = await rdPost('lancar', { data: f.data.value, trecho: f.trecho.value }); toast(`Extra lançada: ${moeda(r.valor)}, pendente de aprovação`); rota(); }
    catch (x) { b.disabled = false; toast(x.message); }
  };
  el.onclick = async e => {
    const b = e.target.closest('[data-rdcan]'); if (!b || !confirm('Cancelar esta viagem extra?')) return;
    try { await rdPost('cancelar', { id: b.dataset.rdcan }); toast('Extra cancelada'); } catch (x) { toast(x.message); }
    rota();
  };
} };

/* ---------------------------------------------------------------- lançamento de viagens pelo ADM (16_redespacho_lancamentos.sql) */
PAG['rd-lancar'] = { t: 'Lançar viagem', s: 'Viagens normais e extras; o valor vem do Cadastro TMS', semData: true, async r(el) {
  const L = (RD.lanc ||= { de: '', ate: '', data: '', tipo: 'Normal' });
  const d = await api('/api/rd/viagem?' + new URLSearchParams({ de: L.de, ate: L.ate })), info = Object.fromEntries(d.trechos.map(t => [t.trecho, t]));
  const op = (v, t) => `<option value="${esc(v)}">${esc(t || v)}</option>`, espera = d.linhas.filter(l => l.origem === 'site' && l.status === 'APROVADA' && !l.na_planilha).length;
  el.innerHTML = `<form class="painel" id="rd-f" autocomplete="off" style="margin-bottom:14px"><h3 id="rd-ft">Nova viagem</h3><div class="form-ag">
      <label class="campo l2">Data da viagem<input type="date" name="data" required min="2025-09-08" max="${rdSoma(d.hoje, 60)}" value="${L.data || d.hoje}"></label>
      <label class="campo l2">Motorista<select name="matricula" required><option value="">Escolha o motorista</option>${d.motoristas.map(m => op(m.matricula, m.nome)).join('')}</select></label>
      <label class="campo l2">Trecho<select name="trecho" required><option value="">Escolha o trecho</option>${d.trechos.map(t => op(t.trecho)).join('')}</select></label>
      <label class="campo l2">Tipo<select name="tipo">${op('Normal')}${op('Extra')}</select></label>
      <label class="campo l2">Valor<input name="valor" readonly tabindex="-1" placeholder="Automático"></label></div>
      <button class="btn">Lançar viagem</button> <button type="button" class="btn sec" id="rd-desiste" hidden>Cancelar edição</button>
      <div class="rodape-tab">Normal entra na soma da RV; Extra fica fora da soma e vai direto para o motorista. O PC grava na planilha Redespacho Contagem (aba Acompanhamento RV) em alguns minutos, se ela não estiver aberta.</div></form>
    ${rdBarra(`<label>De <input type="date" id="rd-de" value="${d.de}"></label><label>Até <input type="date" id="rd-ate" value="${d.ate}"></label>`)}
    ${espera ? `<div class="info">${num(espera)} viagem(ns) esperando o PC gravar na planilha.</div>` : ''}
    <div class="grade">${painel('Viagens do período', tabela('rd-t-lan', [{ k: 'data', t: 'Data', f: rdBRano }, { k: 'motorista', t: 'Motorista' }, { k: 'trecho', t: 'Trecho' },
      { k: 'tipo', t: 'Tipo', f: (v, l) => v === 'Extra' ? rdTipo(l) : 'Normal' }, { k: 'valor', t: 'Valor', r: 1, f: moeda },
      { k: 'na_planilha', t: 'Planilha', f: (v, l) => l.origem !== 'site' ? '<small>Lovable</small>' : l.status !== 'APROVADA' ? '—' : v ? '<span class="chip ok">gravada</span>' : '<span class="chip al">aguardando</span>' },
      { k: 'id', t: '', f: (v, l) => l.editavel ? `<button class="btn sec mini" data-rded="${v}">Editar</button> <button class="btn sec mini" data-rdex="${v}">Excluir</button>` : '' }], d.linhas, { limite: 1000 }), 'c12')}</div>`;
  const f = $('#rd-f'); let edita = null;
  f.tipo.value = L.tipo;
  const mostra = () => { f.valor.value = edita && edita.trecho === f.trecho.value ? moeda(edita.valor) : info[f.trecho.value] ? moeda(info[f.trecho.value].valor) : ''; };
  f.trecho.onchange = mostra;
  $('#rd-desiste').onclick = () => rota();
  f.onsubmit = async e => {
    e.preventDefault();
    const b = f.querySelector('button'), c = { id: edita ? edita.id : null, data: f.data.value, matricula: f.matricula.value, trecho: f.trecho.value, tipo: f.tipo.value };
    b.disabled = true;
    try {
      let r = await api('/api/rd/viagem/salvar', { method: 'POST', body: JSON.stringify(c) });
      if (r.repetida) {
        if (!confirm(`Já existe esta mesma viagem (${c.tipo}) de ${f.matricula.selectedOptions[0].textContent} em ${rdBRano(c.data)}. Lançar mais uma?`)) { b.disabled = false; return; }
        r = await api('/api/rd/viagem/salvar', { method: 'POST', body: JSON.stringify({ ...c, repetir: true }) });
      }
      if (!edita) { L.data = c.data; L.tipo = c.tipo; }
      toast(`${edita ? 'Viagem corrigida' : 'Viagem lançada'}: ${moeda(r.valor)}`); rota();
    } catch (x) { b.disabled = false; toast(x.message); }
  };
  el.onclick = async e => {
    const ed = e.target.closest('[data-rded]'), ex = e.target.closest('[data-rdex]'); if (!ed && !ex) return;
    const l = d.linhas.find(i => i.id === +(ed ? ed.dataset.rded : ex.dataset.rdex));
    if (ed) {
      edita = l;
      if (!info[l.trecho]) f.trecho.insertAdjacentHTML('beforeend', op(l.trecho));      // trecho antigo, fora do Cadastro TMS de hoje
      f.data.value = l.data; f.matricula.value = l.matricula; f.trecho.value = l.trecho; f.tipo.value = l.tipo; mostra();
      $('#rd-ft').textContent = 'Corrigir viagem'; f.querySelector('button').textContent = 'Salvar correção'; $('#rd-desiste').hidden = false;
      f.scrollIntoView({ behavior: 'smooth', block: 'center' }); return;
    }
    if (!confirm(`Excluir a viagem de ${l.motorista} em ${rdBRano(l.data)} (${l.trecho})? Ela também sai da planilha.`)) return;
    try { await api('/api/rd/viagem/excluir', { method: 'POST', body: JSON.stringify({ id: l.id }) }); toast('Viagem excluída'); } catch (x) { toast(x.message); }
    rota();
  };
  $('#rd-de').onchange = $('#rd-ate').onchange = () => { L.de = $('#rd-de').value; L.ate = $('#rd-ate').value; if (L.de && L.ate) rota(); };
} };

/* ---------------------------------------------------------------- extras (ADM): por motorista */
PAG['rd-extras'] = { t: 'Extras', s: 'Trechos extras: fora da soma da RV', semData: true, async r(el) {
  const [d, x] = await Promise.all([api('/api/rd/rv?' + new URLSearchParams({ ref: RD.ref })), api('/api/rd/extra')]);
  const espera = x.linhas.filter(l => l.status === 'PENDENTE'), decididas = x.linhas.filter(l => l.status !== 'PENDENTE');
  estado.me.rd_pendentes = espera.length;
  const ml = document.querySelector('.menu a[href="#rd-extras"]'), tx = ml && [...ml.childNodes].reverse().find(n => n.textContent.trim().startsWith('Extras'));
  if (tx) tx.textContent = rdRotuloExtras();
  const extras = d.extras.filter(xfPassa({ motorista: x => x.motorista }));
  const ap = extras.filter(x => x.status === 'APROVADA'), pend = extras.filter(x => x.status === 'PENDENTE');
  const por = d.por_motorista.filter(m => m.qt_extras).sort((a, b) => b.extras - a.extras);
  const aprovar = !espera.length ? '' : painel(`Esperando aprovação <small>${num(espera.length)} extra(s) lançada(s) pelos motoristas, de todos os períodos</small>`, tabela('rd-t-pend', [
    { k: 'data', t: 'Data', f: rdBRano }, { k: 'motorista', t: 'Motorista' }, { k: 'trecho', t: 'Trecho' }, { k: 'valor', t: 'Valor', r: 1, f: moeda }, { k: 'lancado_em', t: 'Lançada em' },
    { k: 'id', t: '', f: v => `<button class="btn mini" data-rdac="aprovar" data-id="${v}">Aprovar</button> <button class="btn sec mini" data-rdac="recusar" data-id="${v}">Recusar</button>` }], espera, { busca: false }), 'c12');
  const historico = !decididas.length ? '' : painel('Decisões <small>extras lançadas pelos motoristas no portal</small>', tabela('rd-t-dec', [
    { k: 'data', t: 'Data', f: rdBRano }, { k: 'motorista', t: 'Motorista' }, { k: 'trecho', t: 'Trecho' }, { k: 'valor', t: 'Valor', r: 1, f: moeda }, { k: 'status', t: 'Situação', f: rdSit },
    { k: 'decidido_por', t: 'Decidida por' }, { k: 'decidido_em', t: 'Em' }, { k: 'id', t: '', f: v => `<button class="btn sec mini" data-rdac="reabrir" data-id="${v}">Desfazer</button>` }], decididas, { limite: 300 }), 'c12');
  el.onclick = async e => {
    const b = e.target.closest('[data-rdac]'); if (!b) return;
    const acao = b.dataset.rdac, l = x.linhas.find(i => i.id === +b.dataset.id); let motivo = null;
    if (acao === 'recusar') { motivo = prompt(`Motivo da recusa (${l.motorista}, ${rdBR(l.data)}):`); if (motivo === null) return; }
    if (acao === 'reabrir' && !confirm(`Voltar para pendente a extra de ${l.motorista} em ${rdBRano(l.data)}?`)) return;
    b.disabled = true;
    try { await rdPost('decidir', { id: l.id, acao, motivo }); toast({ aprovar: 'Extra aprovada', recusar: 'Extra recusada', reabrir: 'Extra voltou para pendente' }[acao]); }
    catch (er) { toast(er.message); b.disabled = false; if (acao === 'recusar') return; }
    rota();
  };
  el.innerHTML = (aprovar ? `<div class="grade" style="margin-bottom:14px">${aprovar}</div>` : '') + rdBarra(rdPeriodoSel()) + `<div class="kpis">
      ${kpi('Total de extras', moeda(ap.reduce((s, x) => s + x.valor, 0)), `${num(ap.length)} trecho(s) aprovado(s)`, { destaque: true })}
      ${kpi('Pendentes de aprovação', num(pend.length), moeda(pend.reduce((s, x) => s + x.valor, 0)))}</div>
    <div class="grade">${painel('Por motorista', barras(por.map(m => ({ n: m.nome, v: m.extras, q: m.qt_extras })), { fmt: moeda, cor: 'var(--ouro)', extra: i => `${num(i.q)} trecho(s)` }), 'c5')}
    ${painel('Todos os trechos extras', tabela('rd-t-ext2', [{ k: 'data', t: 'Data', f: rdBR }, { k: 'trecho', t: 'Trecho' }, { k: 'motorista', t: 'Motorista' },
      { k: 'status', t: 'Situação', f: v => v === 'PENDENTE' ? '<span class="chip al">pendente</span>' : '<span class="chip ok">aprovada</span>' },
      { k: 'valor', t: 'Valor', r: 1, f: moeda }], extras, { limite: 500 }), 'c12')}${historico}</div>`;
  $('#rd-ref').onchange = e => { RD.ref = e.target.value; rota(); };
} };

/* ---------------------------------------------------------------- pernoites (diárias de R$ 90) */
PAG['rd-pernoites'] = { t: 'Pernoites', s: 'Diária de R$ 90,00 por pernoite', semData: true, async r(el) {
  const p0 = rdPeriodos(1)[0];
  if (!RD.de) { RD.de = p0.de; RD.ate = p0.ate; }
  const d = await api('/api/rd/pernoites?' + new URLSearchParams({ de: RD.de, ate: RD.ate, matricula: RD.mot })), adm = d.papel === 'adm';
  const linhas = d.linhas.filter(xfPassa({ motorista: l => l.motorista })), qtd = estado.xf.motorista ? linhas.reduce((s, l) => s + l.qtd, 0) : d.qtd;
  const porMot = !adm ? '' : painel('Por motorista', barras(Object.values(d.linhas.reduce((a, l) => {
      (a[l.motorista] ||= { n: l.motorista, v: 0 }).v += l.qtd; return a; }, {})).sort((a, b) => b.v - a.v),
    { fmt: v => `${num(v)} · ${moeda(v * d.diaria)}` }), 'c5');
  el.innerHTML = rdBarra(`<label>De <input type="date" id="rd-de" value="${RD.de}"></label><label>Até <input type="date" id="rd-ate" value="${RD.ate}"></label>
      ${adm ? `<label>Motorista <select id="rd-mot"><option value="">Todos</option>${d.motoristas.map(m => `<option value="${esc(m.matricula)}" ${m.matricula === RD.mot ? 'selected' : ''}>${esc(m.nome)}</option>`).join('')}</select></label>` : ''}
      <button class="btn sec mini" id="rd-per">Período da RV atual</button>`)
    + `<div class="kpis">${kpi(adm ? 'Pernoites' : 'Seus pernoites', num(qtd), `${rdBRano(d.de)} a ${rdBRano(d.ate)}`, { destaque: true })}
      ${kpi(adm ? 'Total das diárias' : 'Total a receber', moeda(estado.xf.motorista ? qtd * d.diaria : d.total), `${num(qtd)} × ${moeda(d.diaria)}`)}</div>
    <div class="grade">${porMot}${painel('Pernoites', tabela('rd-t-pn', [{ k: 'data', t: 'Data', f: rdBRano }, ...(adm ? [{ k: 'motorista', t: 'Motorista' }] : []),
      { k: 'cidade', t: 'Cidade' }, { k: 'trecho', t: 'Trecho' }, { k: 'qtd', t: 'Pernoites', r: 1, f: num }, { k: 'valor', t: 'Diária', r: 1, f: moeda }],
      linhas, { busca: adm, limite: 1000 }), adm ? 'c7' : 'c12')}</div>`;
  $('#rd-de').onchange = $('#rd-ate').onchange = () => { RD.de = $('#rd-de').value; RD.ate = $('#rd-ate').value; if (RD.de && RD.ate) rota(); };
  if ($('#rd-mot')) $('#rd-mot').onchange = e => { RD.mot = e.target.value; rota(); };
  $('#rd-per').onclick = () => { RD.de = p0.de; RD.ate = p0.ate; rota(); };
} };

/* ---------------------------------------------------------------- férias */
PAG['rd-ferias'] = { t: 'Férias', s: 'Cronograma de férias', semData: true, async r(el) {
  const d = await api('/api/rd/ferias');
  if (d.papel === 'motorista') {
    const ms = d.meses.map(m => `${MESES_LONGOS[+m.slice(5, 7) - 1]} de ${m.slice(0, 4)}`);
    el.innerHTML = `<div class="kpis">${kpi('Suas férias', ms.length ? esc(ms.join(' e ')) : 'Férias ainda não programadas', ms.length ? 'Mês(es) programado(s)' : '', { destaque: true })}</div>`;
    return;
  }
  el.innerHTML = painel('Cronograma <small>em vermelho, fim depois do limite concessivo</small>', tabela('rd-t-fer', [
    { k: 'funcionario', t: 'Funcionário' }, { k: 'matricula', t: 'Matrícula', f: v => v ? esc(v) : '<span class="rd-oculto">sem vínculo com motorista</span>' },
    { k: 'inicio', t: 'Início', f: rdBRano }, { k: 'fim', t: 'Fim', f: (v, l) => l.estoura ? `<b style="color:var(--ruim)">${rdBRano(v)}</b>` : rdBRano(v) },
    { k: 'dias', t: 'Dias / vendidos', r: 1, f: (v, l) => `${v} / ${l.vendidos}` }, { k: 'limite', t: 'Limite concessivo', f: rdBRano }], d.linhas, { busca: false }), 'c12');
} };

/* ---------------------------------------------------------------- faturamento (ADM): coluna AG "Valor do CTE" da aba Acompanhamento */
const rdMil = v => v == null ? '—' : Math.abs(v) >= 1e6 ? `R$ ${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} mi` : `R$ ${(v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
const rdPct = v => v == null || !isFinite(v) ? '—' : `${v > 0 ? '+' : ''}${(v * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const rdMesNome = m => `${MESES_RD[+m.slice(5, 7) - 1]}/${m.slice(2, 4)}`;
/* barras horizontais que crescem para os dois lados do zero (variação) */
function rdVariacao(itens) {
  if (!itens.length) return '<div class="vazio">Sem dados.</div>';
  const mx = Math.max(...itens.map(i => Math.abs(i.v || 0)), 0.0001);
  return `<div class="rd-var">${itens.map(i => `<div class="l" title="${esc(i.n)}: ${rdPct(i.v)}"><span class="n">${esc(i.n)}</span>
    <span class="b"><span class="neg">${i.v < 0 ? `<i style="width:${-i.v / mx * 100}%"></i>` : ''}</span><span class="pos">${i.v > 0 ? `<i style="width:${i.v / mx * 100}%"></i>` : ''}</span></span>
    <span class="x num ${i.v < 0 ? 'ru' : 'ok'}">${rdPct(i.v)}${i.s ? `<small>${esc(i.s)}</small>` : ''}</span></div>`).join('')}</div>`;
}
PAG['rd-faturamento'] = { t: 'Faturamento', s: 'Valor do CTE (coluna AG da aba Acompanhamento): viagens já realizadas', semData: true, async r(el) {
  const d = await api('/api/rd/faturamento'), atual = d.hoje.slice(0, 7);
  const todos = d.meses.map((m, i, a) => ({ ...m, parcial: m.mes === atual, ant: a[i - 1] }));      // "ant" é sempre o mês anterior de verdade, com ou sem filtro
  const campos = { mes: m => rdMesNome(m.mes), ano: m => m.mes.slice(0, 4) }, ms = todos.filter(xfPassa(campos)), graf = todos.filter(xfPassa(campos, 'mes'));
  if (!ms.length && todos.length) { el.innerHTML = '<div class="aviso">Nenhuma viagem na seleção. Limpe os filtros acima.</div>'; return; }
  if (!ms.length) { el.innerHTML = '<div class="aviso">Ainda não há viagens na planilha.</div>'; return; }
  const total = ms.reduce((s, m) => s + m.valor, 0), viagens = ms.reduce((s, m) => s + m.viagens, 0);
  const anosG = Object.values(todos.filter(xfPassa(campos, 'ano')).reduce((a, m) => {
    const y = m.mes.slice(0, 4), o = (a[y] ||= { ano: y, valor: 0, viagens: 0, meses: 0, vc: 0, nc: 0, mc: 0 });
    o.valor += m.valor; o.viagens += m.viagens; o.meses++;
    if (!m.parcial) { o.vc += m.valor; o.nc += m.viagens; o.mc++; }      // média só com meses fechados
    return a; }, {})).map(o => ({ ...o, media: o.mc ? o.vc / o.mc : null, media_viagens: o.mc ? o.nc / o.mc : null }));
  anosG.forEach((o, i) => { const a = anosG[i - 1]; o.var_media = a && a.media && o.media != null ? o.media / a.media - 1 : null;
    o.var_viagens = a && a.media_viagens && o.media_viagens != null ? o.media_viagens / a.media_viagens - 1 : null; });
  const anos = anosG.filter(o => !estado.xf.ano || xfTem('ano', o.ano)), sel = estado.xf.mes || estado.xf.ano;
  const ultimo = ms[ms.length - 1], ano = anos[anos.length - 1];
  const varM = m => m.ant && m.ant.valor ? m.valor / m.ant.valor - 1 : null;
  const azul = () => 'var(--azul)', ouro = () => 'var(--ouro)';
  el.innerHTML = `<div class="kpis">
      ${kpi(sel ? 'Faturado na seleção' : 'Faturado desde o início', moeda(total), `${num(viagens)} viagens${sel ? '' : ` · desde ${rdBRano(d.primeira)}`}`, { destaque: true })}
      ${kpi(`Faturado em ${ano.ano}`, moeda(ano.valor), `${num(ano.viagens)} viagens em ${ano.meses} mês(es)`)}
      ${kpi(`${rdMesNome(ultimo.mes)}${ultimo.parcial ? ' (até hoje)' : ''}`, moeda(ultimo.valor), `${num(ultimo.viagens)} viagens · ${rdPct(varM(ultimo))} sobre ${ultimo.ant ? rdMesNome(ultimo.ant.mes) : '—'}`)}
      ${kpi(`Média mensal ${ano.ano}`, moeda(ano.media), `${num1(ano.media_viagens)} viagens/mês · ${ano.mc} mês(es) fechado(s)`)}</div>
    ${ultimo.parcial ? `<div class="info">${rdMesNome(ultimo.mes)} ainda está em andamento (viagens até ${rdBRano(d.ultima)}). Ele aparece nos gráficos, mas fica fora das médias. Há ${num(d.programadas.viagens)} viagem(ns) programada(s) até ${rdBRano(d.programadas.ate)} (${moeda(d.programadas.valor)}) que só contam depois do dia da viagem.</div>` : ''}
    <div class="grade">
      ${painel('Faturamento mês a mês', colunas(graf.map(m => ({ n: rdMesNome(m.mes) + (m.parcial ? '*' : ''), v: m.valor })), { fmt: v => `${nf0.format(v / 1e3)} mil`, corFn: azul }) + '<div class="rodape-tab">Valores em milhares de reais (R$ mil).</div>', 'c12')}
      ${painel('Viagens por mês', colunas(graf.map(m => ({ n: rdMesNome(m.mes) + (m.parcial ? '*' : ''), v: m.viagens })), { fmt: num, corFn: ouro }), 'c12')}
      ${painel('Faturamento por ano', barras(anosG.map(o => ({ n: o.ano, v: o.valor, o })), { fmt: moeda, cor: 'var(--azul)', extra: i => `${i.o.meses} mês(es) · ${num(i.o.viagens)} viagens` }), 'c6')}
      ${painel('Média de viagens por mês, por ano <small>meses fechados</small>', barras(anosG.map(o => ({ n: o.ano, v: o.media_viagens, o })), { fmt: num1, cor: 'var(--ouro)', extra: i => `${num(i.o.nc)} viagens ÷ ${i.o.mc} mês(es)` }), 'c6')}
      ${painel('Variação sobre o mês anterior', rdVariacao(graf.filter(m => m.ant).map(m => ({ n: rdMesNome(m.mes) + (m.parcial ? '*' : ''), v: varM(m), s: `${rdMil(m.ant.valor)} → ${rdMil(m.valor)}` }))), 'c12')}
      ${painel('Ano a ano', tabela('rd-t-ano', [{ k: 'ano', t: 'Ano' }, { k: 'meses', t: 'Meses', r: 1 }, { k: 'valor', t: 'Faturado', r: 1, f: moeda },
        { k: 'viagens', t: 'Viagens', r: 1, f: num }, { k: 'media', t: 'Média mensal', r: 1, f: moeda }, { k: 'var_media', t: 'Variação da média', r: 1, f: v => rdPct(v) },
        { k: 'media_viagens', t: 'Viagens/mês', r: 1, f: num1 }, { k: 'var_viagens', t: 'Variação viagens/mês', r: 1, f: v => rdPct(v) }], anos, { busca: false })
        + '<div class="rodape-tab">Médias com meses fechados. 2025 começa em 08/09/2025 (início da operação).</div>', 'c12')}
      ${painel('Mês a mês', tabela('rd-t-mes', [{ k: 'mes', t: 'Mês', f: (v, l) => rdMesNome(v) + (l.parcial ? ' (até hoje)' : '') }, { k: 'valor', t: 'Faturado', r: 1, f: moeda },
        { k: 'var', t: 'Variação', r: 1, f: v => `<span class="${v < 0 ? 'rd-neg' : 'rd-pos'}">${rdPct(v)}</span>` }, { k: 'viagens', t: 'Viagens', r: 1, f: num },
        { k: 'medio', t: 'Valor médio por viagem', r: 1, f: moeda }], ms.map(m => ({ ...m, var: varM(m), medio: m.viagens ? m.valor / m.viagens : null })).reverse(), { busca: false }), 'c12')}
    </div><div class="rodape-tab">* mês em andamento. Planilha lida em ${esc(d.atualizado || '—')}.</div>`;
} };

/* ------------------------------------------------------------------ falsa inadimplência (nuvem)
   Notas da "Falsa Inadimplência.xlsb". BR e supervisor vêm do folhão e da base Supervisor x BR (dados.py). */
PAG.falsa = { t: 'Falsa inadimplência', s: 'Notas em aberto, com BR e supervisor', semData: true, async r(el) {
  const d = await api('/api/falsa-inadimplencia?' + qs()), sn = v => v ? 'Sim' : 'Não';
  const todas = d.linhas.map(l => ({ ...l, sup: l.equipes.join(', ') || 'Sem supervisor', status: l.reason || 'Sem motivo informado',
    tr: sn(l.transito), nd: sn(l.not_delivered), btr: sn(l.base_transito), bnd: sn(l.base_nd),
    obs: !l.no_folhao ? 'Nota não encontrada no folhão' : !l.equipes.length ? 'BR fora da base de supervisores' : '' }));
  const campos = { status: l => l.status, supervisor: l => l.sup, br: l => l.br || 'Sem BR', faixa: l => l.faixa || '—',
    situacao: l => l.transito || l.not_delivered ? [...(l.transito ? ['No trânsito'] : []), ...(l.not_delivered ? ['No Not Delivered'] : [])] : ['Fora dos dois'] };
  const filtradas = exceto => todas.filter(xfPassa(campos, exceto)), ls = filtradas(), dosCards = filtradas('situacao');
  const val = g => g.reduce((s, l) => s + (l.valor || 0), 0), qt = (g, k) => g.filter(l => l[k]).length;
  const grupos = k => { const m = new Map(); filtradas(k).forEach(l => { const v = campos[k](l); m.set(v, [...(m.get(v) || []), l]); }); return [...m].map(([n, g]) => ({ n, v: g.length, g })).sort((a, b) => b.v - a.v); };
  const tr = dosCards.filter(l => l.transito), nd = dosCards.filter(l => l.not_delivered), ambos = dosCards.filter(l => l.transito && l.not_delivered).length;
  const nenhum = dosCards.filter(l => !l.transito && !l.not_delivered), semSup = todas.filter(l => l.obs);
  const difTr = todas.filter(l => l.transito !== l.base_transito).length, difNd = todas.filter(l => l.not_delivered !== l.base_nd).length;
  const detalhe = i => `${num(qt(i.g, 'transito'))} trânsito · ${num(qt(i.g, 'not_delivered'))} ND · ${moeda(val(i.g))}`;
  const chip = (v, c) => `<span class="chip ${v === 'Sim' ? c : ''}">${v}</span>`;
  const cont = (k, r) => { const n = todas.filter(l => l.obs === r); return n.length ? `${num(n.length)} ${k}` : ''; };
  /* cada card é um filtro, junto com os gráficos (cruzado.js); o primeiro mostra todas */
  const card = (v, t, g, s) => { const lig = v ? xfTem('situacao', v) : !estado.xf.situacao;
    return kpi(t, num(g.length), s, { destaque: lig }).replace('<div class="kpi', `<div data-f="${v}" ${v ? `data-dim="situacao" data-x="${v}"` : ''} role="button" tabindex="0" aria-pressed="${lig}" title="Mostrar: ${v || 'todas'}" class="${v ? 'xf ' : ''}kpi`); };
  el.innerHTML = `<div class="kpis">
      ${card('', 'Notas em falsa inadimplência', dosCards, `${moeda(val(dosCards))} em aberto`)}
      ${card('No trânsito', 'No trânsito', tr, moeda(val(tr)))}
      ${card('No Not Delivered', 'No Not Delivered', nd, moeda(val(nd)) + (ambos ? ` · ${num(ambos)} também no trânsito` : ''))}
      ${card('Fora dos dois', 'Fora dos dois', nenhum, moeda(val(nenhum)))}</div>
    ${semSup.length ? `<div class="aviso">Sem supervisor: ${[cont('nota(s) não encontrada(s) no folhão', 'Nota não encontrada no folhão'), cont('nota(s) com BR fora da base de supervisores', 'BR fora da base de supervisores')].filter(Boolean).join(' e ')}. Veja a coluna Observação.</div>` : ''}
    ${difTr || difNd ? `<div class="info">Os totais usam as colunas Trânsito e Not Delivered do arquivo. Nas bases atuais do portal a situação é outra para ${num(difTr)} nota(s) no Trânsito e ${num(difNd)} no Not Delivered. Compare nas colunas "Base".</div>` : ''}
    <div class="grade fi">
      ${painel('Status atual <small>coluna Reason</small>', barras(grupos('status'), { extra: detalhe }), 'c6')}
      ${painel('Por supervisor', barras(grupos('supervisor').map(i => ({ ...i, c: i.n === 'Sem supervisor' ? '#8a97a6' : 'var(--s1)' })), { extra: detalhe }), 'c6')}
      ${painel('Por BR (carro)', barras(grupos('br'), { cor: 'var(--s3)', extra: i => `${i.n === 'Sem BR' ? '' : esc(i.g[0].sup) + ' · '}${moeda(val(i.g))}` }), 'c6')}
      ${painel('Tempo desde a entrega', barras(grupos('faixa').sort((a, b) => (a.g[0].dias ?? 0) - (b.g[0].dias ?? 0)), { cor: 'var(--s2)', extra: i => moeda(val(i.g)) }), 'c6')}
      ${painel('Notas', tabela('t-falsa', [
        { k: 'nota', t: 'Nota' }, { k: 'sup', t: 'Supervisor' }, { k: 'br', t: 'BR', f: v => esc(v || '—') }, { k: 'status', t: 'Status atual (Reason)' },
        { k: 'tr', t: 'Trânsito', f: v => chip(v, 'al') }, { k: 'nd', t: 'Not Delivered', f: v => chip(v, 'ru') },
        { k: 'dias', t: 'Dias', r: 1, f: num }, { k: 'data', t: 'Entrega', f: v => dBR(v) }, { k: 'valor', t: 'Valor em aberto', r: 1, f: moeda },
        { k: 'cidade', t: 'Cidade' }, { k: 'cd', t: 'CD' }, { k: 'btr', t: 'Base Trânsito' }, { k: 'bnd', t: 'Base Not Delivered' }, { k: 'obs', t: 'Observação' }], ls), 'c12')}
    </div><div class="rodape-tab">Arquivo salvo em ${esc(d.meta.arquivo || '—')}${d.meta.posicao ? `, com os dias contados até ${dBR(d.meta.posicao)}` : ''}.</div>`;
  const tudo = el.querySelector('.kpi[data-f=""]');
  tudo.onclick = () => { const { situacao, ...resto } = estado.xf; estado.xf = resto; xfRedesenhar(); };
  tudo.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tudo.click(); } };
} };

/* ------------------------------------------------------------------ Trânsito e Falta e Sobra no padrão do Not Delivered (nuvem)
   Substituem as telas do app.js: filtro e arquivo no topo, cards, supervisor e área, tabela com Exportar Excel. */
const semNome = (l, nome) => l.map(x => ({ ...x, k: x.k === '(sem)' ? nome : x.k }));
const supTd = v => esc(v || 'Sem supervisor');
const selFiltro = (id, nome, vazio, lista, sel) => `<label>${nome} <select id="${id}">${opcoes(lista, sel, vazio)}</select></label>`;

PAG.transito = { t: 'Trânsito', s: 'Base Trânsito (reversa) por supervisor', async r(el, arg) {
  const [area, aging] = [...arg.split('|'), ''];
  const d = await api('/api/transito?' + qs({ area, aging }));
  el.innerHTML = `<div class="filtros" style="margin-bottom:12px">${selFiltro('f-area', 'Área', 'Todas', d.areas, area)}${selFiltro('f-aging', 'Aging', 'Todos', d.agings, aging)}
    <span class="chip">Arquivos: ${d.arquivos.map(esc).join(' · ')}</span></div>
    <div class="kpis">${kpi('NFs em trânsito', num(d.qt_nf), '', { destaque: true })}${kpi('Volume', num1(d.volume))}${kpi('Valor total', moeda(d.valor))}
      ${kpi('Fora do SLA', num(d.fora_sla), d.sem_data ? `${num(d.sem_data)} sem data de entrega` : '')}</div>
    ${d.sem_data ? `<div class="info">${num(d.sem_data)} nota(s) estão sem data de entrega na planilha, que por isso as classifica como "Acima de 30 dias". Os dias delas aparecem como "—".</div>` : ''}
    ${d.sem_supervisor ? `<div class="aviso">${num(d.sem_supervisor)} nota(s) sem supervisor: o BR não está na base Supervisor x BR ou a nota não foi encontrada no folhão.</div>` : ''}
    <div class="grade">
      ${painel('Por supervisor', barrasDuplas(d.por_supervisor, { k: 'qt', n: 'NFs', c: 'var(--s1)' }, { k: 'fora', n: 'Fora do SLA', c: 'var(--s4)' }, num), 'c6')}
      ${painel('Por área', barras(semNome(d.por_area, 'Sem área').map(a => ({ n: a.k, v: a.qt }))), 'c6')}
      ${painel('Por aging', barras(d.por_aging.map(a => ({ n: a.k, v: a.qt, c: /fora|aten|baixar/i.test(a.k) ? 'var(--s4)' : 'var(--s1)' }))), 'c6')}
      ${painel('Por cidade <small>top 15</small>', barras(d.por_cidade.map(a => ({ n: a.k, v: a.qt })), { cor: 'var(--s3)' }), 'c6')}
      ${painel('Notas', tabela('t-tr', [
        { k: 'dias', t: 'Dias', r: 1, f: v => v == null ? '—' : `<span class="chip ${v > 20 ? 'ru' : v > 10 ? 'al' : 'ok'}">${num(v)}</span>` },
        { k: 'supervisor', t: 'Supervisor', f: supTd }, { k: 'data_entrega', t: 'Entrega' }, { k: 'nf_original', t: 'NF' }, { k: 'br', t: 'BR', f: v => esc(v || '—') },
        { k: 'recebedor', t: 'Cliente' }, { k: 'cidade', t: 'Cidade' }, { k: 'area', t: 'Área' }, { k: 'origem', t: 'Origem' }, { k: 'destino', t: 'Destino' },
        { k: 'aging', t: 'Aging' }, { k: 'vol', t: 'Volume', r: 1, f: num1 }, { k: 'valor', t: 'Valor da nota', r: 1, f: moeda }, { k: 'devolutiva', t: 'Devolutiva BAT' }], d.linhas), 'c12',
        `<a class="btn sec" href="/api/transito/exportar?${qs({ area, aging })}">Exportar Excel</a>`)}
    </div>`;
  const ir = () => { location.hash = 'transito/' + encodeURIComponent($('#f-area').value + '|' + $('#f-aging').value); };
  $('#f-area').onchange = $('#f-aging').onchange = ir;
} };

/* card ao lado da Diferença: falta, sobra (negativa) e saldo de cada status da planilha */
function cardStatusFs(l) {
  const t = l.reduce((a, s) => ({ falta: a.falta + s.falta, sobra: a.sobra + s.sobra }), { falta: 0, sobra: 0 });
  const val = s => [s.falta, -s.sobra, s.falta - s.sobra].map(v => `<span class="num">${moeda(v || 0)}</span>`).join('');
  return `<div class="kpi fs-status ${estado.xf.status ? 'xf-ativo' : ''}"><div class="fs-l fs-c"><span>Status</span><span>Falta</span><span>Sobra</span><span>Falta − Sobra</span></div>
    ${l.map(s => `<div class="fs-l" data-xfstatus="${esc(s.k)}" title="${esc(s.k)}: ${num(s.qt)} lançamento(s)"><span>${esc(s.k)}</span>${val(s)}</div>`).join('') || '<div class="vazio">Sem lançamentos.</div>'}
    <div class="fs-l fs-t"><span>Total geral</span>${val(t)}</div></div>`;
}

PAG['falta-sobra'] = { t: 'Falta e Sobra', s: 'Discrepâncias por supervisor e carro (BR)', async r(el, arg) {
  const area = arg || '', d = await api('/api/falta-sobra?' + qs({ area }));
  const F = { k: 'falta', n: 'Falta', c: 'var(--s4)' }, S = { k: 'sobra', n: 'Sobra', c: 'var(--s1)' };
  el.innerHTML = `<div class="filtros" style="margin-bottom:12px">${selFiltro('f-area', 'Área', 'Todas', d.areas, area)}<span class="chip">Arquivos: Falta e Sobra.xlsx</span></div>
    <div class="kpis fs-kpis">${kpi('Lançamentos', num(d.qt), '', { destaque: true })}${kpi('Falta', moeda(d.falta), `${num(d.qt_falta)} lançamento(s)`)}${kpi('Sobra', moeda(d.sobra), `${num(d.qt_sobra)} lançamento(s)`)}${kpi('Diferença', moeda(d.diferenca), 'Falta − Sobra')}${cardStatusFs(d.por_status)}</div>
    ${d.sem_supervisor ? `<div class="aviso">${num(d.sem_supervisor)} lançamento(s) sem supervisor: o BR não está na base Supervisor x BR.</div>` : ''}
    <div class="grade">
      ${painel('Por supervisor', barrasDuplas(d.por_supervisor, F, S), 'c6')}
      ${painel('Por área', barrasDuplas(semNome(d.por_area, 'Sem área'), F, S), 'c6')}
      ${painel('Por carro (BR) <small>top 15</small>', barrasDuplas(d.por_carro.slice(0, 15), F, S), 'c6')}
      ${painel('Por cidade <small>top 15</small>', barrasDuplas(semNome(d.por_cidade, 'Sem cidade').slice(0, 15), F, S), 'c6')}
      ${painel('Lançamentos', tabela('t-fs', [
        { k: 'aging', t: 'Aging', r: 1 }, { k: 'supervisor', t: 'Supervisor', f: supTd }, { k: 'data', t: 'Data PC' }, { k: 'carro', t: 'BR' }, { k: 'cidade', t: 'Cidade' }, { k: 'area', t: 'Área' },
        { k: 'tipo', t: 'Tipo', f: v => `<span class="chip ${v === 'FALTA' ? 'ru' : 'ok'}">${esc(v)}</span>` }, { k: 'valor', t: 'Valor', r: 1, f: moeda },
        { k: 'classificacao', t: 'Classificação' }, { k: 'desvio', t: 'Desvio' }, { k: 'status', t: 'Status' }, { k: 'coordenador', t: 'Coordenador/GTV' }], d.linhas), 'c12',
        `<a class="btn sec" href="/api/falta-sobra/exportar?${qs({ area })}">Exportar Excel</a>`)}
    </div>`;
  el.querySelectorAll('[data-xfstatus]').forEach(i => xfMarcar(i, 'status', i.dataset.xfstatus));
  $('#f-area').onchange = e => { location.hash = 'falta-sobra/' + encodeURIComponent(e.target.value); };
} };
/* ------------------------------------------------------------------ roteamento */
async function rota() {
  if (!estado.me) return;
  const [r, arg] = (location.hash.slice(1) || 'home').split('/');
  const nome = rdRota(r);
  document.querySelectorAll('.menu a').forEach(a => a.classList.toggle('ativo', a.dataset.r === nome));
  $('#app')?.classList.remove('aberto');
  const p = PAG[nome];
  estado.pagina = nome; aplicarDatas(nome);
  $('#app')?.classList.toggle('sem-data', !!p.semData);   // página com filtro de período próprio
  $('#titulo').innerHTML = `${esc(p.t)}<small>${esc(p.s)}</small>`;
  const el = $('#conteudo');
  const novo = el.cloneNode(false); el.replaceWith(novo);   // remove listeners da página anterior
  novo.innerHTML = '<div class="carregando">Carregando dados…</div>';
  xfEntrar(nome, arg);
  try { await p.r(novo, arg ? decodeURIComponent(arg) : ''); xfPreparar(novo, nome); }
  catch (e) { if (e.message !== 'sessão') novo.innerHTML = `<div class="aviso">${esc(e.message)}</div>`; }
}

async function iniciarApp() {
  estado.me = await api('/api/me');
  $('#raiz').innerHTML = '<div class="carregando" style="padding-top:20vh">Lendo as bases de dados…</div>';
  estado.filtros = await api('/api/filtros');
  estado.datas = await api('/api/preferencias').catch(() => ({})); estado.equipe = '';
  montarLayout();
  rota();
}

window.addEventListener('hashchange', rota);
api('/api/me').then(() => iniciarApp()).catch(() => { if (!estado.me) telaLogin(); });
