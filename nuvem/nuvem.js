'use strict';
/* Portal Horizonte na nuvem: faz no navegador o papel do server.py.
   Os dados vêm do Supabase; quem pode ver e editar o quê é decidido no banco (RLS e funções). */
const nuvem = (() => {
  const C = window.PORTAL_CFG;                       // config.js: url, chave pública e domínio do login
  const sb = supabase.createClient(C.url, C.chave);
  const VE_TUDO = new Set([1, 4, 5]), EDITA = new Set([1, 2, 3]);
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const MES3 = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const TEMPO_CACHE = 5 * 60 * 1000;

  /* ---------------------------------------------------------------- erros e acesso ao banco */
  const falha = (status, msg) => Object.assign(new Error(msg), { status });
  function erroDe(e) {
    if (e.code === 'PGRST301' || e.code === 'PGRST303' || /jwt/i.test(e.message || '')) return falha(401, 'Sessão expirada. Entre novamente.');
    if (e.code === 'P0001') return falha(400, e.message);
    return falha(500, 'Erro ao processar: ' + (e.message || e));
  }
  async function rpc(nome, args) {
    const { data, error } = await sb.rpc(nome, args || {});
    if (error) throw erroDe(error);
    return data;
  }
  /* lê a tabela inteira, de 1000 em 1000 (limite por consulta do Supabase) */
  async function tudo(tabela, monta) {
    const out = [];
    for (let i = 0; ; i += 1000) {
      const { data, error } = await monta(sb.from(tabela).select('*')).range(i, i + 999);
      if (error) throw erroDe(error);
      out.push(...data);
      if (data.length < 1000) return out;
    }
  }

  /* ---------------------------------------------------------------- utilidades (iguais às do Python) */
  const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;                       // ordem do sorted() do Python
  const normalizar = t => String(t ?? '').normalize('NFKD').replace(/[^\x00-\x7F]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
  const fmtD = d => d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '';
  const div = (a, b) => b ? a / b : null;
  const soma = (ls, f) => ls.reduce((s, l) => s + (f(l) || 0), 0);
  function periodo(q) {
    const p = k => /^\d{4}-\d{2}-\d{2}$/.test(q[k] || '') ? q[k] : null;
    return [p('de'), p('ate')];
  }
  const noPeriodo = (d, de, ate) => d == null ? de == null && ate == null : (de == null || d >= de) && (ate == null || d <= ate);
  function porGrupo(ls, chave) {
    const g = new Map();
    for (const l of ls) { const k = chave(l) || '(sem)'; if (!g.has(k)) g.set(k, []); g.get(k).push(l); }
    return g;
  }
  /* ordena(): decrescente, vazios primeiro, estável (como sorted(..., reverse=True) do Python) */
  const ordena = (d, k) => [...d].sort((a, b) => {
    const an = a[k] == null, bn = b[k] == null;
    if (an !== bn) return an ? -1 : 1;
    return an ? 0 : cmp(b[k], a[k]);
  });
  const contar = (ls, f) => [...porGrupo(ls, f)].map(([k, g]) => ({ k, qt: g.length })).sort((a, b) => b.qt - a.qt);

  /* gráficos que se filtram (cruzado.js manda a seleção em q.x = { campo: [valores] }).
     campos: campo -> linha => valor ou [valores] (undefined = não se aplica); graficos: campo -> resultados que esse campo não filtra;
     calc(passa) monta tudo com as linhas que passam. */
  function cruzar(q, campos, graficos, calc) {
    let sel = {};
    try { sel = JSON.parse(q.x || '{}'); } catch { /* seleção ilegível: sem filtro */ }
    const ativos = Object.keys(sel).filter(d => campos[d] && Array.isArray(sel[d]) && sel[d].length);
    const passa = exceto => l => ativos.every(d => {
      if (d === exceto) return true;
      const v = campos[d](l);
      return v === undefined || (Array.isArray(v) ? v.some(i => sel[d].includes(i)) : sel[d].includes(v));
    });
    const r = calc(passa(null));
    for (const d of ativos) if (graficos[d]) { const c = calc(passa(d)); for (const g of graficos[d]) r[g] = c[g]; }
    return r;
  }
  /* agregados e pernoites vêm do banco a cada consulta: o clique num gráfico reaproveita as linhas que já estão na tela */
  let ultimas = {};
  async function linhasDaTela(nome, q, busca) {
    const { x, ...resto } = q, chave = nome + JSON.stringify(resto);
    if (!(x && ultimas.chave === chave && Date.now() - ultimas.em < TEMPO_CACHE)) ultimas = { chave, linhas: await busca(), em: Date.now() };
    return ultimas.linhas;
  }
  const ou = (v, vazio = '(sem)') => v || vazio;

  /* ---------------------------------------------------------------- sessão */
  let me = null, cfg = null, painel = null, motivos = null;
  const email = m => `${m}@${C.dominio}`;
  const digitos = v => String(v ?? '').replace(/\D/g, '');
  async function entrarCom(mat, senha) {
    let r = await sb.auth.signInWithPassword({ email: email(mat), password: senha });
    const cod = senha.trim().toUpperCase();          // o código do ADM vale com minúsculas e espaços, como no portal local
    if (r.error && cod !== senha && /^[A-Z0-9]{10}$/.test(cod)) r = await sb.auth.signInWithPassword({ email: email(mat), password: cod });
    if (r.error) throw falha(401, r.error.status === 429 ? 'Muitas tentativas. Aguarde alguns minutos e tente de novo.' : 'Matrícula ou senha inválida.');
    return rpc('eu');
  }
  async function sair() { me = null; painel = motivos = null; localStorage.removeItem('ph_login_em'); await sb.auth.signOut().catch(() => {}); }
  async function carregarCfg() { if (!cfg) { const { data, error } = await sb.from('config').select('dados').eq('id', 1).single(); if (error) throw erroDe(error); cfg = data.dados; } return cfg; }
  async function eu() {
    const { data } = await sb.auth.getSession();
    if (!data.session) throw falha(401, 'Sessão expirada. Entre novamente.');
    const horas = (cfg && cfg.sessao_horas) || 12, em = +localStorage.getItem('ph_login_em') || 0;
    if (Date.now() - em > horas * 3600 * 1000) { await sair(); throw falha(401, 'Sessão expirada. Entre novamente.'); }
    if (!me) {
      const u = await rpc('eu');
      if (!u || !u.liberado || u.precisa_trocar) throw falha(401, 'Sessão expirada. Entre novamente.');
      me = u;
    }
    await carregarCfg();
    return me;
  }
  async function login(c) {
    const mat = digitos(c.matricula), senha = String(c.senha || '');
    if (!mat || !senha) throw falha(401, 'Matrícula ou senha inválida.');
    await sair();
    const u = await entrarCom(mat, senha);
    if (!u) { await sair(); throw falha(401, 'Matrícula ou senha inválida.'); }
    if (!u.liberado) { await sair(); throw falha(401, 'Seu usuário ainda não tem acesso liberado. Fale com o administrador.'); }
    if (u.precisa_trocar) {
      if (u.codigo_vencido) { await sair(); throw falha(401, 'Este código venceu ou já foi usado. Peça um novo ao administrador.'); }
      return { criar_senha: true };
    }
    localStorage.setItem('ph_login_em', Date.now());
    await rpc('registrar_login').catch(() => {});
    return { ok: true };
  }
  function problemaDaSenha(nova, mat) {
    if (nova.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
    if (nova.length > 72) return 'A senha é longa demais (máximo 72 caracteres).';
    if (!/[A-Za-z]/.test(nova) || !/\d/.test(nova)) return 'A senha precisa ter letras e números.';
    if (mat && nova.includes(mat)) return 'A senha não pode conter a sua matrícula.';
    return null;
  }
  async function criarSenha(c) {
    const mat = digitos(c.matricula), atual = String(c.atual || ''), nova = String(c.nova || '');
    const p = problemaDaSenha(nova, mat);
    if (p) throw falha(400, p);
    if (nova === atual || nova === atual.trim().toUpperCase()) throw falha(400, 'A senha nova não pode ser igual à atual.');
    me = null;
    const u = await entrarCom(mat, atual).catch(e => { throw falha(400, e.message); });
    if (!u || !u.liberado) { await sair(); throw falha(400, 'Seu usuário ainda não tem acesso liberado. Fale com o administrador.'); }
    if (u.precisa_trocar && u.codigo_vencido) { await sair(); throw falha(400, 'Este código venceu. Peça um novo ao administrador.'); }
    const { error } = await sb.auth.updateUser({ password: nova });
    if (error) {
      const m = error.code === 'same_password' ? 'A senha nova não pode ser igual à atual.'
        : error.code === 'weak_password' ? 'A senha precisa ter pelo menos 8 caracteres, com letras e números.' : 'Não foi possível gravar a senha: ' + error.message;
      throw falha(400, m);
    }
    await rpc('senha_trocada');
    localStorage.setItem('ph_login_em', Date.now());
    return { ok: true };
  }

  /* ---------------------------------------------------------------- dados das planilhas (enviados pelo PC) */
  const CAMPOS_OTIF = ['qt_geral', 'qt_entregue', 'qt_devolvida', 'qt_reprogramada', 'qt_sinistrada', 'vl_total', 'vl_no_prazo',
    'vl_not_delivered', 'vl_fora_prazo', 'vl_devolvido', 'vl_comercial', 'vl_logistica', 'vl_sinistrado'];
  async function dadosPainel() {
    if (painel && Date.now() - painel.em < TEMPO_CACHE) return painel;
    const d = await rpc('dados_painel');
    d.otif = d.otif.map(r => {
      const o = { data: r[0], br: r[1], area: r[2], equipes: r[3] || [] };
      CAMPOS_OTIF.forEach((k, i) => { o[k] = r[4 + i] || 0; });
      return o;
    });
    d.pendentes = d.pendentes.map(r => ({ invoice: r[0], data: r[1], equipes: r[2] || [], br: r[3], retail: r[4], cidade: r[5], vol: r[6],
      base: r[7], reason: r[8], area: r[9] }));
    d.meta = d.meta || {};
    for (const l of d.transito) if (/^-?\d+(\.\d+)?$/.test(l.dias ?? '')) l.dias = +l.dias;   // dias vem como texto (às vezes não é número)
    d.em = Date.now();
    painel = d;
    return d;
  }
  async function dadosMotivos(forcar) {
    if (!forcar && motivos && Date.now() - motivos.em < TEMPO_CACHE) return motivos;
    motivos = { ...(await rpc('dados_motivos')), em: Date.now() };
    return motivos;
  }
  const equipesLista = () => cfg.equipes_lista || Object.keys(cfg.equipes);
  function escopo(q) {
    const pedida = q.equipe || null;
    if (VE_TUDO.has(me.perfil)) return equipesLista().includes(pedida) ? pedida : null;
    return me.equipe || '__nenhuma__';
  }
  const filtraEquipe = (ls, eq) => eq == null ? ls : ls.filter(l => (l.equipes || []).includes(eq));

  function medidas(ls) {
    const s = Object.fromEntries(CAMPOS_OTIF.map(k => [k, 0]));
    for (const l of ls) for (const k of CAMPOS_OTIF) s[k] += l[k];
    const otif = div(s.vl_no_prazo, s.vl_no_prazo + s.vl_not_delivered + s.vl_fora_prazo);
    return { otif, margem: otif == null ? null : 1 - otif,
      vl_total: s.vl_total, vl_no_prazo: s.vl_no_prazo, vl_not_delivered: s.vl_not_delivered, vl_fora_prazo: s.vl_fora_prazo,
      vl_reprogramado: s.vl_not_delivered + s.vl_fora_prazo, vl_devolvido: s.vl_devolvido, vl_comercial: s.vl_comercial,
      vl_logistica: s.vl_logistica, vl_sinistrado: s.vl_sinistrado,
      qt_geral: s.qt_geral, qt_entregue: s.qt_entregue, qt_devolvida: s.qt_devolvida, qt_reprogramada: s.qt_reprogramada,
      qt_sinistrada: s.qt_sinistrada, pct_entregue: div(s.qt_entregue, s.qt_geral), pct_devolvido: div(s.qt_devolvida, s.qt_geral),
      pct_reprogramado: div(s.qt_reprogramada, s.qt_geral) };
  }
  const rotMes = d => `${MES3[+d.slice(5, 7) - 1]}/${d.slice(2, 4)}`;
  function otifMensal(ls) {
    const g = new Map();
    for (const l of ls) if (l.data) { const k = l.data.slice(0, 7); if (!g.has(k)) g.set(k, []); g.get(k).push(l); }
    return [...g].sort((a, b) => cmp(a[0], b[0])).map(([k, v]) => ({ mes: rotMes(k), otif: medidas(v).otif,
      qt: soma(v, l => l.qt_geral) }));
  }

  async function otifFiltrado(q) {
    const P = await dadosPainel(), [de, ate] = periodo(q), eq = escopo(q);
    const filtra = ls => filtraEquipe(ls, eq).filter(l => noPeriodo(l.data, de, ate));
    return { P, eq, linhas: filtra(P.otif), pendentes: filtra(P.pendentes) };
  }
  async function apiOtif(q) {
    const { eq, linhas, pendentes } = await otifFiltrado(q), imp = (await dadosMotivos()).por_invoice;
    const motivo = l => l.invoice === undefined ? undefined : normalizar((imp[l.invoice] || {}).motivo) || '(sem motivo)';   // só as NFs not delivered têm motivo
    return cruzar(q, { supervisor: l => l.equipes, br: l => ou(l.br), area: l => ou(l.area), mes: l => l.data ? rotMes(l.data) : null, motivo },
      { supervisor: ['por_supervisor'], br: ['por_br'], area: ['por_area'], mes: ['mensal'], motivo: ['motivos'] },
      passa => calcOtif(eq, linhas.filter(passa), pendentes.filter(passa), imp));
  }
  function calcOtif(eq, linhas, pend, imp) {
    const porSup = (eq ? [eq] : equipesLista()).map(e => {
      const m = medidas(linhas.filter(l => l.equipes.includes(e)));
      return { equipe: e, otif: m.otif, pct_reprogramado: m.pct_reprogramado, qt_reprogramada: m.qt_reprogramada, qt_geral: m.qt_geral, vl_total: m.vl_total };
    });
    const porBr = [...porGrupo(linhas, l => l.br)].map(([br, g]) => {
      const m = medidas(g);
      return { br, equipe: g[0].equipes.join(', ') || '—', otif: m.otif, qt_devolvida: m.qt_devolvida, qt_reprogramada: m.qt_reprogramada,
        pct_reprogramado: m.pct_reprogramado, qt_geral: m.qt_geral };
    });
    const porArea = [...porGrupo(linhas, l => l.area)].map(([area, g]) => ({ area, otif: medidas(g).otif, qt: soma(g, l => l.qt_geral) }));
    const pendentes = pend.map(l => ({ data: fmtD(l.data), invoice: l.invoice, equipe: l.equipes.join(', ') || '—', br: l.br, retail: l.retail,
      cidade: l.cidade, vol: l.vol, base: l.base, reason: l.reason, motivo: (imp[l.invoice] || {}).motivo ?? '' }));
    const mot = new Map();
    for (const p of pendentes) { const k = normalizar(p.motivo) || '(sem motivo)'; mot.set(k, (mot.get(k) || 0) + 1); }
    return { medidas: medidas(linhas), mensal: otifMensal(linhas), por_supervisor: porSup, por_br: ordena(porBr, 'qt_reprogramada'),
      por_area: ordena(porArea, 'otif'), not_delivered: pendentes.slice(0, 500), total_not_delivered: pendentes.length,
      motivos: [...mot].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([motivo, qt]) => ({ motivo, qt })) };
  }
  async function apiHome(q) {
    const o = await apiOtif(q), P = await dadosPainel(), [de, ate] = periodo(q), eq = escopo(q);
    const nf = filtraEquipe(P.nf, eq), tr = filtraEquipe(P.transito, eq), sv = filtraEquipe(P.sav, eq);
    const meses = q.x ? JSON.parse(q.x).mes : null;
    const fs = filtraEquipe(P.falta_sobra, eq).filter(l => (noPeriodo(l.data, de, ate) || l.data == null) && (!meses || (l.data && meses.includes(rotMes(l.data)))));
    return { otif: o.medidas, mensal: o.mensal, por_supervisor: o.por_supervisor,
      nf_sem_status: nf.filter(l => l.invoice).length,
      falta: soma(fs.filter(l => l.tipo === 'FALTA'), l => l.valor), sobra: soma(fs.filter(l => l.tipo === 'SOBRA'), l => l.valor),
      transito_nf: tr.filter(l => l.nf_original).length,
      transito_fora_sla: tr.filter(l => { const a = normalizar(l.aging); return a.includes('FORA DO SLA') || a.includes('ATENCAO') || a.includes('BAIXAR'); }).length,
      sav_total: sv.length, sav_pendente: sv.filter(l => normalizar(l.status) === 'PENDENTE').length };
  }
  async function apiNotDelivered(q) {
    const P = await dadosPainel(), eq = escopo(q), imp = (await dadosMotivos()).por_invoice;
    let ls = filtraEquipe(P.nf, eq);
    if (q.area) ls = ls.filter(l => l.area === q.area);
    const a3 = l => (l.dias || 0) >= 3, base = ls;
    return cruzar(q, { supervisor: l => ou(l.supervisor), area: l => ou(l.area) }, { supervisor: ['por_supervisor'], area: ['por_area'] }, passa => { const ls = base.filter(passa); return { qt_nf: ls.filter(l => l.invoice).length, volume: soma(ls, l => l.vol), acima_3_dias: ls.filter(a3).length,
      por_supervisor: [...porGrupo(ls, l => l.supervisor)].sort((a, b) => cmp(a[0], b[0])).map(([k, g]) => ({ k, qt: g.length, acima_3: g.filter(a3).length })),
      por_area: contar(ls, l => l.area), areas: P.meta.nf_areas || [],
      linhas: [...ls].sort((a, b) => (b.dias || 0) - (a.dias || 0)).map(l => ({ invoice: l.invoice, supervisor: l.supervisor, br: l.br, cidade: l.cidade,
        planta: l.planta, retail: l.retail, zv: l.zv, vol: l.vol, valor: l.valor, dias: l.dias, area: l.area, data: fmtD(l.data), motivo: (imp[l.invoice] || {}).motivo ?? '' })),
      arquivos: P.meta.nf_arquivos || [] }; });
  }
  const areasDe = ls => [...new Set(ls.map(l => l.area).filter(Boolean))].sort(cmp);
  /* uma linha por equipe e, se houver, uma "Sem supervisor" para o total fechar */
  function porSupervisor(ls, eq, calc) {
    const sem = ls.filter(l => !(l.equipes || []).length);
    return [...(eq ? [eq] : equipesLista()).map(e => ({ k: e, ...calc(ls.filter(l => (l.equipes || []).includes(e))) })),
      ...(sem.length ? [{ k: 'Sem supervisor', ...calc(sem) }] : [])];
  }
  async function apiTransito(q) {
    const P = await dadosPainel(), eq = escopo(q);
    let ls = filtraEquipe(P.transito, eq);
    const areas = areasDe(ls);
    if (q.area) ls = ls.filter(l => l.area === q.area);
    if (q.aging) ls = ls.filter(l => l.aging === q.aging);
    const fora = l => /FORA DO SLA|ATENCAO|BAIXAR/.test(normalizar(l.aging));      // mesma regra da Visão geral
    const base = ls;
    return cruzar(q, { supervisor: l => (l.equipes || []).length ? l.equipes : 'Sem supervisor', area: l => ou(l.area, 'Sem área'), aging: l => ou(l.aging), cidade: l => ou(l.cidade) },
      { supervisor: ['por_supervisor'], area: ['por_area'], aging: ['por_aging'], cidade: ['por_cidade'] }, passa => { const ls = base.filter(passa); return { qt_nf: ls.filter(l => l.nf_original).length, valor: soma(ls, l => l.valor), volume: soma(ls, l => l.vol),
      fora_sla: ls.filter(fora).length, sem_data: ls.filter(l => !l.data_entrega).length, sem_supervisor: ls.filter(l => !(l.equipes || []).length).length,
      por_supervisor: porSupervisor(ls, eq, g => ({ qt: g.length, fora: g.filter(fora).length })).filter(x => x.qt),
      por_area: contar(ls, l => l.area), por_aging: contar(ls, l => l.aging), por_cidade: contar(ls, l => l.cidade).slice(0, 15),
      areas, agings: P.meta.transito_agings || [], arquivos: P.meta.transito_arquivos || [],
      linhas: [...ls].sort((a, b) => (b.dias ?? -1) - (a.dias ?? -1)) }; });
  }
  async function apiFaltaSobra(q) {
    const P = await dadosPainel(), eq = escopo(q), [de, ate] = periodo(q);
    let ls = filtraEquipe(P.falta_sobra, eq).filter(l => l.data == null || noPeriodo(l.data, de, ate));
    const areas = areasDe(ls);
    if (q.area) ls = ls.filter(l => l.area === q.area);
    const fs = g => ({ falta: soma(g.filter(l => l.tipo === 'FALTA'), l => l.valor), sobra: soma(g.filter(l => l.tipo === 'SOBRA'), l => l.valor) });
    const base = ls, nomes = {};                       // status escrito com maiúscula ou espaço diferente conta como o mesmo
    const status = l => { const s = String(l.status || '').trim().replace(/\s+/g, ' '); return s ? (nomes[normalizar(s)] ||= s) : 'Sem status'; };
    base.forEach(status);
    return cruzar(q, { status, supervisor: l => (l.equipes || []).length ? l.equipes : 'Sem supervisor', area: l => ou(l.area, 'Sem área'), carro: l => ou(l.carro), cidade: l => ou(l.cidade, 'Sem cidade') },
      { status: ['por_status'], supervisor: ['por_supervisor'], area: ['por_area'], carro: ['por_carro'], cidade: ['por_cidade'] }, passa => { const ls = base.filter(passa), t = fs(ls); return { ...t, diferenca: t.falta - t.sobra,
      qt: ls.length, qt_falta: ls.filter(l => l.tipo === 'FALTA').length, qt_sobra: ls.filter(l => l.tipo === 'SOBRA').length, areas,
      sem_supervisor: ls.filter(l => !(l.equipes || []).length).length, por_supervisor: porSupervisor(ls, eq, fs),
      por_area: ordena([...porGrupo(ls, l => l.area)].map(([k, g]) => ({ k, ...fs(g) })), 'falta'),
      por_status: [...porGrupo(ls, status)].map(([k, g]) => ({ k, qt: g.length, ...fs(g) })).sort((a, b) => (a.k === 'Sem status') - (b.k === 'Sem status') || cmp(a.k, b.k)),
      por_carro: ordena([...porGrupo(ls, l => l.carro)].map(([k, g]) => ({ k, ...fs(g) })), 'falta'),
      por_cidade: ordena([...porGrupo(ls, l => l.cidade)].map(([k, g]) => ({ k, ...fs(g) })), 'falta'),
      linhas: ls.map(l => ({ ...l, supervisor: (l.equipes || []).join(', '), data: fmtD(l.data) })) }; });
  }
  async function apiFalsa(q) {
    const d = await rpc('dados_falsa');
    return { meta: d.meta || {}, linhas: filtraEquipe(d.linhas, escopo(q)) };
  }
  async function apiSav(q) {
    const P = await dadosPainel(), base = filtraEquipe(P.sav, escopo(q));
    return cruzar(q, { classificacao: l => ou(l.classificacao), supervisor: l => ou(l.bairro), tipo: l => ou(l.tipo) },
      { classificacao: ['por_classificacao'], supervisor: ['por_supervisor'], tipo: ['por_tipo'] }, passa => {
    const ls = base.filter(passa), st = s => ls.filter(l => normalizar(l.status) === s).length;
    return { total: ls.length, respondido: st('RESPONDIDO'), pendente: st('PENDENTE'),
      por_classificacao: contar(ls, l => l.classificacao), por_supervisor: contar(ls, l => l.bairro), por_tipo: contar(ls, l => l.tipo), linhas: ls }; });
  }
  async function apiImpactos(q) {
    const { pendentes } = await otifFiltrado(q), m = await dadosMotivos(), imp = m.por_invoice;
    const out = new Map();
    for (const l of pendentes) {
      const i = imp[l.invoice] || {}, tem = !!imp[l.invoice];
      out.set(l.invoice, { invoice: l.invoice, data: fmtD(l.data), equipe: l.equipes.join(', ') || '—', br: l.br, retail: l.retail, cidade: l.cidade,
        vol: l.vol, motivo: i.motivo ?? '', comentario: i.comentario ?? '', data_reagendamento: i.data_reagendamento ?? '',
        origem: i.origem ?? (tem ? 'planilha' : ''), usuario: i.usuario ?? '',
        pode_editar: me.perfil === 1 || (EDITA.has(me.perfil) && l.equipes.includes(me.equipe)) });
    }
    const itens = [...out.values()].filter(v => q.sem_motivo !== '1' || !v.motivo);
    return { linhas: itens, motivos: m.motivos || [], pode_editar: EDITA.has(me.perfil) };
  }

  /* ---------------------------------------------------------------- agregados */
  const ag = () => cfg.agregados;
  const equipeDaLocalidade = loc => Object.entries(ag().localidades_por_equipe).find(([, ls]) => ls.includes(loc))?.[0] ?? ag().equipe_demais_localidades;
  const quinzena = dia => `${dia.slice(0, 7)}-${+dia.slice(8, 10) <= 15 ? 1 : 2}`;
  async function viagens(q) {
    const [de, ate] = periodo(q), eq = escopo(q);
    const ls = await tudo('viagens_agregado', x => {
      x = x.eq('excluida', false).order('dia').order('id');
      if (de) x = x.gte('dia', de);
      if (ate) x = x.lte('dia', ate);
      if (q.localidade) x = x.eq('localidade', q.localidade);
      if (q.custo) x = x.eq('custo', q.custo);
      return x;
    });
    ls.forEach(l => { l.equipe = equipeDaLocalidade(l.localidade); });
    return ls.filter(l => eq == null || l.equipe === eq);
  }
  const opcoesAg = () => ({ localidades: ag().localidades.filter(l => VE_TUDO.has(me.perfil) || equipeDaLocalidade(l) === me.equipe),
    bases: ag().localidades, custos: ag().centros_de_custo, veiculos: ['FIORINO', 'VAN'] });
  const rotQzn = dia => { const [a, m, n] = quinzena(dia).split('-'); return `${n}ª qzn ${MESES[+m - 1].slice(0, 3)}/${a.slice(2)}`; };
  const rotDia = d => `${d.slice(8)}/${d.slice(5, 7)}`;
  const rotAg = l => `${l.placa} · ${l.proprietario}`;
  const indicadorAgX = (q, ls) => cruzar(q, { quinzena: l => rotQzn(l.dia), custo: l => ou(l.custo), dia: l => rotDia(l.dia), agregado: rotAg, localidade: l => ou(l.localidade), veiculo: l => ou(l.veiculo) },
    { quinzena: ['por_quinzena'], custo: ['por_custo'], dia: ['por_dia'], agregado: ['por_agregado'], localidade: ['por_localidade'], veiculo: ['por_veiculo'] }, passa => indicadorAg(ls.filter(passa)));
  function indicadorAg(ls) {
    const s = g => { const f = soma(g, l => l.frete), r = soma(g, l => l.rem);
      return { qt: g.length, frete: f, rem: r, margem: r - f, km: soma(g, l => l.km_rodado), km_extra: soma(g, l => l.km_extra) }; };
    const grupo = (chave, porK) => [...porGrupo(ls, chave)].map(([k, g]) => ({ k, ...s(g) }))
      .sort(porK ? (a, b) => cmp(a.k, b.k) : (a, b) => b.frete - a.frete);
    const t = s(ls), comKm = ls.filter(l => l.km_rodado), km = soma(comKm, l => l.km_rodado), hz = s(ls.filter(l => l.custo === 'Horizonte'));
    const qz = grupo(l => quinzena(l.dia), true).map(x => { const [a, m, n] = x.k.split('-'); return { ...x, k: `${n}ª qzn ${MESES[+m - 1].slice(0, 3)}/${a.slice(2)}` }; });   // mesmo texto de rotQzn
    const dias = grupo(l => l.dia, true).map(x => ({ ...x, k: `${x.k.slice(8)}/${x.k.slice(5, 7)}` }));
    return { ...t, margem_pct: div(t.margem, t.rem), pct_km_extra: div(t.km_extra, km), custo_viagem: div(t.frete, t.qt),
      custo_km: div(soma(comKm, l => l.frete), km), ativos: new Set(ls.map(l => l.placa)).size, sem_km: ls.length - comKm.length,
      horizonte_qt: hz.qt, horizonte_frete: hz.frete, por_quinzena: qz, por_dia: dias,
      por_agregado: grupo(l => `${l.placa} · ${l.proprietario}`), por_localidade: grupo(l => l.localidade),
      por_custo: grupo(l => l.custo), por_veiculo: grupo(l => l.veiculo) };
  }
  async function cadastroAg() {
    const ls = await tudo('agregados', x => x.order('placa'));
    return ls.sort((a, b) => cmp(a.proprietario ?? '', b.proprietario ?? '') || cmp(a.placa, b.placa));
  }
  async function apiAgViagens(q) {
    const ls = await viagens(q), sit = {};
    for (const l of ls) {
      const k = quinzena(l.dia);
      if (!sit[k]) sit[k] = await rpc('situacao_quinzena', { d: l.dia });
      l.pode_editar = sit[k].aberta && (me.perfil === 1 || (EDITA.has(me.perfil) && l.equipe === me.equipe));
    }
    const qzns = {};
    for (const d of periodo(q)) if (d) qzns[quinzena(d)] = await rpc('situacao_quinzena', { d });
    return { linhas: ls, quinzenas: Object.values({ ...qzns, ...sit }), cadastro: await cadastroAg(), pode_editar: EDITA.has(me.perfil), ...opcoesAg() };
  }
  async function postAg(acao, c) {
    if (!EDITA.has(me.perfil)) throw falha(403, 'Seu perfil não permite editar.');
    if (acao === 'previa') return rpc('ag_previa', { c });
    if (acao === 'viagem') return rpc('ag_salvar_viagem', { c });
    if (acao === 'cadastro') return rpc('ag_salvar_agregado', { c });
    if (acao === 'excluir') await rpc('ag_excluir_viagem', { p_id: +c.id || 0 });
    else if (acao === 'quinzena') {
      if (me.perfil !== 1) throw falha(403, 'Só o administrador pode reabrir a quinzena.');
      await rpc('ag_quinzena', { p_qzn: String(c.qzn || ''), p_abrir: !!c.abrir });
    } else throw falha(404, 'não encontrado');
    return { ok: true };
  }

  /* ---------------------------------------------------------------- pernoites */
  async function hospedagens(q, status) {
    const [de, ate] = periodo(q), eq = escopo(q);
    return (await rpc('pn_lista')).filter(l => (!de || l.entrada >= de) && (!ate || l.entrada <= ate) && (!q.base || l.base === q.base)
      && (!status || l.status === status) && (eq == null || l.equipe === eq));
  }
  async function opcoesPn(veTudo) {
    let func = (await tudo('pernoite_funcionarios', x => x.order('nome'))).map(({ nome, matricula, br, base, equipe }) => ({ nome, matricula, br, base, equipe }))
      .sort((a, b) => cmp(a.nome, b.nome));
    const hot = (await tudo('pernoite_hoteis', x => x.order('hotel').order('cidade'))).sort((a, b) => cmp(a.hotel, b.hotel) || cmp(a.cidade, b.cidade));
    const bases = [...new Set(func.map(f => f.base).filter(Boolean))].sort(cmp);
    if (!veTudo) func = func.filter(f => f.equipe === me.equipe);
    return { funcionarios: func, hoteis: hot, cidades: [...new Set(hot.map(h => h.cidade))].sort(cmp), bases };
  }
  const ni = v => v || '(não informado)', rotMesPn = d => `${MESES[+d.slice(5, 7) - 1].slice(0, 3)}/${d.slice(2, 4)}`;
  const indicadorPnX = (q, ls) => cruzar(q, { mes: l => rotMesPn(l.entrada), supervisor: l => ni(l.equipe), dia: l => rotDia(l.entrada), cidade: l => ni(l.cidade), hotel: l => ni(l.hotel),
    funcionario: l => ni(l.funcionario), base: l => ni(l.base) },
    { mes: ['por_mes'], supervisor: ['por_equipe'], dia: ['por_dia'], cidade: ['por_cidade'], hotel: ['por_hotel'], funcionario: ['por_funcionario'], base: ['por_base'] }, passa => indicadorPn(ls.filter(passa)));
  function indicadorPn(todas) {
    const ls = todas.filter(l => l.status === 'APROVADA');
    const s = g => { const h = soma(g, l => l.hospedagem), d = soma(g, l => l.diarias), n = soma(g, l => l.pernoites);
      const nc = soma(g.filter(l => l.hospedagem != null), l => l.pernoites);
      return { qt: g.length, pernoites: n, hospedagem: h, diarias: d, total: h + d, por_noite: nc ? h / nc : null }; };
    const grupo = (chave, porK) => {
      const g = new Map();
      for (const l of ls) { const k = chave(l) || '(não informado)'; if (!g.has(k)) g.set(k, []); g.get(k).push(l); }
      return [...g].map(([k, v]) => ({ k, ...s(v) })).sort(porK ? (a, b) => cmp(a.k, b.k) : (a, b) => b.total - a.total);
    };
    return { ...s(ls), funcionarios: new Set(ls.map(l => l.funcionario)).size, cidades_qt: new Set(ls.map(l => l.cidade)).size,
      sem_valor: ls.filter(l => l.hospedagem == null).length, pendentes: todas.filter(l => l.status === 'SOLICITADA').length,
      por_mes: grupo(l => l.entrada.slice(0, 7), true).map(x => ({ ...x, k: `${MESES[+x.k.slice(5) - 1].slice(0, 3)}/${x.k.slice(2, 4)}` })),
      por_dia: grupo(l => l.entrada, true).map(x => ({ ...x, k: `${x.k.slice(8)}/${x.k.slice(5, 7)}` })),
      por_equipe: grupo(l => l.equipe), por_base: grupo(l => l.base), por_cidade: grupo(l => l.cidade),
      por_hotel: grupo(l => l.hotel), por_funcionario: grupo(l => l.funcionario) };
  }
  async function apiPnLista(q) {
    const [ls, o, tela] = await Promise.all([hospedagens(q, q.status || ''), opcoesPn(VE_TUDO.has(me.perfil)), rpc('pn_tela')]);
    return { linhas: ls, tela, pode_solicitar: EDITA.has(me.perfil), aprova: !!me.aprova, valor_diaria: cfg.pernoites.valor_diaria,
      equipes: [...new Set([...equipesLista(), ...o.funcionarios.map(f => f.equipe).filter(Boolean)])].sort(cmp), ...o };
  }
  async function postPn(acao, c) {
    if (!EDITA.has(me.perfil) && !me.aprova) throw falha(403, 'Seu perfil não permite editar.');
    if (acao === 'salvar') return rpc('pn_salvar', { c });
    if (acao === 'encerrar') return rpc('pn_encerrar');
    if (acao === 'voucher') return rpc('pn_voucher_enviar', { p_supervisor: String(c.supervisor || ''), p_arquivos: c.arquivos || [], p_obs: String(c.obs || '') });
    if (acao === 'excecao') { await rpc('pn_pedir_excecao', { p_motivo: String(c.motivo || '') }); return { ok: true }; }
    if (acao === 'decidir') await rpc('pn_decidir', { p_id: +c.id || 0, p_aprovar: !!c.aprovar, p_motivo: String(c.motivo || '') });
    else if (acao === 'excluir') await rpc('pn_excluir', { p_id: +c.id || 0 });
    else if (acao === 'reenviar' && me.perfil === 1) await rpc('pn_reenviar', { p_id: +c.id || 0 });
    else throw falha(404, 'não encontrado');
    return { ok: true };
  }

  /* ---------------------------------------------------------------- roteador: mesmos endereços do server.py */
  async function api(caminho, opts = {}) {
    const u = new URL(caminho, location.origin), q = Object.fromEntries(u.searchParams), rota = u.pathname;
    const corpo = opts.body ? JSON.parse(opts.body) : {};
    if (opts.method === 'POST') {
      if (rota === '/api/login') return login(corpo);
      if (rota === '/api/login/senha') return criarSenha(corpo);
      if (rota === '/api/logout') { await sair(); return { ok: true }; }
      await eu();
      if (rota === '/api/impactos') {
        if (!EDITA.has(me.perfil)) throw falha(403, 'Seu perfil não permite editar.');
        await rpc('salvar_impacto', { p_invoice: String(corpo.invoice || ''), p_motivo: String(corpo.motivo || ''),
          p_comentario: String(corpo.comentario || ''), p_data: String(corpo.data_reagendamento || '') });
        await dadosMotivos(true);
        return { ok: true };
      }
      if (rota === '/api/preferencias') { await rpc('salvar_datas', { p_pagina: String(corpo.pagina || ''), p_datas: corpo.datas || {} }); return { ok: true }; }
      if (rota.startsWith('/api/agregados/')) return postAg(rota.split('/').pop(), corpo);
      if (rota.startsWith('/api/pernoites/')) return postPn(rota.split('/').pop(), corpo);
      if (rota === '/api/rd/extra/lancar') return rpc('rd_extra_lancar', { p_data: corpo.data || null, p_trecho: String(corpo.trecho || '') });   // quem pode é decidido no banco
      if (rota === '/api/rd/viagem/salvar') return rpc('rd_viagem_salvar', { c: corpo });
      if (rota === '/api/rd/viagem/excluir') return rpc('rd_viagem_excluir', { p_id: +corpo.id || 0 });
      if (rota === '/api/rd/extra/cancelar') return rpc('rd_extra_cancelar', { p_id: +corpo.id || 0 });
      if (rota === '/api/rd/extra/decidir') return rpc('rd_extra_decidir', { p_id: +corpo.id || 0, p_acao: String(corpo.acao || ''), p_motivo: corpo.motivo || null });
      if (me.perfil !== 1) throw falha(403, 'Acesso restrito ao administrador.');
      if (rota === '/api/admin/usuario') {
        await rpc('admin_usuario', { p_matricula: String(corpo.matricula), p_perfil: parseInt(corpo.perfil, 10) || 0,
          p_equipe: corpo.equipe || null, p_ativo: !!corpo.ativo });
        return { ok: true };
      }
      if (rota === '/api/admin/email') { await rpc('admin_email', { p_matricula: String(corpo.matricula), p_email: String(corpo.email || '').trim() }); return { ok: true }; }
      if (rota === '/api/admin/aprovador') { await rpc('admin_aprovador', { p_matricula: String(corpo.matricula), p_aprova: !!corpo.aprova }); return { ok: true }; }
      if (rota === '/api/admin/codigo') return rpc('admin_codigo', { p_matricula: String(corpo.matricula) });
      if (rota === '/api/admin/importar' || rota === '/api/admin/recarregar') {
        await rpc('admin_pedido', { p_acao: rota.endsWith('importar') ? 'importar' : 'recarregar' });
        painel = motivos = null;
        return { ok: true, pedido: true };
      }
      throw falha(404, 'não encontrado');
    }
    await eu();
    switch (rota) {   // redespacho: quem pode ver o quê é decidido no banco (rd_quem)
      case '/api/rd/escala': return rpc('rd_escala', { p_seg: q.seg || null });
      case '/api/rd/rv': return rpc('rd_rv', { p_ref: q.ref || null });
      case '/api/rd/pernoites': return rpc('rd_pernoites', { p_de: q.de, p_ate: q.ate, p_matricula: q.matricula || null });
      case '/api/rd/extra': return rpc('rd_extra_tela');
      case '/api/rd/viagem': return rpc('rd_lanc_tela', { p_de: q.de || null, p_ate: q.ate || null });
      case '/api/rd/ferias': return rpc('rd_ferias_ver');
      case '/api/rd/faturamento': return rpc('rd_faturamento_ver');
    }
    if (me.perfil === 6) {   // o motorista só usa a área dele: nada de painel, filtros ou datas guardadas
      if (rota === '/api/me') return me;
      if (rota === '/api/filtros') return { data_min: null, data_max: null, atualizado: '', equipes: [], pode_escolher_equipe: false };
      if (rota === '/api/preferencias') return {};
      throw falha(403, 'Acesso restrito à área do motorista.');
    }
    switch (rota) {
      case '/api/me': return me;
      case '/api/preferencias': return rpc('minhas_datas');
      case '/api/filtros': {
        const P = await dadosPainel(), d = P.meta.otif_datas || {};
        return { data_min: d.min || null, data_max: d.max || null, atualizado: P.atualizado || '',
          equipes: VE_TUDO.has(me.perfil) ? equipesLista() : me.equipe ? [me.equipe] : [], pode_escolher_equipe: VE_TUDO.has(me.perfil) };
      }
      case '/api/otif': return apiOtif(q);
      case '/api/home': return apiHome(q);
      case '/api/not-delivered': return apiNotDelivered(q);
      case '/api/transito': return apiTransito(q);
      case '/api/falta-sobra': return apiFaltaSobra(q);
      case '/api/sav': return apiSav(q);
      case '/api/falsa-inadimplencia': return apiFalsa(q);
      case '/api/impactos': return apiImpactos(q);
      case '/api/agregados': return { ...indicadorAgX(q, await linhasDaTela('ag', q, () => viagens(q))), ...opcoesAg() };
      case '/api/agregados/viagens': return apiAgViagens(q);
      case '/api/agregados/cadastro': return { linhas: await cadastroAg(), pode_incluir: EDITA.has(me.perfil), adm: me.perfil === 1, ...opcoesAg() };
      case '/api/pernoites': {
        const t = await linhasDaTela('pn', q, async () => ({ ls: await hospedagens(q, ''), bases: (await opcoesPn(true)).bases }));
        return { ...indicadorPnX(q, t.ls), bases: t.bases };
      }
      case '/api/pernoites/lista': return apiPnLista(q);
      case '/api/pernoites/voucher': return rpc('pn_voucher_baixar', { p_id: +q.id || 0 });
    }
    if (me.perfil !== 1) throw falha(403, 'Acesso restrito ao administrador.');
    if (rota === '/api/admin/usuarios') return rpc('admin_usuarios');
    if (rota === '/api/admin/fontes') {
      const { data, error } = await sb.from('fontes').select('*').order('ordem');
      if (error) throw erroDe(error);
      return { fontes: data, atualizado: (await dadosPainel()).atualizado || '' };
    }
    throw falha(404, 'não encontrado');
  }

  /* ---------------------------------------------------------------- Excel (mesmo layout do portal local) */
  let carregandoExcel = null;
  const exceljs = () => carregandoExcel || (carregandoExcel = new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
    s.onload = () => ok(window.ExcelJS); s.onerror = () => { carregandoExcel = null; erro(new Error('Não foi possível carregar o gerador de Excel.')); };
    document.head.append(s);
  }));
  const dataExcel = iso => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)));
  const REAL = '"R$" #,##0.00';
  const CAB = { font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: '000C1B2A' } } };

  async function planilhaImpactos(E, q) {
    const d = await apiImpactos(q), wb = new E.Workbook(), ws = wb.addWorksheet('Impactos');
    ws.addRow(['Supervisor', 'Comentariso', 'Data do Reagendamento', 'Motivo', 'Delivery Date', 'Invoice', 'Volume', 'BR', 'Retail', 'City', 'Origem', 'Lançado por']);
    for (const l of d.linhas) ws.addRow([l.equipe, l.comentario, l.data_reagendamento, l.motivo, l.data, l.invoice, l.vol, l.br, l.retail, l.cidade, l.origem, l.usuario]);
    return [wb, 'Impactos'];
  }
  async function planilhaNotDelivered(E, q) {           // as mesmas notas da tela (equipe e área do filtro), com o valor da nota
    const { linhas } = await apiNotDelivered(q), wb = new E.Workbook(), ws = wb.addWorksheet('Not Delivered');
    ws.addRow(['Dias em atraso', 'Supervisor', 'Entrega', 'NF', 'BR', 'Cliente', 'Cidade', 'Área', 'ZV', 'Planta', 'Volume', 'Valor da nota', 'Motivo']);
    ws.getRow(1).eachCell(c => { c.font = CAB.font; c.fill = CAB.fill; });
    for (const l of linhas) {
      const r = ws.addRow([l.dias, l.supervisor, l.data ? dataExcel(l.data.split('/').reverse().join('-')) : null, l.invoice, l.br, l.retail, l.cidade, l.area, l.zv, l.planta, l.vol, l.valor, l.motivo]);
      r.getCell(3).numFmt = 'dd/mm/yyyy'; r.getCell(12).numFmt = REAL;
    }
    [14, 14, 12, 16, 12, 38, 26, 16, 14, 10, 10, 16, 34].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    ws.autoFilter = { from: 'A1', to: { row: linhas.length + 1, column: 13 } };
    return [wb, 'Not_Delivered'];
  }
  /* tabela simples, com o mesmo visual do Excel do Not Delivered. cols: [título, valor(linha), largura, formato] */
  function planilhaSimples(E, aba, arquivo, cols, linhas) {
    const wb = new E.Workbook(), ws = wb.addWorksheet(aba);
    ws.addRow(cols.map(c => c[0])).eachCell(c => { c.font = CAB.font; c.fill = CAB.fill; });
    for (const l of linhas) { const r = ws.addRow(cols.map(c => c[1](l) ?? null)); cols.forEach((c, i) => { if (c[3]) r.getCell(i + 1).numFmt = c[3]; }); }
    cols.forEach((c, i) => { ws.getColumn(i + 1).width = c[2]; });
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    ws.autoFilter = { from: 'A1', to: { row: linhas.length + 1, column: cols.length } };
    return [wb, arquivo];
  }
  const dtBR = v => v ? dataExcel(v.split('/').reverse().join('-')) : null, DT = 'dd/mm/yyyy';
  const planilhaTransito = async (E, q) => planilhaSimples(E, 'Trânsito', 'Transito', [
    ['Dias em trânsito', l => l.dias, 14], ['Supervisor', l => l.supervisor || 'Sem supervisor', 16], ['Entrega', l => dtBR(l.data_entrega), 12, DT], ['NF original', l => l.nf_original, 16],
    ['BR', l => l.br, 12], ['Cliente', l => l.recebedor, 38], ['Cidade', l => l.cidade, 26], ['Área', l => l.area, 16], ['Origem', l => l.origem, 14], ['Destino', l => l.destino, 10],
    ['Aging', l => l.aging, 32], ['Volume', l => l.vol, 10], ['Valor', l => l.valor, 16, REAL], ['Devolutiva BAT', l => l.devolutiva, 34]], (await apiTransito(q)).linhas);
  const planilhaFaltaSobra = async (E, q) => planilhaSimples(E, 'Falta e Sobra', 'Falta_e_Sobra', [
    ['Aging', l => /^\d+$/.test(l.aging) ? +l.aging : l.aging, 10], ['Supervisor', l => l.supervisor || 'Sem supervisor', 16], ['Data PC', l => dtBR(l.data), 12, DT], ['BR', l => l.carro, 14],
    ['Cidade', l => l.cidade, 22], ['Área', l => l.area, 16], ['Tipo', l => l.tipo, 10], ['Valor', l => l.valor, 16, REAL], ['Classificação', l => l.classificacao, 16],
    ['Desvio', l => l.desvio, 34], ['Status', l => l.status, 14], ['Coordenador/GTV', l => l.coordenador, 22]], (await apiFaltaSobra(q)).linhas);
  async function planilhaAgregados(E, q) {
    const ls = await viagens(q), wb = new E.Workbook(), ws = wb.addWorksheet('Viagens Spots');
    const cab = ['Mês', 'Qzn', 'Dia', 'Placa', 'Cod', 'Proprietario', 'Motorista', 'Diaria Spot', 'Km Rodado', 'Km Extra', 'Frete Spot',
      'Valor Rem BAT', 'Localidade', 'Custo', 'Obs', '.', 'Região Destino', 'Nº NF', 'Peso', 'Descrição - Ref Cliente', ',', 'Coluna1'];
    const linhas = ls.map((l, i) => {
      const r = 8 + i, dia = +l.dia.slice(8, 10);
      const cod = /^\d+$/.test(String(l.cod ?? '')) ? +l.cod : l.cod;
      return [MESES[+l.dia.slice(5, 7) - 1], dia <= 15 ? '1ª' : '2ª', dataExcel(l.dia), l.placa, cod, l.proprietario, l.motorista, l.diaria,
        l.km_rodado, l.km_extra, l.frete, l.rem, l.localidade, l.custo, l.obs, null,
        { formula: `IFERROR(IF($I${r}="","",IF($I${r}=385,33,IF(OR($I${r}=350,$I${r}=500),34,"Frete Nao Cadastrado"))),"Frete Nao Cadastrado")` },
        { formula: `IF($D${r}<>"", COUNTIFS($E$7:$E${r}, $E${r}) & "ª_" & TEXT($D${r}, "DD/MM/AAAA") & "_" & $E${r}, "")` },
        { formula: `IF($C${r}<>"",1000,"")` },
        { formula: `IF($D${r}<>"", COUNTIFS($E$7:$E${r}, $E${r})&"ª Viagem "&$C${r}&" QZN_"&" "&$B${r}&"_"&$E${r},"")` }, null, null];
    });
    ws.addTable({ name: 'Tabela1', ref: 'B7', headerRow: true, totalsRow: false, style: { showRowStripes: false },
      columns: cab.map(name => ({ name })), rows: linhas.length ? linhas : [cab.map(() => null)] });
    cab.forEach((_, i) => Object.assign(ws.getCell(7, i + 2), { font: CAB.font, fill: CAB.fill }));
    linhas.forEach((_, i) => {
      ws.getCell(8 + i, 4).numFmt = 'd-mmm';
      for (const c of [9, 12, 13]) ws.getCell(8 + i, c).numFmt = REAL;
    });
    const fim = Math.max(8, 7 + ls.length);
    ws.getCell('D2').value = 'CONTROLE VIAGENS SPOTS';
    ws.getCell('O1').value = 'Centro de Custo'; ws.getCell('P1').value = 'Valor Total'; ws.getCell('Q1').value = 'Qtd. Viagens';
    [['SNO', 'SNO'], ['Trade', 'Trade'], ['WH', 'WH'], ['Fleet', 'MKT']].forEach(([nome, k], i) => {
      const r = 2 + i;
      ws.getCell(r, 15).value = `Total Viagens SPOTS ${nome}=> `;
      ws.getCell(r, 16).value = { formula: `SUMIF($O$8:$O$${fim},"${k}",$M$8:$M$${fim})` }; ws.getCell(r, 16).numFmt = REAL;
      ws.getCell(r, 17).value = { formula: `COUNTIF($O$8:$O$${fim},"${k}")` };
    });
    ws.getCell('L4').value = 'SUB TOTAL FRETE SPOT'; ws.getCell('M4').value = 'SUB TOTAL VALOR REM BAT';
    ws.getCell('L5').value = { formula: `SUBTOTAL(9,L8:L${fim})` }; ws.getCell('M5').value = { formula: `SUBTOTAL(9,M8:M${fim})` };
    ws.getCell('H6').value = { formula: `SUBTOTAL(3,H8:H${fim})` }; ws.getCell('K6').value = { formula: `SUBTOTAL(9,K8:K${fim})` };
    ws.getCell('L5').numFmt = ws.getCell('M5').numFmt = REAL;
    Object.entries({ A: 2, B: 11, D: 10, E: 11, F: 10, G: 36, H: 39, I: 14, J: 12, K: 12, L: 22, M: 26, N: 24, O: 33, P: 50, R: 20, S: 24, T: 9.001, U: 37 })   // 9 exato o ExcelJS não grava (é o padrão dele)
      .forEach(([c, w]) => { ws.getColumn(c).width = w; });
    ws.views = [{ state: 'frozen', xSplit: 8, ySplit: 7 }];
    return [wb, 'Viagens_Agregados'];
  }
  async function planilhaPernoites(E, q) {
    const ls = (await hospedagens(q, '')).filter(l => l.status === 'APROVADA').sort((a, b) => cmp(a.entrada, b.entrada) || a.id - b.id);
    const wb = new E.Workbook(), ws = wb.addWorksheet('Hospedagens MG');
    ws.addRow(['Matrícula', 'Funcionario', 'BR', 'Origem', 'Entrada', 'Hotel', 'Cidade da Pernoite', 'QTD Pernoites', 'Hospedagem', 'Diárias', 'Valor TT', 'Observação']);
    ws.getRow(1).eachCell(c => { c.font = CAB.font; c.fill = CAB.fill; });
    for (const l of ls) {
      const mat = /^\d+$/.test(String(l.matricula ?? '')) ? +l.matricula : l.matricula;
      const r = ws.addRow([mat, l.funcionario, l.br, l.base, dataExcel(l.entrada), l.hotel, l.cidade, l.pernoites, l.hospedagem, l.diarias, l.total, l.obs]);
      r.getCell(5).numFmt = 'dd/mm/yyyy';
      for (const i of [9, 10, 11]) r.getCell(i).numFmt = REAL;
    }
    'ABCDEFGHIJKL'.split('').forEach((c, i) => { ws.getColumn(c).width = [11, 38, 12, 20, 12, 32, 26, 14, 14, 12, 14, 40][i]; });
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    return [wb, 'Hospedagens'];
  }
  async function exportar(caminho) {
    await eu();
    const u = new URL(caminho, location.origin), q = Object.fromEntries(u.searchParams);
    const gera = { '/api/impactos/exportar': planilhaImpactos, '/api/agregados/exportar': planilhaAgregados, '/api/pernoites/exportar': planilhaPernoites,
      '/api/not-delivered/exportar': planilhaNotDelivered, '/api/transito/exportar': planilhaTransito, '/api/falta-sobra/exportar': planilhaFaltaSobra }[u.pathname];
    if (!gera) throw falha(404, 'não encontrado');
    const [wb, nome] = await gera(await exceljs(), q);
    const blob = new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const hoje = new Date(), a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${nome}_${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}.xlsx`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  /* os botões "Exportar Excel" do app.js são links para /api/...: aqui viram o arquivo gerado no navegador */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="/api/"]');
    if (!a) return;
    e.preventDefault();
    toast('Gerando o Excel…');
    exportar(a.getAttribute('href')).catch(err => toast(err.message));
  });

  return { api, exportar };
})();
