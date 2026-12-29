// =====================================================================
// Pedidos (405) e Pré-notas fiscais (406), fretes contratados (regras em src/pedidos.js): os pedidos da planilha do
// ERP com a situação até a entrega, e as pré-notas (o pedido antes da NF-e) esperando faturamento ou já faturadas.
// Usa do dashboard.js: usuario, apiFetch, mostrarAlerta; abre a nota com window.abrirNotaDetalhe (js/notasFiscais.js);
// window.exportarExcel (js/indicadores.js). Os campos do WMS vêm de pedidos_wms (planilha do WMS; src/pedidosWms.js).
// =====================================================================
(() => {
  const nav = document.getElementById('navPedidos');
  const cont = document.getElementById('pdConteudo');
  if (!nav || !cont) return;
  nav.classList.remove('oculto');
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const num = (v, c = 0) => (v == null || v === '' ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }));
  const moeda = (v) => (v == null ? '—' : `R$ ${num(v, 2)}`);
  const dia = (v) => (v ? new Date(`${String(v).slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '—');
  const erro = (e) => mostrarAlerta(e.message, { tipo: 'erro' });
  const api = async (c) => { const r = await apiFetch(`/api/pedidos${c}`); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || 'Erro ao carregar.'); return j; };
  const COR = { 'Aguardando nota': 'pendente', Integrado: 'integrado', 'Em separação': 'ocorrencia', 'Em conferência': 'ocorrencia', Separado: 'em_transito', Faturado: 'em_transito', 'Em embarque': 'em_transito', 'Coleta pedida': 'em_transito', 'Coletado / em trânsito': 'em_transito', Entregue: 'entregue', Cancelado: 'cancelado',
    'A faturar': 'pendente', 'Parada sem faturar': 'ocorrencia', 'NF sem XML': 'ocorrencia', 'Faturada, confere': 'entregue', 'Faturada, mudou': 'cancelado', 'Cancelada no ERP': 'cancelado' };
  const sit = (s) => `<span class="oc-sit ${COR[s] || ''}">${esc(s)}</span>`;
  // Cada carga da lista ganha um número: se uma busca mais nova já saiu, a resposta da antiga (que pode chegar depois) é ignorada.
  let seqLista = 0; let pedidosPendentes = 0;
  const pedirLista = async (url) => {
    const n = ++seqLista; pedidosPendentes += 1;
    try { const d = await api(url); return n === seqLista ? d : null; } finally { pedidosPendentes -= 1; }
  };
  // Barra do andamento da atualização do WMS (Atualizar do WMS / Buscar todos): % feito, achados, etapa e o tempo que falta.
  function barraWms(b, fim) {
    const el = document.getElementById('pdWmsBarra'); if (!el) return;
    const pct = b.total ? Math.min(100, Math.round((b.feitas / b.total) * 100)) : 0;
    const acabou = !b.rodando;
    const etapa = acabou ? (b.parou ? `parou: ${b.parou}` : 'concluída') : b.etapa === 'esperando a consulta automática' ? 'esperando a consulta do WMS que já estava rodando terminar (começa sozinha)' : b.etapa === 'separadores' ? 'buscando os separadores (uma busca só)' : String(b.etapa || '').startsWith('busca por período') ? `buscando o período no WMS (traz muitos de uma vez)${b.etapa.includes('dia') ? `: ${b.etapa.split(': ')[1]}` : ''}` : b.etapa === 'OS das expedições' ? `lendo as OS das expedições (${num(b.os_feitas || 0)} de ${num(b.os_total || 0)})` : 'procurando um por vez os que faltam';
    const falta = !acabou && b.restante_s != null ? ` · falta cerca de ${b.restante_s < 90 ? `${b.restante_s} s` : `${Math.round(b.restante_s / 60)} min`}` : '';
    el.classList.remove('oculto');
    el.classList.toggle('fim', acabou); el.classList.toggle('erro', acabou && !!b.parou && b.parou !== 'integração pausada');
    el.classList.toggle('indet', !acabou && !b.feitas);
    el.classList.remove('auto');
    el.innerHTML = `<div class="pd-wms-barra-txt"><b>${acabou ? (b.parou ? '⚠' : '✓') : '⏳'} ${esc(b.titulo || 'Atualização do WMS')}: ${num(b.feitas)} de ${num(b.total)} pedidos (${pct}%)</b>
        <span>${num(b.achadas)} achados no WMS${b.periodo ? ` (${num(b.periodo)} de uma vez pelo período)` : ''}${b.pulados ? ` · ${num(b.pulados)} já atualizados pulados` : ''} · ${esc(etapa)}${falta}</span></div>
      <div class="pd-wms-barra-trilho"><div class="pd-wms-barra-cheio" style="width:${acabou ? 100 : Math.max(pct, 2)}%"></div></div>
      ${acabou && fim ? `<small>${esc(fim)}</small>` : ''}`;
  }
  // A consulta automática do WMS (a cada N minutos) rodando: barra sem porcentagem, com a etapa.
  function barraAuto(x) {
    const el = document.getElementById('pdWmsBarra'); if (!el) return;
    const desde = x.desde ? new Date(x.desde).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
    const etapa = x.etapa === 'pela carga' && x.total ? `procurando pedidos pela carga: ${num(x.feitas || 0)} de ${num(x.total)}` : x.etapa === 'OS das expedições' ? 'lendo as OS das expedições' : 'buscando o período no WMS';
    el.classList.remove('oculto', 'fim', 'erro'); el.classList.add('indet', 'auto');
    el.innerHTML = `<div class="pd-wms-barra-txt"><b>⏳ Consulta ${x.origem === 'automático' ? 'automática ' : ''}do WMS em andamento${desde ? ` (desde ${desde})` : ''}</b>
      <span>${esc(etapa)} · o Atualizar do WMS pode ser clicado: ele espera esta terminar e começa sozinho</span></div>
      <div class="pd-wms-barra-trilho"><div class="pd-wms-barra-cheio"></div></div>`;
  }
  let aba = 'pedidos'; const estado = { pedidos: { situacao: '', busca: '', de: '', ate: '', semLib: false }, prenotas: { situacao: '', busca: '' } };

  document.querySelectorAll('[data-pd-aba]').forEach((a) => a.addEventListener('click', () => { aba = a.dataset.pdAba; document.querySelectorAll('[data-pd-aba]').forEach((x) => x.classList.toggle('ativo', x === a)); carregar().catch(erro); }));
  nav.addEventListener('click', () => carregar().catch(erro));
  // Buscador do topo (mesmo modelo da Visão geral): filtra a aba aberta enquanto digita; Esc limpa.
  const buscaTopo = $('pdBuscaTopo');
  if (buscaTopo) {
    let t = null;
    // Mostra "buscando" no campo até a resposta da última busca chegar (as respostas antigas são descartadas em desenharPedidos/Prenotas).
    const buscar = () => { estado[aba].busca = buscaTopo.value.trim(); buscaTopo.classList.add('pd-buscando'); carregar().catch(erro).finally(() => { if (!pedidosPendentes) buscaTopo.classList.remove('pd-buscando'); }); };
    const aplicar = () => { clearTimeout(t); t = setTimeout(buscar, 400); };
    buscaTopo.addEventListener('input', aplicar);
    buscaTopo.addEventListener('keydown', (e) => { if (e.key === 'Escape' && buscaTopo.value) { buscaTopo.value = ''; aplicar(); } if (e.key === 'Enter') { clearTimeout(t); buscar(); } });
    document.querySelectorAll('[data-pd-aba]').forEach((a) => a.addEventListener('click', () => { buscaTopo.value = estado[a.dataset.pdAba]?.busca || ''; }));
  }
  const carregar = () => (aba === 'prenotas' ? desenharPrenotas() : desenharPedidos());
  const chips = (d, st) => `<div class="pd-chips"><button class="pd-chip${!st.situacao ? ' ativo' : ''}" data-pd-sit="">Todos</button>
    ${d.situacoes.filter((s) => d.contagem[s] || s === st.situacao).map((s) => `<button class="pd-chip${s === st.situacao ? ' ativo' : ''}" data-pd-sit="${esc(s)}">${esc(s)} <b>${d.contagem[s]}</b></button>`).join('')}
    ${d.relib_comercial ? `<button class="pd-chip pd-chip-relib${st.relib ? ' ativo' : ''}" data-pd-relib title="Pedidos liberados mais de uma vez pelo comercial">${st.relib ? '✕ ' : ''}2ª liberação <b>${d.relib_comercial}</b></button>` : ''}
    ${d.sem_lib_comercial != null ? `<button class="pd-chip pd-chip-lib${st.semLib ? ' ativo' : ''}" data-pd-semlib title="Pedidos sem a data de liberação comercial (o e-mail do comercial não trouxe o pedido). Junta com a situação escolhida; clique de novo para tirar.">${st.semLib ? '✕ ' : ''}Sem liberação comercial <b>${d.sem_lib_comercial}</b></button>` : ''}</div>`;
  const ligar = (st, recarregar) => {
    cont.querySelectorAll('[data-pd-sit]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); st.situacao = b.classList.contains('mxa-aba') && st.situacao === b.dataset.pdSit ? '' : b.dataset.pdSit; recarregar().catch(erro); }));
    // Filtro "Sem liberação comercial" (o chip e o título da coluna ligam e desligam).
    cont.querySelectorAll('[data-pd-semlib]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); st.semLib = !st.semLib; recarregar().catch(erro); }));
    cont.querySelectorAll('[data-pd-relib]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); st.relib = !st.relib; recarregar().catch(erro); }));
    cont.querySelectorAll('[data-pd-nota]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); window.abrirNotaDetalhe?.(Number(a.dataset.pdNota)); }));
  };

  // Data e hora "AAAA-MM-DD HH:MM" → "dd/mm/aa hh:mm".
  const dh = (v) => (v ? `${dia(v)} ${String(v).slice(11, 16)}`.trim() : '—');
  // Data sem a hora verdadeira (Início Conferência das planilhas do WMS vem só com o dia, à meia-noite): mostra só o dia.
  const dhDia = (v) => (v && / 00:00/.test(String(v).slice(10, 16)) ? dia(v) : dh(v));
  const duracao = (min) => (min == null || min < 0 ? '' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`);
  const fraco = (t) => `<br><small style="color:var(--texto-fraco);">${t}</small>`;
  const podeImportar = () => !!(usuario?.perfil === 'admin' || usuario?.pode_editar_registros);
  const cnpjF = (v) => { const d = String(v || '').replace(/\D/g, ''); return d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : d.length === 11 ? d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4') : String(v || ''); };
  let ultimaLista = [];

  // A tabela rola dentro da tela: a altura vai até o pé da janela, então as barras de rolagem (a de lado também)
  // ficam sempre à vista, sem ir até o fim da lista.
  function ajustarRolagem() {
    const el = cont.querySelector('.nf-rolagem'); if (!el || !el.offsetParent) return;
    el.style.maxHeight = `${Math.max(260, window.innerHeight - el.getBoundingClientRect().top - 18)}px`;
  }
  window.addEventListener('resize', () => ajustarRolagem());

  // Visão da tabela: "planilha" (cada campo numa coluna, na ordem da planilha de pedidos) ou "resumida" (agrupada).
  let visao = (() => { try { return localStorage.getItem('nexofretePedidosVisao') || 'planilha'; } catch (e) { return 'planilha'; } })();
  const nw = (t) => `<td style="white-space:nowrap;">${t}</td>`;
  // Observação do pedido; ✏ edita (quem edita registros).
  const obsCel = (p) => `${p.obs ? `<span title="${esc(`${p.obs_por || ''}${p.obs_em ? ` em ${dh(p.obs_em)}` : ''}`)}">${esc(p.obs)}</span>` : '<span style="color:var(--texto-fraco);">—</span>'}`
    + (podeImportar() ? ` <a href="#" data-pd-obs="${esc(p.pedido)}" data-valor="${esc(p.obs || '')}" title="Editar a observação" style="text-decoration:none;">✏</a>` : '');
  // Liberação comercial (do e-mail em PDF ou digitada); ✏ edita (quem edita registros).
  const libCom = (p) => `${!p.lib_comercial && ['Aguardando nota', 'Integrado', 'Em separação', 'Em conferência', 'Separado'].includes(p.situacao) ? '<span class="pd-sem-email" title="Nenhum e-mail de liberação do comercial traz este pedido">⚠ sem e-mail de liberação</span>' : p.lib_comercial ? `<span title="${esc(p.lib_comercial_origem === 'manual' ? `Digitada por ${p.lib_comercial_de || '?'}` : `Do e-mail de ${p.lib_comercial_de || '?'}`)}">${dh(p.lib_comercial)}${p.lib_comercial_origem === 'manual' ? ' <small>(manual)</small>' : ''}</span>` : '—'}`
    + relib(p)
    + (podeImportar() ? ` <a href="#" data-pd-libcom="${esc(p.pedido)}" data-valor="${esc(p.lib_comercial || '')}" title="Editar a liberação comercial" style="text-decoration:none;">✏</a>` : '');
  // Cancelado no ERP (ESTATUS_PEDIDO C) e ainda ativo no WMS: alerta vermelho para cancelar lá.
  const alertaCanc = (p) => (p.alerta_cancelado ? ' <span class="mxa-alerta-canc" title="Cancelado no ERP, mas integrado no WMS e não cancelado lá">⚠ ativo no WMS</span>' : (p.cancelado_erp ? ' <small style="color:var(--vermelho);">(ERP)</small>' : ''));
  // Pedido integrado mais de uma vez no WMS (Data Integração nova = liberado de novo): selo laranja "🔁 2ª lib.".
  const reintPd = (p) => ((p.wms_expedicoes || []).length > 1
    ? ` <span class="mx-reint" title="${esc(`Liberado de novo no WMS (nova expedição):\n${p.wms_expedicoes.map((x, i) => `${i + 1}ª expedição ${x.exp}${x.em ? ` · ${dia(x.em)}` : ''}${x.cancelada ? ' (cancelada)' : ''}${i === p.wms_expedicoes.length - 1 ? ' (atual)' : ''}`).join('\n')}`)}">🔁 ${p.wms_expedicoes.length}ª lib.</span>`
    : (p.wms_integracoes || []).length > 1 ? ` <span class="mx-reint" title="${esc(`Integrado ${p.wms_integracoes.length} vezes no WMS (liberado de novo): ${p.wms_integracoes.map((x) => dia(x)).join(', ')}`)}">🔁 ${p.wms_integracoes.length}ª lib.</span>` : '');
  // Pedido liberado mais de uma vez pelo comercial: selo "2ª lib." (a lista das liberações ao passar o mouse).
  const relib = (p) => (p.lib_comercial_qtd > 1 ? ` <span class="pd-relib" title="${esc(`Liberado ${p.lib_comercial_qtd} vezes pelo comercial:\n${p.lib_comercial_lista.map((l, i) => `${i + 1}ª ${dh(l.em)}${l.de ? ` (${l.de})` : ''}`).join('\n')}`)}">${p.lib_comercial_qtd}ª lib. ${dh(p.lib_comercial_ultima)}</span>` : '');
  // Pedido sem dados do WMS: "🔎 buscar" consulta só ele, na hora.
  const buscarWms = (p) => (!p.tem_wms && podeImportar() && /^\d+$/.test(String(p.pedido || ''))
    ? ` <a href="#" data-pd-wmsbuscar="${esc(p.pedido)}" style="font-size:11.5px; white-space:nowrap;" title="Procura este pedido no WMS agora">🔎 buscar</a>` : '');
  // ---------- Ordenar: pelo título da coluna (1º clique crescente, 2º decrescente, 3º volta à ordem normal) ou pelo "Ordenar por".
  // Guardado neste navegador; vale para a tela e para o Excel. Vazios sempre no fim.
  const ORDEM_SIT = ['Aguardando nota', 'Integrado', 'Em separação', 'Em conferência', 'Separado', 'Faturado', 'Em embarque', 'Coleta pedida', 'Coletado / em trânsito', 'Entregue', 'Cancelado'];
  const numOu = (v) => { const n = Number(String(v ?? '').replace(/\D/g, '')); return v == null || v === '' ? null : Number.isFinite(n) && /^\d+$/.test(String(v).trim()) ? n : String(v).toUpperCase(); };
  const CHAVES = {
    'Número Pedido': (p) => numOu(p.pedido), Situação: (p) => ORDEM_SIT.indexOf(p.situacao), Observações: (p) => (p.obs || '').toUpperCase() || null,
    CNPJ: (p) => String(p.cnpj || '').replace(/\D/g, '') || null, Cliente: (p) => (p.cliente || '').toUpperCase() || null, 'Nome Curto': (p) => (p.nome_curto || '').toUpperCase() || null,
    'Pedido Mercus': (p) => numOu(p.pedido_cliente), 'Liberação Erp': (p) => p.liberado_em || p.data_pedido || null, 'Dias parado': (p) => p.dias ?? null,
    'Liberação comercial': (p) => p.lib_comercial || null, Peso: (p) => p.peso ?? null, Cubagem: (p) => p.cubagem ?? null,
    'Situação Wms': (p) => (p.status_wms || '').toUpperCase() || null, 'Data Inicial Wms': (p) => p.data_inicial || null, 'Expedição Wms': (p) => (p.expedicao || '').toUpperCase() || null,
    'Qtd. Etiquetas': (p) => p.qtd_etiquetas ?? null, 'Data/Imp. Etq': (p) => p.etiquetas_em || null, 'Usuário (imprimiu)': (p) => (p.usuario || '').toUpperCase() || null,
    Separador: (p) => (p.separador || '').toUpperCase() || null, 'Início da Separação': (p) => p.sep_inicio || null, 'Final da Separação': (p) => p.sep_fim || null,
    Conferente: (p) => (p.conferente || '').toUpperCase() || null, 'Início Conferência': (p) => p.conf_inicio || null, 'Fim Conferência': (p) => p.conf_fim || null,
    'Cancelado Wms': (p) => (p.tem_wms ? (p.cancelado_wms ? 1 : 0) : null), 'Nota Fiscal': (p) => numOu(p.nf), 'Data de Emissão': (p) => p.emissao_nf || null,
  };
  let ordem = (() => { try { return JSON.parse(localStorage.getItem('nexofretePedidosOrdem') || 'null'); } catch (e) { return null; } })();
  const salvarOrdem = () => { try { localStorage.setItem('nexofretePedidosOrdem', ordem ? JSON.stringify(ordem) : ''); } catch (e) { /* sem armazenamento */ } };
  function ordenarLista(lista) {
    const f = ordem && CHAVES[ordem.col]; if (!f) return lista;
    const m = ordem.dir === 'desc' ? -1 : 1;
    return lista.map((p, i) => [p, f(p), i]).sort((a, b) => {
      const va = a[1]; const vb = b[1]; const na = va == null || va === -1 && ordem.col === 'Situação'; const nb = vb == null || vb === -1 && ordem.col === 'Situação';
      if (na || nb) return na === nb ? a[2] - b[2] : na ? 1 : -1;
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * m || a[2] - b[2];
      return String(va).localeCompare(String(vb), 'pt-BR', { numeric: true }) * m || a[2] - b[2];
    }).map((x) => x[0]);
  }
  // Título que ordena (o nome tem que existir em CHAVES).
  const th = (nome, extra = '', rot = nome) => `<th class="pd-ord${ordem?.col === nome ? ' ativa' : ''}${extra ? ` ${extra}` : ''}" data-pd-ord="${esc(nome)}" title="Clique para ordenar por ${esc(nome)} (de novo para inverter; a 3ª vez volta à ordem normal)">${rot} <span class="pd-ord-seta">${ordem?.col === nome ? (ordem.dir === 'desc' ? '▼' : '▲') : '⇅'}</span></th>`;
  function tabelaPedidos(d) {
    if (visao === 'resumida') return `<div class="painel nf-rolagem-painel" style="margin-top:10px;"><div class="nf-rolagem" style="max-height:calc(100vh - 240px);"><table class="tabela" style="font-size:12.5px; width:100%;"><thead><tr>
        ${th('Número Pedido', '', 'Pedido')}${th('Situação')}${th('Cliente')}${th('Liberação Erp', '', 'Liberação Erp / expedição')}${th('Peso', '', 'Peso / cub.')}${th('Situação Wms')}${th('Data/Imp. Etq', '', 'Etiquetas / separação')}${th('Nota Fiscal', '', 'NF-e')}</tr></thead><tbody>
      ${d.pedidos.length ? d.pedidos.slice(0, 1000).map((p) => `<tr>
        <td><b>${esc(p.pedido)}</b>${p.pedido_cliente ? fraco(`Mercus ${esc(p.pedido_cliente)}`) : ''}</td>
        <td style="white-space:nowrap;">${sit(p.situacao)}${alertaCanc(p)}${p.obs || podeImportar() ? `<br><small style="white-space:normal; display:inline-block; max-width:200px;">📝 ${obsCel(p)}</small>` : ''}${p.embarque_id ? fraco(`embarque ${p.embarque_id}`) : ''}${p.ordem_id ? fraco(`ordem ${p.ordem_id}`) : ''}${p.data_entrega ? fraco(dia(p.data_entrega)) : ''}</td>
        <td style="max-width:220px; min-width:200px; white-space:normal;">${esc(p.cliente || '—')}${fraco([p.nome_curto, cnpjF(p.cnpj)].filter(Boolean).map(esc).join(' · ') || '&nbsp;')}</td>
        <td style="white-space:nowrap;">${dh(p.liberado_em || p.data_pedido)}${['Aguardando nota', 'Integrado'].includes(p.situacao) && p.dias > 3 ? ` <small class="pa-alerta">${p.dias} d</small>` : ''}${fraco(esc(p.expedicao || '—'))}${p.lib_comercial || podeImportar() ? fraco(`comercial: ${libCom(p)}`) : ''}</td>
        <td style="white-space:nowrap;">${num(p.peso, 1)} kg${fraco(p.cubagem == null ? '—' : `${num(p.cubagem, 3)} m³`)}</td>
        <td>${esc(p.status_wms || '—')}${buscarWms(p)}${p.data_inicial || p.exp_wms ? fraco([p.exp_wms ? `exp. ${esc(p.exp_wms)}` : '', p.data_inicial ? `desde ${dhDia(p.data_inicial)}${reintPd(p)}` : ''].filter(Boolean).join(' · ')) : ''}${p.cancelado_wms ? '<br><span class="oc-sit cancelado">cancelado no WMS</span>' : ''}</td>
        <td style="white-space:nowrap;">${[
          p.qtd_etiquetas != null ? `${num(p.qtd_etiquetas)} etq.` : '',
          p.etiquetas_em || p.usuario ? `${p.impressao_tipo === 'mapa' ? 'mapa impresso' : 'impressas'} ${dh(p.etiquetas_em)}${p.usuario ? ` · 👤 ${esc(p.usuario)}` : ''}` : '',
          p.sep_inicio ? `separação ${dh(p.sep_inicio)}${p.sep_fim ? ` → ${String(p.sep_fim).slice(11, 16)}${p.sep_minutos != null ? ` (${duracao(p.sep_minutos)})` : ''}` : ' (em andamento)'}${p.separador ? ` · 👤 ${esc(p.separador)}` : ''}` : (p.separador ? `separador ${esc(p.separador)}` : ''),
          p.conferente || p.conf_inicio ? `conferência ${dhDia(p.conf_inicio)}${p.conf_fim ? ` → ${String(p.conf_fim).slice(11, 16)}${p.conf_minutos != null ? ` (${duracao(p.conf_minutos)})` : ''}` : ' (em andamento)'}${p.conferente ? ` · 👤 ${esc(p.conferente)}` : ''}` : '',
          !p.sep_inicio && p.exp_fim ? `fim ${dh(p.exp_fim)}` : '',
        ].filter(Boolean).map((t, i) => (i ? fraco(t) : t)).join('') || '—'}</td>
        <td style="white-space:nowrap;">${p.id && p.nf ? `<a href="#" data-pd-nota="${p.id}">${esc(p.nf)}</a>${fraco(dia(p.emissao_nf))}` : esc(p.nf || '—')}</td>
        </tr>`).join('')
        : '<tr><td colspan="8" style="text-align:center; padding:22px; color:var(--texto-fraco);">Nenhum pedido no período. Os pedidos entram pela planilha do ERP (Timeline de pedidos).</td></tr>'}
      </tbody></table></div>${d.pedidos.length > 1000 ? '<p style="font-size:12px; padding:6px 10px; margin:0;">Mostrando os 1.000 mais recentes (o Excel leva todos).</p>' : ''}</div>`;
    const sim = (b) => (b == null ? '—' : b ? 'S' : 'N');
    return `<div class="painel nf-rolagem-painel" style="margin-top:10px;"><div class="nf-rolagem" style="max-height:calc(100vh - 240px);"><table class="tabela pd-compacta"><thead><tr>
        ${th('Número Pedido', 'pd-fixa')}${['Situação', 'Observações', 'CNPJ', 'Cliente', 'Nome Curto', 'Pedido Mercus', 'Liberação Erp'].map((c) => th(c)).join('')}${th('Liberação comercial')}${th('Peso')}${th('Cubagem')}
        ${['Situação Wms', 'Data Inicial Wms', 'Expedição Wms', 'Qtd. Etiquetas', 'Data/Imp. Etq', 'Usuário (imprimiu)', 'Separador', 'Início da Separação', 'Final da Separação', 'Conferente', 'Início Conferência', 'Fim Conferência', 'Cancelado Wms', 'Nota Fiscal', 'Data de Emissão'].map((c) => th(c)).join('')}</tr></thead><tbody>
      ${d.pedidos.length ? d.pedidos.slice(0, 1000).map((p) => `<tr>
        <td class="pd-fixa"><b>${esc(p.pedido)}</b></td>${nw(`${sit(p.situacao)}${alertaCanc(p)}`)}<td title="${esc(p.obs || '')}"><div class="pd-flex" style="max-width:220px;">${obsCel(p)}</div></td>${nw(esc(cnpjF(p.cnpj) || '—'))}
        <td class="pd-corta" style="max-width:240px;" title="${esc(p.cliente || '')}">${esc(p.cliente || '—')}</td>
        ${nw(esc(p.nome_curto || '—'))}${nw(esc(p.pedido_cliente || '—'))}
        ${nw(`${dh(p.liberado_em || p.data_pedido)}${['Aguardando nota', 'Integrado'].includes(p.situacao) && p.dias > 3 ? ` <small class="pa-alerta">${p.dias} d</small>` : ''}`)}${nw(libCom(p))}
        ${nw(p.peso == null ? '—' : `${num(p.peso, 1)} kg`)}${nw(p.cubagem == null ? '—' : `${num(p.cubagem, 3)} m³`)}
        ${nw(`${esc(p.status_wms || '—')}${buscarWms(p)}`)}${nw(`${dhDia(p.data_inicial)}${reintPd(p)}`)}${nw(esc(p.expedicao || '—'))}
        ${nw(p.qtd_etiquetas == null ? '—' : num(p.qtd_etiquetas))}${nw(`${dh(p.etiquetas_em)}${p.impressao_tipo === 'mapa' ? ' <span class="oc-sit" title="Separado por mapa (Mapas Impressos no WMS), sem etiqueta">mapa</span>' : ''}`)}${nw(esc(p.usuario || '—'))}${nw(esc(p.separador || '—'))}${nw(dh(p.sep_inicio))}${nw(dh(p.sep_fim))}${nw(esc(p.conferente || '—'))}${nw(dhDia(p.conf_inicio))}${nw(dh(p.conf_fim))}
        ${nw(p.tem_wms ? (p.cancelado_wms ? '<span class="oc-sit cancelado">S</span>' : 'N') : '—')}
        ${nw(p.id && p.nf ? `<a href="#" data-pd-nota="${p.id}">${esc(p.nf)}</a>` : esc(p.nf || '—'))}${nw(dia(p.emissao_nf))}</tr>`).join('')
        : '<tr><td colspan="26" style="text-align:center; padding:22px; color:var(--texto-fraco);">Nenhum pedido no período. Os pedidos entram pela planilha do ERP (Timeline de pedidos).</td></tr>'}
      </tbody></table></div>${d.pedidos.length > 1000 ? '<p style="font-size:12px; padding:6px 10px; margin:0;">Mostrando os 1.000 mais recentes (o Excel leva todos).</p>' : ''}</div>`;
  }

  // Janela do filtro da tela pelo status/tipo do pedido no ERP.
  async function filtroErp(cfg) {
    let m = $('modalPdFiltro');
    if (!m) {
      m = document.createElement('div'); m.className = 'modal-overlay'; m.id = 'modalPdFiltro';
      m.innerHTML = '<div class="painel modal-card" style="width:100%; max-width:480px; padding:22px 24px;" id="pdFiltroCard"></div>';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-pf-fechar]')) m.classList.add('oculto'); });
    }
    m.classList.remove('oculto');
    $('pdFiltroCard').innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;"><h3 style="margin:0;">Quais pedidos a tela mostra</h3><span style="cursor:pointer; font-size:18px;" data-pf-fechar>✕</span></div>
      <p style="font-size:12.5px; color:var(--texto-fraco); margin-top:0;">Pelos campos ESTATUS_PEDIDO e TIPO_PEDIDO da planilha Timeline de pedidos. A planilha continua sendo importada inteira (ela completa as notas); isto só muda o que aparece nesta tela.</p>
      <label style="font-size:13px; display:flex; gap:6px; align-items:center;"><input type="checkbox" id="pfFiltrar" ${cfg.filtrar !== false ? 'checked' : ''} style="width:auto;"> Mostrar só os pedidos com estes valores</label>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:8px; font-size:13px;">
        <label>Status (ESTATUS_PEDIDO)<input id="pfEstatus" value="${esc((cfg.estatus || ['A']).join(', '))}" placeholder="A" style="display:block; width:100%; margin-top:3px;"></label>
        <label>Tipo (TIPO_PEDIDO)<input id="pfTipos" value="${esc((cfg.tipos || ['P']).join(', '))}" placeholder="P (vazio = todos)" style="display:block; width:100%; margin-top:3px;"></label></div>
      <p style="font-size:12px; color:var(--texto-fraco);">Mais de um: separe por vírgula (ex.: A, T). Tipo vazio aceita qualquer tipo.${cfg.usuario_nome ? ` Última mudança: ${esc(cfg.usuario_nome)}${cfg.atualizado_em ? ` em ${esc(dh(cfg.atualizado_em))}` : ''}.` : ''}</p>
      <div style="display:flex; gap:8px; justify-content:flex-end;"><button class="btn btn-primario" id="pfSalvar" style="width:auto;">Salvar</button></div>`;
    $('pfSalvar').addEventListener('click', async () => {
      try {
        const r2 = await apiFetch('/api/pedidos/config', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ filtrar: $('pfFiltrar').checked, estatus: $('pfEstatus').value, tipos: $('pfTipos').value }) });
        const j = await r2.json().catch(() => ({}));
        if (!r2.ok) throw new Error(j.erro || 'Erro ao salvar.');
        m.classList.add('oculto'); await desenharPedidos();
      } catch (err) { erro(err); }
    });
  }

  // Janela da observação do pedido (com atalhos para as mais usadas).
  // Frases prontas da observação: cadastradas no sistema (todos usam as mesmas); quem edita registros muda pelo ✏ da janela.
  let frasesProntas = null;
  const carregarFrases = async () => { if (!frasesProntas) frasesProntas = (await api('/frases')).frases || []; return frasesProntas; };
  const salvarFrases = async (lista) => {
    const r2 = await apiFetch('/api/pedidos/frases', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ frases: lista }) });
    const j = await r2.json().catch(() => ({})); if (!r2.ok) throw new Error(j.erro || 'Erro ao salvar as frases.');
    frasesProntas = j.frases; return j.frases;
  };
  async function editarObs(pedido, valor) {
    let m = $('modalPdObs');
    if (!m) {
      m = document.createElement('div'); m.className = 'modal-overlay'; m.id = 'modalPdObs';
      m.innerHTML = '<div class="painel modal-card" style="width:100%; max-width:520px; padding:22px 24px;" id="pdObsCard"></div>';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-po-fechar]')) m.classList.add('oculto'); });
    }
    m.classList.remove('oculto');
    const frases = await carregarFrases().catch(() => []);
    const pode = podeImportar();
    $('pdObsCard').innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;"><h3 style="margin:0;">Observação · pedido ${esc(pedido)}</h3><span style="cursor:pointer; font-size:18px;" data-po-fechar>✕</span></div>
      <textarea id="poTexto" maxlength="500" rows="3" style="width:100%;" placeholder="Ex.: pedido agendando para 02/12">${esc(valor || '')}</textarea>
      <div style="display:flex; gap:6px; flex-wrap:wrap; margin:8px 0;">${frases.map((t) => `<button class="btn btn-secundario" data-po-pronta="${esc(t)}" style="width:auto; padding:3px 9px; font-size:12px;">${esc(t)}</button>`).join('') || '<span style="font-size:12px; color:var(--texto-fraco);">Nenhuma frase pronta cadastrada.</span>'}</div>
      ${pode ? `<div style="display:flex; gap:12px; font-size:12.5px; margin-bottom:10px;"><a href="#" id="poEditarFrases">✏ Editar frases</a><a href="#" id="poGuardarFrase" title="Guarda o texto digitado como uma frase pronta">+ Salvar o texto como frase</a></div>` : ''}
      <div style="display:flex; gap:8px; justify-content:flex-end;"><button class="btn btn-secundario" id="poApagar" style="width:auto;">Apagar</button><button class="btn btn-primario" id="poSalvar" style="width:auto;">Salvar</button></div>`;
    $('poTexto').focus();
    $('pdObsCard').querySelectorAll('[data-po-pronta]').forEach((b) => b.addEventListener('click', () => { const t = $('poTexto'); t.value = t.value.trim() ? `${t.value.trim()} · ${b.dataset.poPronta}` : b.dataset.poPronta; t.focus(); }));
    const enviar = async (texto) => {
      const r2 = await apiFetch(`/api/pedidos/observacao/${encodeURIComponent(pedido)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto }) });
      const j = await r2.json().catch(() => ({}));
      if (!r2.ok) throw new Error(j.erro || 'Erro ao salvar.');
      m.classList.add('oculto'); await desenharPedidos();
    };
    $('poSalvar').addEventListener('click', () => enviar($('poTexto').value).catch(erro));
    $('poApagar').addEventListener('click', () => enviar('').catch(erro));
    $('poTexto').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) enviar($('poTexto').value).catch(erro); });
    $('poGuardarFrase')?.addEventListener('click', async (e) => {
      e.preventDefault();
      const t = $('poTexto').value.trim();
      if (!t) { mostrarAlerta('Digite o texto da frase na caixa e clique de novo.', { tipo: 'erro' }); return; }
      try { await salvarFrases([...frases, t]); await editarObs(pedido, $('poTexto').value); } catch (err) { erro(err); }
    });
    // Editar as frases: uma por linha, na ordem dos botões.
    $('poEditarFrases')?.addEventListener('click', (e) => {
      e.preventDefault();
      const atual = $('poTexto').value;
      $('pdObsCard').innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;"><h3 style="margin:0;">Frases prontas da observação</h3><span style="cursor:pointer; font-size:18px;" data-po-fechar>✕</span></div>
        <p style="font-size:12.5px; color:var(--texto-fraco); margin-top:0;">Uma frase por linha, na ordem em que os botões aparecem (até 40). Valem para todos os usuários.</p>
        <textarea id="poFrases" rows="10" style="width:100%;">${esc(frases.join('\n'))}</textarea>
        <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:10px;"><button class="btn btn-secundario" id="poVoltar" style="width:auto;">Voltar</button><button class="btn btn-primario" id="poSalvarFrases" style="width:auto;">Salvar frases</button></div>`;
      $('poFrases').focus();
      $('poVoltar').addEventListener('click', () => editarObs(pedido, atual).catch(erro));
      $('poSalvarFrases').addEventListener('click', async () => {
        try { await salvarFrases($('poFrases').value.split('\n')); await editarObs(pedido, atual); } catch (err) { erro(err); }
      });
    });
  }

  // Janela para digitar (ou apagar) a liberação comercial de um pedido.
  async function editarLibCom(pedido, valor) {
    let m = $('modalLibCom');
    if (!m) {
      m = document.createElement('div'); m.className = 'modal-overlay'; m.id = 'modalLibCom';
      m.innerHTML = '<div class="painel modal-card" style="width:100%; max-width:420px; padding:22px 24px;" id="libComCard"></div>';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-lc-fechar]')) m.classList.add('oculto'); });
    }
    m.classList.remove('oculto');
    $('libComCard').innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;"><h3 style="margin:0;">Liberação comercial · pedido ${esc(pedido)}</h3><span style="cursor:pointer; font-size:18px;" data-lc-fechar>✕</span></div>
      <label style="display:block; font-size:13px;">Data e hora em que o comercial liberou<input type="datetime-local" id="lcValor" value="${esc(String(valor || '').replace(' ', 'T'))}" style="display:block; width:100%; margin-top:4px;"></label>
      <p style="font-size:12px; color:var(--texto-fraco);">A data digitada fica como manual e não é trocada pelos e-mails importados depois. Apagar faz o pedido voltar a esperar o e-mail.</p>
      <div style="display:flex; gap:8px; justify-content:flex-end;"><button class="btn btn-secundario" id="lcApagar" style="width:auto;">Apagar</button><button class="btn btn-primario" id="lcSalvar" style="width:auto;">Salvar</button></div>`;
    const enviar = async (v) => {
      const r2 = await apiFetch(`/api/pedidos/liberacao-comercial/${encodeURIComponent(pedido)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ liberado_em: v }) });
      const j = await r2.json().catch(() => ({}));
      if (!r2.ok) throw new Error(j.erro || 'Erro ao salvar.');
      m.classList.add('oculto'); await desenharPedidos();
    };
    $('lcSalvar').addEventListener('click', () => { if (!$('lcValor').value) { erro(new Error('Informe a data e a hora.')); return; } enviar($('lcValor').value).catch(erro); });
    $('lcApagar').addEventListener('click', () => enviar('').catch(erro));
  }

  async function desenharPedidos() {
    const st = estado.pedidos;
    const d = await pedirLista(`/?${new URLSearchParams({ situacao: st.situacao, busca: st.busca, de: st.de, ate: st.ate, sem_lib: st.semLib ? '1' : '', relib: st.relib ? '1' : '' })}`);
    if (!d) return; // chegou uma busca mais nova
    const r = d.resumo;
    ultimaLista = d.pedidos;
    const pode = podeImportar(); const admin = usuario?.perfil === 'admin';
    const filtroTxt = d.filtro_erp?.filtrar
      ? `Status ERP <b>${esc(d.filtro_erp.estatus.join(', '))}</b>${d.filtro_erp.tipos.length ? ` · tipo <b>${esc(d.filtro_erp.tipos.join(', '))}</b>` : ''}`
      : 'Todos os pedidos do ERP';
    // Ordena antes de desenhar (a tabela e o Excel usam a mesma ordem).
    d.pedidos = ordenarLista(d.pedidos); ultimaLista = d.pedidos;
    const faturados = d.contagem.Faturado + d.contagem['Em embarque'] + d.contagem['Coleta pedida'];
    const parados = (r.aguardando_mais_dias || 0) + (r.integrados_mais_dias || 0);
    const cancAtivos = d.pedidos.filter((p) => p.alerta_cancelado).length;
    const semWms = d.pedidos.filter((p) => !p.tem_wms && ['Integrado', 'Em separação', 'Em conferência', 'Separado'].includes(p.situacao)).length;
    // Fluxo do pedido em etapas (clique filtra pela situação; de novo, ou em Todos, volta a todos).
    const COR_SIT = { 'Aguardando nota': '#64748b', Integrado: '#3d6ae6', 'Em separação': '#f97316', 'Em conferência': '#8b5cf6', Separado: '#0d9488', Faturado: '#16a34a', 'Em embarque': '#16a34a', 'Coleta pedida': '#16a34a', 'Coletado / em trânsito': '#0ea5e9', Entregue: '#22a35a', Cancelado: '#dc2626' };
    const SUB = { 'Aguardando nota': r.aguardando_mais_dias ? `${num(r.aguardando_mais_dias)} há +3 dias` : 'não estão no WMS', Integrado: r.integrados_mais_dias ? `${num(r.integrados_mais_dias)} há +3 dias` : 'a separar', Separado: 'esperando a nota', Faturado: 'ainda não saíram', 'Coletado / em trânsito': 'a caminho', Entregue: 'no cliente' };
    const sits = d.situacoes.filter((x) => d.contagem[x] || x === st.situacao);
    const etapa = (nome, rot, qtd, sub, cor, i) => `<button class="mxa-aba${(st.situacao || '') === nome ? ' ativa' : ''}${nome === 'Cancelado' ? ' tem-verm' : ''}" style="--cor-et:${cor}" data-pd-sit="${esc(nome)}" title="${nome ? `Só os pedidos ${esc(nome.toLowerCase())}` : 'Todos os pedidos do período'}">
        <i class="mxa-et-n">${i}</i><span>${esc(rot)}</span><b>${num(qtd)}</b><small>${esc(sub || '')}&nbsp;</small><i class="mxa-et-barra"></i></button>`;
    const fluxo = `<div class="mxa-abas mxa-fluxo pd-fluxo">${etapa('', 'Todos', r.pedidos, `${num(r.peso, 0)} kg`, '#475569', '∑')}${sits.map((x, i) => `<span class="mxa-seta">${x === 'Cancelado' ? '' : '›'}</span>${etapa(x, x, d.contagem[x], SUB[x], COR_SIT[x] || '#3d6ae6', i + 1)}`).join('')}</div>`;
    const al = [];
    if (parados) al.push(`<a href="#" class="mxa-al ruim" data-pd-sit="${r.aguardando_mais_dias >= (r.integrados_mais_dias || 0) ? 'Aguardando nota' : 'Integrado'}"><i>⏱</i><span><b>${num(parados)}</b> parado(s) há mais de 3 dias <u>ver ›</u></span></a>`);
    if (d.sem_lib_comercial) al.push(`<a href="#" class="mxa-al medio${st.semLib ? ' on' : ''}" data-pd-semlib><i>📧</i><span><b>${num(d.sem_lib_comercial)}</b> sem liberação comercial <u>${st.semLib ? 'tirar filtro ✕' : 'filtrar ›'}</u></span></a>`);
    if (d.relib_comercial) al.push(`<a href="#" class="mxa-al${st.relib ? ' on' : ''}" data-pd-relib><i>🔁</i><span><b>${num(d.relib_comercial)}</b> com 2ª liberação <u>${st.relib ? 'tirar filtro ✕' : 'filtrar ›'}</u></span></a>`);
    if (cancAtivos) al.push(`<a href="#" class="mxa-al ruim" data-pd-sit="Cancelado"><i>🚫</i><span><b>${num(cancAtivos)}</b> cancelado(s) no ERP ainda ativo(s) no WMS <u>ver ›</u></span></a>`);
    if (semWms) al.push(`<a href="#" class="mxa-al medio" data-pd-sit="Integrado"><i>🔎</i><span><b>${num(semWms)}</b> sem dados do WMS <u>ver ›</u></span></a>`);
    const opcoesOrd = Object.keys(CHAVES).map((c) => `<option value="${esc(c)}" ${ordem?.col === c ? 'selected' : ''}>${esc(c)}</option>`).join('');
    cont.innerHTML = `<div class="mxa-cab pd-cab">
        <div class="mxa-cab-esq">
          <div class="mxa-kpis">
            <div class="mxa-coletado mxa-kpi" data-ic="📋" style="--ic:#3d6ae6"><span>Pedidos no período</span><b>${num(r.pedidos)}</b><small>${num(r.peso, 1)} kg${r.etiquetas ? ` · ${num(r.etiquetas)} etiquetas` : ''}</small></div>
            <div class="mxa-coletado mxa-kpi" data-ic="⏱" style="--ic:${parados ? '#dc2626' : '#22a35a'}"><span>Parados há +3 dias</span><b class="${parados ? 'mx-txt-ruim' : ''}">${num(parados)}</b><small>${num(r.aguardando_mais_dias || 0)} sem nota · ${num(r.integrados_mais_dias || 0)} no WMS</small></div>
            <div class="mxa-coletado mxa-kpi" data-ic="⚙" style="--ic:#f97316"><span>Separando</span><b>${num(r.em_separacao)}</b><small>${num(r.separados)} já separados</small></div>
            <div class="mxa-coletado mxa-kpi" data-ic="🧾" style="--ic:#16a34a"><span>Faturados</span><b>${num(faturados)}</b><small>ainda não saíram</small></div>
            <div class="mxa-coletado mxa-kpi" data-ic="🚚" style="--ic:#0ea5e9"><span>Em trânsito / entregues</span><b>${num(d.contagem['Coletado / em trânsito'] + d.contagem.Entregue)}</b><small>${num(d.contagem.Entregue)} entregues</small></div>
          </div>
          ${fluxo}
        </div>
        <div class="mxa-alertas${al.length ? '' : ' vazio'}"><h4>🔔 Atenção ${al.length ? `<em>${al.length}</em>` : ''}</h4>${al.join('') || '<p class="mxa-al-ok">Nada fora do normal 👍</p>'}</div>
      </div>
      <div class="pd-barra">
        <div class="pd-ordenar" title="Ordenar a lista (também dá para clicar no título de qualquer coluna)">↕ Ordenar por
          <select id="pdOrdCol" class="cte-entrada"><option value="">ordem normal</option>${opcoesOrd}</select>
          <button id="pdOrdDir" class="btn btn-secundario pd-btn" ${ordem ? '' : 'disabled'} title="Inverter (crescente / decrescente)">${ordem?.dir === 'desc' ? '▼ decrescente' : '▲ crescente'}</button></div>
        <div class="pd-acoes">
          <span class="pd-periodo" title="Período (data do pedido)"><input type="date" id="pdDe" value="${esc(d.de)}"><span>até</span><input type="date" id="pdAte" value="${esc(d.ate)}"></span>
          <span class="pd-visao" title="Planilha: cada campo numa coluna. Resumida: campos agrupados.">
            <button class="${visao === 'planilha' ? 'ativo' : ''}" data-pd-visao="planilha">▦ Planilha</button><button class="${visao === 'resumida' ? 'ativo' : ''}" data-pd-visao="resumida">☰ Resumida</button></span>
          ${pode ? '<button class="btn btn-primario pd-btn" id="pdPlanilhas" title="Timeline de pedidos do ERP e/ou planilha exportada do WMS (um ou vários arquivos; também dá para arrastar os arquivos para a tela). Cada arquivo é reconhecido pelos títulos das colunas.">⬆ Carregar planilhas</button>' : ''}
          ${pode ? '<button class="btn btn-secundario pd-btn" id="pdErpAgora" title="Lê agora a Timeline e as outras consultas direto do banco do ERP (as mesmas do Excel), sem abrir o Excel">⟳ Atualizar do ERP</button>' : ''}
          ${pode ? '<button class="btn btn-secundario pd-btn" id="pdWmsAgora" title="Procura no WMS só os pedidos da lista (período, situação e busca da tela)">⟳ Atualizar do WMS</button>' : ''}
          <button class="btn btn-secundario pd-btn" id="pdExcel" title="Todos os pedidos da lista, com todas as colunas">⬇ Excel</button>
          ${pode || admin ? `<div class="pd-mais"><button class="btn btn-secundario pd-btn" id="pdMaisBtn" title="Mais ações">⋯ Mais</button>
            <div class="pd-menu oculto" id="pdMenu">
              ${pode ? '<button id="pdLibPdf" title="E-mails de liberação do comercial impressos em PDF: a data do e-mail vira a liberação comercial dos pedidos listados nele">📧 Liberação comercial (PDF)</button>' : ''}
              ${pode ? '<button id="pdPasta" title="Pasta do servidor onde ficam a Timeline e as planilhas do WMS: o sistema carrega sozinho as novas ou alteradas">📁 Pasta das planilhas</button>' : ''}
              ${pode ? '<button id="pdWms" title="Planilha exportada do WMS (Número Pedido, Situação Wms ou Status/WMS, Data Inicial...)">⬆ Importar planilha do WMS</button>' : ''}
              ${pode ? '<button id="pdWmsTodos" class="oculto" title="Procura no WMS, um por vez, todos os pedidos dos últimos 60 dias sem dados ou não finalizados">🔎 Buscar todos sem dados no WMS</button>' : ''}
              ${pode ? '<button id="pdWmsPausar" class="oculto"></button>' : ''}
              <hr>
              ${pode ? '<button id="pdFiltroErp" title="Quais status e tipos do ERP aparecem nesta tela">🔎 Filtro de status do ERP</button>' : ''}
              ${admin ? '<button id="pdErpCfg" title="Servidor, banco, usuário e as visões do ERP (as mesmas conexões do Excel) para o Atualizar do ERP">🗄 Ligação com o ERP (banco)</button>' : ''}
              ${admin ? '<button id="pdWmsCfg" title="Endereço, usuário e senha do WMS, consulta automática e testes">⚙ Ligação com o WMS</button>' : ''}
            </div></div>` : ''}
          ${pode ? '<input type="file" id="pdLibArq" accept=".pdf,application/pdf" multiple class="oculto"><input type="file" id="pdWmsArq" accept=".xlsx,.xls,.csv,.pdf" multiple class="oculto">' : ''}
        </div>
      </div>
      ${d.fora_do_filtro ? '<div class="pd-fora-filtro">🔎 Achado fora do filtro (status do ERP e período): o pedido já mudou de status no ERP (por exemplo, faturado) ou é de antes do período. Clique no número para ver a nota, ou abra a ficha na Mesa de operação.</div>' : ''}
      <div class="pd-info"><span>${filtroTxt}</span><span id="pdErpSit"></span><span id="pdPastaSit"></span><span id="pdWmsSit"></span></div>
      <div id="pdWmsBarra" class="pd-wms-barra oculto"></div>
      <div id="pdWmsRes" style="font-size:12.5px; margin-top:6px;"></div>
      ${tabelaPedidos(d)}`;
    ligar(st, desenharPedidos);
    ajustarRolagem();
    cont.querySelectorAll('[data-pd-ord]').forEach((t) => t.addEventListener('click', () => {
      const c = t.dataset.pdOrd; ordem = ordem?.col !== c ? { col: c, dir: 'asc' } : ordem.dir === 'asc' ? { col: c, dir: 'desc' } : null; salvarOrdem(); desenharPedidos().catch(erro);
    }));
    $('pdOrdCol')?.addEventListener('change', (e) => { ordem = e.target.value ? { col: e.target.value, dir: 'asc' } : null; salvarOrdem(); desenharPedidos().catch(erro); });
    $('pdOrdDir')?.addEventListener('click', () => { if (!ordem) return; ordem = { ...ordem, dir: ordem.dir === 'desc' ? 'asc' : 'desc' }; salvarOrdem(); desenharPedidos().catch(erro); });
    const menu = $('pdMenu');
    $('pdMaisBtn')?.addEventListener('click', (e) => { e.stopPropagation(); menu.classList.toggle('oculto'); });
    menu?.addEventListener('click', () => menu.classList.add('oculto'));
    if (!window.__pdMenuFora) { window.__pdMenuFora = true; document.addEventListener('click', (e) => { if (!e.target.closest('.pd-mais')) $('pdMenu')?.classList.add('oculto'); }); }
    // Clique na linha: fica destacada (como na lista do ERP), para não se perder ao rolar para o lado.
    cont.querySelectorAll('table.pd-compacta tbody tr').forEach((tr) => tr.addEventListener('click', (e) => {
      if (e.target.closest('a, button, input')) return;
      cont.querySelectorAll('table.pd-compacta tr.pd-selecionada').forEach((x) => x.classList.remove('pd-selecionada'));
      tr.classList.add('pd-selecionada');
    }));
    cont.querySelectorAll('[data-pd-wmsbuscar]').forEach((a) => a.addEventListener('click', async (e) => {
      e.preventDefault(); a.textContent = 'buscando...';
      try {
        const r2 = await apiFetch('/api/wms/consultar-carga', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ carga: a.dataset.pdWmsbuscar }) });
        const j = await r2.json().catch(() => ({}));
        if (!r2.ok) throw new Error(j.erro || 'Erro ao buscar no WMS.');
        if (!j.achou) { a.replaceWith(Object.assign(document.createElement('small'), { textContent: ' não está no WMS', title: j.msg })); return; }
        await desenharPedidos();
      } catch (err) { a.textContent = '🔎 buscar'; erro(err); }
    }));
    cont.querySelectorAll('[data-pd-visao]').forEach((b) => b.addEventListener('click', () => { visao = b.dataset.pdVisao; try { localStorage.setItem('nexofretePedidosVisao', visao); } catch (e) { /* sem armazenamento */ } desenharPedidos().catch(erro); }));
    ['pdDe', 'pdAte'].forEach((id) => $(id).addEventListener('change', () => { st.de = $('pdDe').value; st.ate = $('pdAte').value; desenharPedidos().catch(erro); }));
    $('pdExcel').addEventListener('click', () => {
      window.exportarExcel?.(`pedidos-${d.de}-a-${d.ate}`, [{ nome: 'Pedidos', colunas: ['Número Pedido', 'CNPJ', 'Cliente', 'Nome Curto', 'Pedido Mercus', 'Liberação Erp', 'Liberação comercial', 'Liberações comerciais', 'Última liberação comercial', 'Peso (kg)', 'Cubagem (m³)',
        'Situação Wms', 'Data Inicial Wms', 'Expedição Wms', 'Qtd. Etiquetas', 'Data/Imp. Etq', 'Usuário (imprimiu)', 'Separador', 'Início da Separação', 'Final da Separação', 'Conferente', 'Início Conferência', 'Fim Conferência', 'Cancelado Wms', 'Nota Fiscal', 'Data de Emissão',
        'Situação', 'Observações', 'Destino', 'Transportadora', 'CT-e', 'Nº Expedição WMS', 'Data Final (WMS)'],
      linhas: ultimaLista.map((p) => [p.pedido, cnpjF(p.cnpj), p.cliente || '', p.nome_curto || '', p.pedido_cliente || '', dh(p.liberado_em || p.data_pedido).replace('—', ''), dh(p.lib_comercial).replace('—', ''), p.lib_comercial_qtd || '', p.lib_comercial_qtd > 1 ? dh(p.lib_comercial_ultima) : '', p.peso, p.cubagem,
        p.status_wms || '', dhDia(p.data_inicial).replace('—', ''), p.expedicao || '', p.qtd_etiquetas, dh(p.etiquetas_em).replace('—', ''), p.usuario || '', p.separador || '', dh(p.sep_inicio).replace('—', ''),
        dh(p.sep_fim).replace('—', ''), p.conferente || '', dhDia(p.conf_inicio).replace('—', ''), dh(p.conf_fim).replace('—', ''), p.cancelado_wms ? 'S' : (p.tem_wms ? 'N' : ''), p.nf || '', p.emissao_nf ? dia(p.emissao_nf) : '', p.situacao, p.obs || '', p.destino || '', p.transportadora || '', p.numero_cte || '',
        p.exp_wms || '', dh(p.exp_fim).replace('—', '')])}]).catch(erro);
    });
    $('pdWmsCfg')?.addEventListener('click', () => abrirWms().catch(erro));
    $('pdPasta')?.addEventListener('click', () => abrirPasta().catch(erro));
    $('pdErpCfg')?.addEventListener('click', () => abrirErp().catch(erro));
    $('pdErpAgora')?.addEventListener('click', () => atualizarErp().catch(erro));
    // Situação da ligação com o banco do ERP (última leitura).
    if (pode) apiFetch('/api/pedidos/erp-banco').then((x) => x.json()).then((c) => {
      const el = $('pdErpSit'); if (!el || !c?.configurado) return;
      el.innerHTML = `ERP: ${c.ultima_em ? `lido ${dh(c.ultima_em)} ${c.ultima_status === 'erro' ? '<span style="color:var(--vermelho);">✗</span>' : '<span style="color:var(--verde);">✓</span>'}` : 'ainda não lido'}${c.ativo ? ` · automático a cada ${c.intervalo_min} min` : ''}`;
      el.title = `${c.ultima_por ? `por ${c.ultima_por}\n` : ''}${c.ultima_mensagem || ''}`;
    }).catch(() => {});
    // Situação da pasta das planilhas.
    if (pode) apiFetch('/api/pedidos/pasta').then((x) => x.json()).then((p) => {
      const el = $('pdPastaSit'); if (!el || !p) return;
      if (!p.ativo) { el.innerHTML = p.caminho ? '<span title="Marque Ligada em ⋯ Mais › Pasta das planilhas para o Nexofrete carregar sozinho">Pasta: <span style="color:var(--vermelho);">● desligada</span> (só com Verificar agora)</span>' : ''; return; }
      el.innerHTML = `Pasta: <span style="color:var(--verde);" title="${p.vigiando ? 'Carrega sozinha cerca de 30 s depois que uma planilha é salva' : 'Lida no intervalo configurado'}">● ligada${p.vigiando ? ' (carrega ao salvar)' : ''}</span>${p.ultima_em ? ` · lida ${dh(p.ultima_em)} ${p.ultima_status === 'erro' ? '<span style="color:var(--vermelho);">✗</span>' : '<span style="color:var(--verde);">✓</span>'}` : ''}`;
      el.title = `${p.caminho} (a cada ${p.intervalo_min} min)${p.ultima_mensagem ? `\n${p.ultima_mensagem}` : ''}`;
    }).catch(() => {});
    $('pdFiltroErp')?.addEventListener('click', (e) => { e.preventDefault(); filtroErp(d.filtro_erp || {}).catch(erro); });
    // Situação da consulta ao WMS e o "Atualizar do WMS".
    apiFetch('/api/wms/situacao').then((x) => x.json()).then((w) => {
      const el = $('pdWmsSit'); if (!el) return;
      if (!w?.configurado) { el.innerHTML = `WMS: não configurado${usuario?.perfil === 'admin' ? ' (⋯ Mais › Ligação com o WMS)' : ''}`; return; }
      el.innerHTML = `WMS: ${w.ativo ? '<span style="color:var(--verde);">● ligado</span>' : '<span style="color:var(--vermelho);">● pausado</span>'}`
        + (w.ultima_consulta_em ? ` · última consulta ${dh(w.ultima_consulta_em)} ${w.ultima_consulta_ok ? '<span style="color:var(--verde);">✓</span>' : `<span style="color:var(--vermelho);" title="${esc(w.ultima_consulta_msg || '')}">✗ falhou</span>`}` : '')
        + (w.busca?.rodando ? ' · <span style="color:var(--azul-texto);">⏳ atualizando (barra abaixo)</span>' : '');
      if (w.busca?.rodando) barraWms(w.busca); else if (w.consulta) barraAuto(w.consulta);
      el.title = w.ativo ? `Consulta automática a cada ${w.intervalo_min} min, das ${w.hora_inicio}h às ${w.hora_fim}h` : 'O Nexofrete não consulta o WMS enquanto estiver pausado';
      const bp = $('pdWmsPausar');
      if (bp) { bp.classList.remove('oculto'); bp.textContent = w.ativo ? 'Pausar integração com o WMS' : '▶ Retomar integração com o WMS'; bp.classList.toggle('perigo', !!w.ativo); }
      if (w.ativo && !w.busca?.rodando) $('pdWmsTodos')?.classList.remove('oculto');
      // Busca completa em andamento: acompanha e redesenha a lista quando terminar.
      // Só o texto do andamento é atualizado (a lista não pisca nem perde a rolagem); no fim, a lista é redesenhada.
      const acompanhar = () => { clearTimeout(window.__pdWmsBusca); window.__pdWmsBusca = setTimeout(async () => {
        if (!document.getElementById('pdWmsBarra')) return;
        const x = await apiFetch('/api/wms/situacao').then((y) => y.json()).catch(() => null);
        if (!x) { acompanhar(); return; }
        if (x.busca?.rodando) { barraWms(x.busca); acompanhar(); return; }
        if (x.consulta) { barraAuto(x.consulta); acompanhar(); return; }
        // Terminou: a barra fica cheia com o resultado por uns segundos e a lista é redesenhada.
        if (x.busca) barraWms(x.busca, x.ultima_consulta_msg);
        setTimeout(() => desenharPedidos().catch(() => null), 4000);
      }, 2000); };
      if (w.busca?.rodando || w.consulta) acompanhar();
      $('pdWmsTodos')?.addEventListener('click', async () => {
        if (!await confirmar('O Nexofrete vai procurar no WMS todos os pedidos dos últimos 60 dias que estão sem dados ou não finalizados: primeiro uma busca pelo período, que traz muitos de uma vez, e depois os que faltarem, um por vez. Pode levar alguns minutos; o andamento aparece aqui e Pausar integração interrompe.', { titulo: 'Buscar todos os pedidos sem dados?', textoOk: 'Buscar' })) return;
        try {
          const r2 = await apiFetch('/api/wms/buscar-todos', { method: 'POST' });
          const j = await r2.json().catch(() => ({}));
          if (!r2.ok) throw new Error(j.erro || 'Erro ao iniciar a busca.');
          await desenharPedidos();
        } catch (err) { erro(err); }
      });
      const agora = $('pdWmsAgora');
      if (agora && !w.ativo) { agora.disabled = true; agora.title = 'A integração com o WMS está pausada'; }
      if (agora && w.busca?.rodando) { agora.disabled = true; agora.title = 'Já tem uma atualização do WMS em andamento'; }
      $('pdWmsPausar')?.addEventListener('click', async () => {
        if (w.ativo && !await confirmar('O Nexofrete para de consultar o WMS (a consulta automática e o botão Atualizar do WMS) até alguém clicar em Retomar integração.', { titulo: 'Pausar a integração com o WMS?', textoOk: 'Pausar', tipo: 'perigo' })) return;
        try {
          const r2 = await apiFetch('/api/wms/pausar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ativo: !w.ativo }) });
          const j = await r2.json().catch(() => ({}));
          if (!r2.ok) throw new Error(j.erro || 'Não consegui mudar a integração.');
          await desenharPedidos();
        } catch (err) { erro(err); }
      });
    }).catch(() => null);
    // "Atualizar do WMS": só os pedidos que estão na lista (período, situação e busca da tela), em segundo plano.
    $('pdWmsAgora')?.addEventListener('click', async (e) => {
      const b = e.currentTarget;   // guardado antes de esperar a confirmação (depois o evento já não aponta para o botão)
      const nums = [...new Set(ultimaLista.map((p) => String(p.pedido || '')).filter((x) => /^\d+$/.test(x)))];
      if (!nums.length) { mostrarAlerta('Nenhum pedido na lista para atualizar.', { tipo: 'aviso' }); return; }
      const min = Math.max(1, Math.round(nums.length * 0.8 / 60));
      if (!await confirmar(`Procurar no WMS os ${nums.length.toLocaleString('pt-BR')} pedido(s) da lista (${dia(d.de)} a ${dia(d.ate)}${st.situacao ? `, ${st.situacao}` : ''}${st.busca ? `, "${st.busca}"` : ''}): status, quem imprimiu e o separador. Primeiro uma busca pelo período traz muitos de uma vez; os que faltarem são procurados um por vez, e os já finalizados no WMS ou procurados há menos de 15 minutos ficam de fora. Leva até ${min} min; o andamento e o tempo que falta aparecem na linha do WMS.`,
        { titulo: 'Atualizar estes pedidos do WMS?', textoOk: 'Atualizar' })) return;
      b.disabled = true;
      try {
        const r2 = await apiFetch('/api/wms/atualizar-pedidos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pedidos: nums }) });
        const j = await r2.json().catch(() => ({}));
        if (!r2.ok) throw new Error(j.erro || 'Erro ao atualizar do WMS.');
        await desenharPedidos();
      } catch (err) { erro(err); b.disabled = false; }
    });
    $('pdLibPdf')?.addEventListener('click', () => $('pdLibArq').click());
    $('pdLibArq')?.addEventListener('change', async (e) => {
      const arqs = [...e.target.files]; if (!arqs.length) return;
      const res = $('pdWmsRes'); res.textContent = `Lendo ${arqs.length} e-mail(s) de liberação...`;
      const fd = new FormData(); arqs.forEach((a) => fd.append('arquivos', a));
      try {
        const r2 = await apiFetch('/api/pedidos/liberacao-comercial/pdf', { method: 'POST', body: fd });
        const j = await r2.json().catch(() => ({}));
        if (!r2.ok) throw new Error(j.erro || 'Erro ao ler os PDFs.');
        await desenharPedidos();
        $('pdWmsRes').innerHTML = (j.resultados || []).map((x) => (x.erro ? `<span style="color:var(--vermelho);">✗ ${esc(x.arquivo)}: ${esc(x.erro)}</span>`
          : `<span style="color:var(--verde);">✓</span> ${esc(x.arquivo || 'e-mail')}: liberação de <b>${esc(dh(x.data))}</b>${x.de ? ` (${esc(x.de.replace(/\s*-\s*Comercial.*$/i, ''))})` : ''}: ${num(x.pedidos)} pedido(s), ${num(x.gravados)} gravado(s)`
            + `${x.ja_mais_antigos ? `, ${num(x.ja_mais_antigos)} já tinham liberação igual ou mais antiga` : ''}${x.manuais ? `, ${num(x.manuais)} com data manual (mantida)` : ''}`)).join('<br>');
      } catch (err) { res.innerHTML = `<span style="color:var(--vermelho);">${esc(err.message)}</span>`; } finally { e.target.value = ''; }
    });
    cont.querySelectorAll('[data-pd-obs]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); editarObs(a.dataset.pdObs, a.dataset.valor).catch(erro); }));
    cont.querySelectorAll('[data-pd-libcom]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); editarLibCom(a.dataset.pdLibcom, a.dataset.valor).catch(erro); }));
    $('pdWms')?.addEventListener('click', () => $('pdWmsArq').click());
    $('pdPlanilhas')?.addEventListener('click', () => $('pdWmsArq').click());
    $('pdWmsArq')?.addEventListener('change', (e) => { const arqs = [...e.target.files]; e.target.value = ''; carregarPlanilhas(arqs).catch(erro); });
  }

  // "Carregar planilhas": Timeline de pedidos do ERP e/ou planilha do WMS, um ou vários arquivos (botão ou arrastando para a tela).
  const NOMES_WMS = { status: 'Situação Wms', data_inicial: 'Data Inicial Wms', usuario: 'Usuário', etiquetas_impressas_em: 'Data/Imp. Etq', qtd_etiquetas: 'Qtd. Etiquetas', separacao_inicio: 'Início da Separação',
    separacao_fim: 'Final da Separação', cancelado: 'Cancelado Wms', liberacao: 'Liberação Erp', expedicao: 'Expedição Wms', conferente: 'Conferente', conferencia_inicio: 'Início Conferência', conferencia_fim: 'Fim Conferência' };
  async function carregarPlanilhas(arqs) {
    arqs = arqs.filter((a) => /\.(xlsx|xls|csv|pdf)$/i.test(a.name));
    if (!arqs.length) { mostrarAlerta('Escolha planilhas .xlsx, .xls ou .csv (ou o PDF do e-mail de liberação).', { tipo: 'erro' }); return; }
    const res = $('pdWmsRes');
    if (res) res.textContent = `Lendo ${arqs.length > 1 ? `${arqs.length} planilhas` : 'a planilha'}...`;
    const fd = new FormData(); arqs.slice(0, 10).forEach((a) => fd.append('arquivos', a));
    const r2 = await apiFetch('/api/pedidos/planilhas', { method: 'POST', body: fd });
    const j = await r2.json().catch(() => ({}));
    if (!r2.ok) { if (res) res.innerHTML = `<span style="color:var(--vermelho);">${esc(j.erro || 'Erro ao carregar as planilhas.')}</span>`; return; }
    await desenharPedidos();
    const linhas = (j.resultados || []).map((x) => {
      if (x.erro) return `<span style="color:var(--vermelho);">✕ <b>${esc(x.arquivo)}</b>: ${esc(x.erro)}</span>`;
      const partes = [];
      if (x.lib) partes.push(`Liberação comercial: ${num(x.lib.pedidos)} pedido(s)${x.lib.novas ? `, <b>${num(x.lib.novas)} liberado(s) de novo</b>` : ''}`);
      if (x.erp) partes.push(`ERP: ${num(x.erp.total)} linha(s), ${num(x.erp.criados)} criado(s), ${num(x.erp.atualizados)} atualizado(s)${x.erp.aguardando ? `, ${num(x.erp.aguardando)} aguardando a nota` : ''}${x.erp.sem_mudanca ? `, ${num(x.erp.sem_mudanca)} sem mudança` : ''}${x.erp.erros ? `, ${num(x.erp.erros)} erro(s)` : ''}`);
      if (x.wms) {
        const inv = Object.entries(x.wms.invalidos || {}).map(([c, n]) => `${NOMES_WMS[c] || c}: ${num(n)}`);
        partes.push(`WMS: ${num(x.wms.pedidos)} pedido(s) gravados (colunas: ${(x.wms.colunas || []).map((c) => esc(c.coluna)).join(', ')})${inv.length ? ` <span style="color:var(--vermelho);">· valores fora do tipo (ficaram vazios): ${esc(inv.join(' · '))}</span>` : ''}`);
      }
      if (x.itens) partes.push(`Itens dos pedidos: ${num(x.itens.pedidos)} pedido(s), ${num(x.itens.itens)} item(ns) (tela Pedidos por referência)`);
      if (x.ant) partes.push(`Antecipados: ${num(x.ant.antecipados)} pedido(s)${x.ant.novos ? `, <b>${num(x.ant.novos)} novo(s)</b> (tela Antecipados)` : ''}`);
      return `<span style="color:var(--verde);">✓</span> <b>${esc(x.arquivo)}</b> — ${partes.join(' · ')}`;
    });
    const r3 = $('pdWmsRes'); if (r3) r3.innerHTML = linhas.join('<br>');
  }
  // Arrastar as planilhas para a tela Pedidos.
  cont.addEventListener('dragover', (e) => { if (aba !== 'pedidos' || !podeImportar() || ![...(e.dataTransfer?.types || [])].includes('Files')) return; e.preventDefault(); cont.classList.add('pd-soltar'); });
  cont.addEventListener('dragleave', (e) => { if (!cont.contains(e.relatedTarget)) cont.classList.remove('pd-soltar'); });
  cont.addEventListener('drop', (e) => {
    cont.classList.remove('pd-soltar');
    if (aba !== 'pedidos' || !podeImportar() || !e.dataTransfer?.files?.length) return;
    e.preventDefault(); carregarPlanilhas([...e.dataTransfer.files]).catch(erro);
  });

  // ---------- Pasta das planilhas (src/pedidosPasta.js): o servidor carrega sozinho as planilhas novas ou alteradas ----------
  async function abrirPasta() {
    const pedir = async (c, op = {}) => { const r = await apiFetch(`/api/pedidos${c}`, op); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || 'Erro na pasta das planilhas.'); return j; };
    const json = (b) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
    const c = await pedir('/pasta');
    const w = await apiFetch('/api/wms/situacao').then((x) => x.json()).catch(() => null);
    const admin = usuario?.perfil === 'admin';
    let m = $('modalPdPasta');
    if (!m) {
      m = document.createElement('div'); m.className = 'modal-overlay'; m.id = 'modalPdPasta';
      m.innerHTML = '<div class="painel modal-card" style="width:100%; max-width:640px; max-height:94vh; overflow-y:auto; padding:22px 24px;" id="pdPastaModal"></div>';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-pp-fechar]')) m.classList.add('oculto'); });
    }
    m.classList.remove('oculto');
    const dis = admin ? '' : ' disabled';
    $('pdPastaModal').innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;"><h3 style="margin:0;">📁 Pasta das planilhas</h3><span style="cursor:pointer; font-size:18px;" data-pp-fechar>✕</span></div>
      <p style="font-size:12.5px; color:var(--texto-fraco); margin-top:0;">Salve na pasta a <b>Timeline de pedidos</b> (ERP) e os relatórios do WMS (<b>Acompanhamento da Separação</b> e <b>Dados de Expedição</b>, em CSV ou Excel).
        Assim que uma planilha é <b>salva</b> na pasta (ou chega um PDF), o Nexofrete a carrega sozinho, cerca de 30 segundos depois (o tempo do arquivo terminar de gravar); além disso, olha a pasta no intervalo escolhido, como garantia. Só lê as <b>novas ou salvas por cima</b> e não move nem apaga os arquivos.
        A pasta é do <b>servidor</b> do Nexofrete (ou uma pasta da rede que o servidor enxerga).</p>
      <label style="display:block; font-size:13px;">Caminho da pasta no servidor<input style="display:block; width:100%; margin-top:3px;" id="ppCaminho" value="${esc(c.caminho || '')}" placeholder="C:\\Planilhas\\Pedidos  ou  \\\\servidor\\compartilhada\\Pedidos"${dis}></label>
      <div style="display:flex; gap:14px; align-items:center; flex-wrap:wrap; margin-top:8px; font-size:13px;">
        <label>Olhar a pasta a cada <input type="number" id="ppIntervalo" min="2" max="240" value="${esc(c.intervalo_min || 10)}" style="width:70px;"${dis}> min</label>
        <label><input type="checkbox" id="ppAtivo" ${c.ativo ? 'checked' : ''}${dis}> Ligada</label></div>
      ${w?.configurado ? `<label style="display:block; font-size:13px; margin-top:8px;"><input type="checkbox" id="ppPausarWms" ${w.ativo ? 'checked' : ''}${w.ativo ? '' : ' disabled'}> ${w.ativo ? 'Pausar a consulta automática ao WMS (com a pasta ela não é mais necessária)' : 'A consulta automática ao WMS está pausada.'}</label>` : ''}
      ${admin ? '' : '<p style="font-size:12px; color:var(--texto-fraco);">Só o administrador muda a pasta e o intervalo.</p>'}
      <p style="font-size:12px; color:var(--texto-fraco); margin:8px 0 0;">${c.excel_ultima ? `Atualização automática do Excel (Atualizar Tudo): <b>${esc(c.excel_ultima)}</b>` : 'A Timeline busca os dados do ERP pelo "Atualizar Tudo" do Excel? Para o Windows fazer isso sozinho (abrir, atualizar, salvar), rode <b>ferramentas\\instalar-atualizacao-planilha.bat</b> no computador que tem o Excel.'}</p>
      ${c.caminho && !c.ativo ? '<p style="font-size:12.5px; color:var(--vermelho); margin:8px 0 0;">⚠ A pasta está <b>desligada</b>: o Nexofrete só lê quando alguém clica em Verificar agora. Marque <b>Ligada</b> e clique em Salvar para ele carregar sozinho, logo que a planilha for salva.</p>' : ''}
      <div style="margin-top:10px; padding:8px 10px; background:var(--bg-elevado); border-radius:8px; font-size:12.5px;" id="ppUltima">${c.ultima_em ? `Última leitura: <b>${dh(c.ultima_em)}</b> ${c.ultima_status === 'erro' ? '<span style="color:var(--vermelho);">✗</span>' : '<span style="color:var(--verde);">✓</span>'}<br>${esc(c.ultima_mensagem || '').split(' | ').join('<br>')}` : 'A pasta ainda não foi lida.'}</div>
      <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap; margin-top:14px;">
        <button class="btn btn-secundario" id="ppTodos" style="width:auto;" title="Carrega de novo todas as planilhas da pasta, mesmo as que não mudaram">Carregar tudo de novo</button>
        <button class="btn btn-secundario" id="ppVerificar" style="width:auto;">Verificar agora</button>
        ${admin ? '<button class="btn btn-primario" id="ppSalvar" style="width:auto;">Salvar</button>' : ''}</div>`;
    // Barra de andamento: arquivo i de n e, dentro dele, as linhas já gravadas (a Timeline do ERP é a mais demorada).
    const barra = (a) => {
      const pArq = a.n ? (a.i - 1 + (a.total ? Math.min(1, a.feitas / a.total) : 0.5)) / a.n : 0;
      const pct = Math.max(3, Math.min(100, Math.round(pArq * 100)));
      const seg = Math.round((Date.now() - (a.inicio || Date.now())) / 1000);
      return `<div class="pp-barra"><div style="width:${pct}%;"></div></div>
        <div style="display:flex; justify-content:space-between; gap:10px; margin-top:4px;"><span>${a.n ? `Arquivo <b>${a.i}</b> de <b>${a.n}</b>: ${esc(a.arquivo || '')}` : esc(a.etapa || 'Lendo a pasta')}</span><span>${pct}% · ${seg}s</span></div>
        ${a.n ? `<div style="color:var(--texto-fraco);">${esc(a.etapa || '')}${a.total ? ` — ${num(a.feitas)} de ${num(a.total)} linhas` : ''}</div>` : ''}`;
    };
    const rodar = async (todos) => {
      $('ppUltima').innerHTML = barra({ etapa: 'Lendo a pasta', inicio: Date.now() });
      ['ppVerificar', 'ppTodos'].forEach((id) => { if ($(id)) $(id).disabled = true; });
      const t = setInterval(async () => {
        try { const a = await pedir('/pasta/andamento'); if (a.rodando && $('ppUltima')) $('ppUltima').innerHTML = barra(a); } catch (e) { /* segue esperando */ }
      }, 700);
      try {
        const r = await pedir('/pasta/verificar', json({ todos }));
        if (r.ocupado) { $('ppUltima').textContent = 'A pasta já está sendo lida; tente de novo em instantes.'; return; }
        $('ppUltima').innerHTML = esc(r.mensagem || '').split(' | ').join('<br>');
        await desenharPedidos();
      } catch (e) { $('ppUltima').innerHTML = `<span style="color:var(--vermelho);">${esc(e.message)}</span>`; } finally {
        clearInterval(t); ['ppVerificar', 'ppTodos'].forEach((id) => { if ($(id)) $(id).disabled = false; });
      }
    };
    $('ppVerificar').addEventListener('click', () => rodar(false));
    $('ppTodos').addEventListener('click', () => rodar(true));
    $('ppSalvar')?.addEventListener('click', async () => {
      try {
        await pedir('/pasta', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ caminho: $('ppCaminho').value, intervalo_min: $('ppIntervalo').value, ativo: $('ppAtivo').checked }) });
        if ($('ppPausarWms')?.checked && w?.ativo) await apiFetch('/api/wms/pausar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ativo: false }) });
        m.classList.add('oculto');
        await desenharPedidos();
        if ($('ppAtivo') && $('ppAtivo').checked) mostrarAlerta('Pasta salva. Use "Verificar agora" para carregar já, ou espere o intervalo.', { tipo: 'sucesso' });
      } catch (e) { erro(e); }
    });
  }

  // ---------- Banco do ERP (src/erpBanco.js): "Atualizar do ERP" e a ligação (servidor, banco, usuário, visões) ----------
  const pedirErp = async (c, op = {}) => { const r = await apiFetch(`/api/pedidos/erp-banco${c}`, op); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || 'Erro na ligação com o ERP.'); return j; };
  const jsonErp = (b, method = 'POST') => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  function modalErp(titulo, largura = 680) {
    let m = $('modalPdErp');
    if (!m) {
      m = document.createElement('div'); m.className = 'modal-overlay'; m.id = 'modalPdErp';
      m.innerHTML = '<div class="painel modal-card" style="width:100%; max-height:94vh; overflow-y:auto; padding:22px 24px;" id="pdErpModal"></div>';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-pe-fechar]')) m.classList.add('oculto'); });
    }
    m.classList.remove('oculto'); $('pdErpModal').style.maxWidth = `${largura}px`;
    $('pdErpModal').innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;"><h3 style="margin:0;">${titulo}</h3><span style="cursor:pointer; font-size:18px;" data-pe-fechar>✕</span></div><div id="pdErpCorpo"></div>`;
    return m;
  }
  // Atualizar do ERP: lê as visões e carrega como a planilha, com a barra de andamento.
  async function atualizarErp() {
    const c = await pedirErp('');
    if (!c.configurado) {
      if (usuario?.perfil === 'admin') { await abrirErp(); return; }
      mostrarAlerta('A ligação com o banco do ERP ainda não foi configurada. Peça ao administrador (⋯ Mais › Ligação com o ERP).', { tipo: 'erro' }); return;
    }
    modalErp('⟳ Atualizar do ERP', 620);
    const corpo = $('pdErpCorpo');
    const barra = (a) => {
      const p = a.n ? (a.i - 1 + (a.total ? Math.min(1, a.feitas / a.total) : 0.4)) / a.n : 0.05;
      const pct = Math.max(3, Math.min(100, Math.round(p * 100))); const seg = Math.round((Date.now() - (a.inicio || Date.now())) / 1000);
      return `<div class="pp-barra"><div style="width:${pct}%;"></div></div><div style="display:flex; justify-content:space-between; gap:10px; margin-top:4px; font-size:12.5px;">
        <span>${a.n ? `Consulta <b>${a.i}</b> de <b>${a.n}</b>: ${esc(a.arquivo || '')}` : esc(a.etapa || 'Conectando')}</span><span>${pct}% · ${seg}s</span></div>
        <div style="color:var(--texto-fraco); font-size:12.5px;">${esc(a.etapa || '')}${a.total ? ` — ${num(a.feitas)} de ${num(a.total)} linhas` : ''}</div>`;
    };
    corpo.innerHTML = `<p style="font-size:12.5px; color:var(--texto-fraco); margin-top:0;">Lendo do banco do ERP: ${(c.visoes || []).map(esc).join(', ')}.</p><div id="peBarra">${barra({ etapa: 'Conectando ao banco do ERP', inicio: Date.now() })}</div>`;
    const t = setInterval(async () => { try { const a = await pedirErp('/andamento'); if (a.rodando && $('peBarra')) $('peBarra').innerHTML = barra(a); } catch (e) { /* segue */ } }, 700);
    try {
      const r = await pedirErp('/atualizar', jsonErp({}));
      if (r.ocupado) { corpo.innerHTML = '<p>Já tem uma atualização do ERP rodando; tente de novo em instantes.</p>'; return; }
      corpo.innerHTML = `<div style="font-size:13px; line-height:1.6;">${(r.resultados || []).map((x) => `<div>${x.erro ? '<span style="color:var(--vermelho);">✗</span>' : '<span style="color:var(--verde);">✓</span>'} ${esc(String(r.mensagem || '').split(' | ').find((m) => m.startsWith(x.arquivo)) || x.arquivo)}</div>`).join('')}</div>
        <div style="text-align:right; margin-top:12px;"><button class="btn btn-primario" style="width:auto;" data-pe-fechar>Ok</button></div>`;
      await desenharPedidos();
    } catch (e) { corpo.innerHTML = `<p style="color:var(--vermelho);">${esc(e.message)}</p>`; } finally { clearInterval(t); }
  }
  // Lê um arquivo .odc (conexão do Excel; costuma vir em UTF-16): servidor, banco, usuário, senha e a visão.
  async function lerOdc(arq) {
    const b = new Uint8Array(await arq.arrayBuffer());
    const utf16 = (b[0] === 0xff && b[1] === 0xfe) || b.slice(0, 200).filter((x) => x === 0).length > 40;
    const t = new TextDecoder(utf16 ? 'utf-16le' : 'utf-8').decode(b).replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    const cs = (t.match(/<odc:ConnectionString>([\s\S]*?)<\/odc:ConnectionString>/i) || [])[1] || '';
    const par = (k) => ((cs.match(new RegExp(`(?:^|;)\\s*${k}\\s*=\\s*([^;]*)`, 'i')) || [])[1] || '').trim();
    const cmd = ((t.match(/<odc:CommandText>([\s\S]*?)<\/odc:CommandText>/i) || [])[1] || '').trim();
    return { servidor: par('Data Source'), banco: par('Initial Catalog'), usuario: par('User ID'), senha: par('Password'), visao: cmd.replace(/"/g, '').split('.').slice(-2).join('.') };
  }
  async function abrirErp() {
    const c = await pedirErp('');
    modalErp('🗄 Ligação com o ERP (banco)', 720);
    const corpo = $('pdErpCorpo');
    corpo.innerHTML = `<p style="font-size:12.5px; color:var(--texto-fraco); margin-top:0;">O <b>Atualizar do ERP</b> lê direto do banco do ERP (SQL Server) as mesmas consultas que o Excel lia pelas conexões (.odc), como a
        <b>vw_IMPO_TIMELINE_PEDIDO</b>, e carrega como se fosse a planilha (Timeline, Antecipados...). <b>Só leitura</b>: o Nexofrete só faz SELECT nas visões cadastradas.
        Use um <b>usuário do SQL Server só de leitura</b>, criado para o Nexofrete e liberado nessas visões.</p>
      <label class="btn btn-secundario" style="width:auto; display:inline-block; cursor:pointer; font-size:13px;">📄 Preencher com o arquivo .odc do Excel<input type="file" id="peOdc" accept=".odc" multiple class="oculto"></label>
      <small style="color:var(--texto-fraco); margin-left:6px;">Documentos › Minhas Fontes de Dados (pode escolher vários: cada um vira uma visão)</small>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:10px; font-size:13px;">
        <label>Servidor<input style="display:block; width:100%; margin-top:3px;" id="peServidor" value="${esc(c.servidor)}" placeholder="SERVERALTERDATA\\ALTERDATA"></label>
        <label>Banco<input style="display:block; width:100%; margin-top:3px;" id="peBanco" value="${esc(c.banco)}" placeholder="IMPORIENTE"></label>
        <label>Usuário<input style="display:block; width:100%; margin-top:3px;" id="peUsuario" value="${esc(c.usuario)}" autocomplete="off"></label>
        <label>Senha<input style="display:block; width:100%; margin-top:3px;" id="peSenha" type="password" autocomplete="new-password" placeholder="${c.tem_senha ? 'senha cadastrada (deixe em branco para manter)' : ''}"></label></div>
      <div id="peAvisoSa"></div>
      <label style="display:block; font-size:13px; margin-top:8px;">Visões (uma por linha; a Timeline é lida primeiro)<textarea id="peVisoes" rows="4" style="display:block; width:100%; margin-top:3px; font-family:monospace;" placeholder="dbo.vw_IMPO_TIMELINE_PEDIDO">${esc((c.visoes || []).join('\n'))}</textarea></label>
      <fieldset style="border:1px solid var(--borda); border-radius:8px; padding:8px 12px; margin-top:10px; font-size:13px;"><legend style="padding:0 6px;">Automático (opcional)</legend>
        <label style="display:flex; gap:6px; align-items:center;"><input type="checkbox" id="peAtivo" ${c.ativo ? 'checked' : ''} style="width:auto;"> Ler sozinho, além do botão</label>
        <div style="display:flex; gap:12px; flex-wrap:wrap; margin-top:6px;">
          <label>A cada <input type="number" id="peIntervalo" min="10" max="720" value="${c.intervalo_min}" style="width:70px;"> min</label>
          <label>das <input type="number" id="peHoraIni" min="0" max="23" value="${c.hora_inicio}" style="width:60px;"> h</label>
          <label>até <input type="number" id="peHoraFim" min="1" max="24" value="${c.hora_fim}" style="width:60px;"> h</label></div></fieldset>
      <div id="peResultado" style="margin-top:10px; padding:8px 10px; background:var(--bg-elevado); border-radius:8px; font-size:12.5px;">${c.ultima_em ? `Última leitura: <b>${dh(c.ultima_em)}</b>${c.ultima_por ? ` por ${esc(c.ultima_por)}` : ''} ${c.ultima_status === 'erro' ? '<span style="color:var(--vermelho);">✗</span>' : '<span style="color:var(--verde);">✓</span>'}<br>${esc(c.ultima_mensagem || '').split(' | ').join('<br>')}` : 'Ainda não lido.'}</div>
      <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap; margin-top:14px;">
        <button class="btn btn-secundario" id="peTestar" style="width:auto;" title="Lê as 3 primeiras linhas de cada visão e mostra as colunas; não grava nada">Testar</button>
        <button class="btn btn-secundario" id="peSalvar" style="width:auto;">Salvar</button>
        <button class="btn btn-primario" id="peSalvarAtualizar" style="width:auto;">Salvar e atualizar agora</button></div>`;
    const avisoSa = () => { $('peAvisoSa').innerHTML = /^sa$/i.test($('peUsuario').value.trim()) ? '<p style="font-size:12.5px; color:var(--texto-fraco); margin:8px 0 0;">🔒 <b>SA</b> é o administrador do SQL Server (pode tudo no banco). Funciona com segurança: o Nexofrete só lê (SELECT) e cada leitura roda numa transação que é sempre desfeita no fim, então nada é gravado nem apagado no banco do ERP. Se puder, peça ao TI um usuário <b>só de leitura</b> e troque aqui.</p>' : ''; };
    $('peUsuario').addEventListener('input', avisoSa); avisoSa();
    const dados = () => ({ servidor: $('peServidor').value, banco: $('peBanco').value, usuario: $('peUsuario').value, senha: $('peSenha').value, visoes: $('peVisoes').value,
      ativo: $('peAtivo').checked, intervalo_min: $('peIntervalo').value, hora_inicio: $('peHoraIni').value, hora_fim: $('peHoraFim').value });
    $('peOdc').addEventListener('change', async (e) => {
      try {
        const lidos = await Promise.all([...e.target.files].map(lerOdc));
        const o = lidos.find((x) => x.servidor) || {};
        if (o.servidor) $('peServidor').value = o.servidor;
        if (o.banco) $('peBanco').value = o.banco;
        if (o.usuario) $('peUsuario').value = o.usuario;
        if (o.senha) $('peSenha').value = o.senha;
        const vs = new Set($('peVisoes').value.split('\n').map((x) => x.trim()).filter(Boolean));
        lidos.forEach((x) => { if (x.visao) vs.add(x.visao); });
        $('peVisoes').value = [...vs].join('\n'); avisoSa();
        $('peResultado').innerHTML = `Preenchido com ${lidos.length} arquivo(s) .odc. Confira e clique em <b>Testar</b>.`;
      } catch (x) { erro(x); } finally { e.target.value = ''; }
    });
    $('peTestar').addEventListener('click', async () => {
      $('peResultado').textContent = 'Testando a ligação com o banco do ERP…';
      try {
        const r = await pedirErp('/testar', jsonErp(dados()));
        $('peResultado').innerHTML = `<span style="color:var(--verde);">✓ Conectou</span> em ${(r.ms / 1000).toFixed(1)} s.<br>${r.visoes.map((v) => `<b>${esc(v.visao)}</b>: ${v.linhas_teste ? `${v.colunas.length} colunas · vira <b>${esc(v.tipo || 'não reconhecida (faltam as colunas esperadas)')}</b>` : 'sem linhas'}<br><small style="color:var(--texto-fraco);">${esc(v.colunas.slice(0, 18).join(', '))}${v.colunas.length > 18 ? '…' : ''}</small>`).join('<br>')}`;
      } catch (x) { $('peResultado').innerHTML = `<span style="color:var(--vermelho);">✗ ${esc(x.message)}</span>`; }
    });
    const salvar = async () => { await pedirErp('', jsonErp(dados(), 'PUT')); };
    $('peSalvar').addEventListener('click', async () => { try { await salvar(); $('modalPdErp').classList.add('oculto'); await desenharPedidos(); } catch (x) { erro(x); } });
    $('peSalvarAtualizar').addEventListener('click', async () => { try { await salvar(); await atualizarErp(); } catch (x) { erro(x); } });
  }

  // ---------- Ligação com o WMS (administrador): cadastro e diagnóstico da conexão (src/wms.js) ----------
  async function abrirWms() {
    const pedir = async (c, op = {}) => { const r = await apiFetch(`/api/wms${c}`, op); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || 'Erro na ligação com o WMS.'); return j; };
    const c = await pedir('/config');
    let m = $('modalWms');
    if (!m) {
      m = document.createElement('div'); m.className = 'modal-overlay'; m.id = 'modalWms';
      m.innerHTML = '<div class="painel modal-card" style="width:100%; max-width:760px; max-height:94vh; overflow-y:auto; padding:22px 24px;" id="wmsModal"></div>';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-wms-fechar]')) m.classList.add('oculto'); });
    }
    m.classList.remove('oculto');
    $('wmsModal').innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;"><h3 style="margin:0;">⚙ Ligação com o WMS</h3><span style="cursor:pointer; font-size:18px;" data-wms-fechar>✕</span></div>
      <p style="font-size:12.5px; color:var(--texto-fraco); margin-top:0;">O Nexofrete consulta o WMS sozinho (só leitura), a partir do servidor (o WMS fica na rede da empresa), e preenche status, expedição, conferência,
        placa e motorista dos pedidos (Carga = pedido do ERP). Use um <b>usuário só de consulta</b>, criado para o Nexofrete.</p>
      <label style="display:block; font-size:13px;">Endereço do WMS<input style="display:block; width:100%; margin-top:3px;" id="wmsUrl" value="${esc(c.url || '')}" placeholder="http://10.150.15.66/auth/login"></label>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
        <label style="display:block; font-size:13px; margin-top:8px;">Usuário<input style="display:block; width:100%; margin-top:3px;" id="wmsUsuario" value="${esc(c.usuario || '')}" autocomplete="off"></label>
        <label style="display:block; font-size:13px; margin-top:8px;">Senha<input style="display:block; width:100%; margin-top:3px;" id="wmsSenha" type="password" autocomplete="new-password" placeholder="${c.tem_senha ? 'senha cadastrada (deixe em branco para manter)' : ''}"></label></div>
      <label style="display:block; font-size:13px; margin-top:8px;">Endereço da tela Expedição Mercadorias <small style="color:var(--texto-fraco);">(no navegador, abra a tela, busque uma Carga e copie o endereço da barra)</small>
        <input style="display:block; width:100%; margin-top:3px;" id="wmsTela" value="${esc(c.url_expedicao || '')}" placeholder="http://10.150.15.66/..."></label>
      <fieldset style="border:1px solid var(--borda); border-radius:8px; padding:10px 12px; margin-top:12px;"><legend style="font-size:13px; padding:0 6px;">Consulta automática</legend>
        <label style="font-size:13px; display:flex; gap:6px; align-items:center;"><input type="checkbox" id="wmsAtivo" ${c.ativo ? 'checked' : ''} style="width:auto;"> Ligada (pausar desmarca na hora)</label>
        <div style="display:grid; grid-template-columns:repeat(5, 1fr); gap:10px; margin-top:6px; font-size:13px;">
          <label>A cada<select id="wmsIntervalo" style="display:block; width:100%; margin-top:3px;">${[30, 60, 120, 240].map((m) => `<option value="${m}" ${Number(c.intervalo_min || 60) === m ? 'selected' : ''}>${m < 60 ? `${m} min` : `${m / 60} h`}</option>`).join('')}</select></label>
          <label>Das (hora)<input id="wmsHoraIni" type="number" min="0" max="23" value="${c.hora_inicio ?? 7}" style="display:block; width:100%; margin-top:3px;"></label>
          <label>Até (hora)<input id="wmsHoraFim" type="number" min="1" max="24" value="${c.hora_fim ?? 19}" style="display:block; width:100%; margin-top:3px;"></label>
          <label>Dias para trás<input id="wmsDias" type="number" min="1" max="31" value="${c.dias ?? 7}" style="display:block; width:100%; margin-top:3px;"></label>
          <label title="Depois da busca por período, quantos pedidos procurar pela Carga em cada rodada (os sem dados do WMS ou não finalizados)">Por carga (máx.)<input id="wmsPorCarga" type="number" min="0" max="200" value="${c.por_carga_max ?? 40}" style="display:block; width:100%; margin-top:3px;"></label></div>
        <p style="font-size:12px; color:var(--texto-fraco); margin:6px 0 0;">Uma busca por período (Data Inicial da expedição) na tela Expedição Mercadorias e, depois, os pedidos que ela não trouxe (sem dados do WMS ou não finalizados) procurados pela Carga, um por vez, até o máximo por rodada. Depois de uma falha, espera o dobro do intervalo.
          ${c.ultima_consulta_em ? `Última consulta: ${dh(c.ultima_consulta_em)} — ${c.ultima_consulta_ok ? 'ok' : 'falhou'}: ${esc(c.ultima_consulta_msg || '')}` : ''}</p>
        <button class="btn btn-secundario" id="wmsConsultar" style="width:auto; margin-top:8px;">⟳ Salvar e consultar agora</button></fieldset>
      <p style="font-size:12px; color:var(--texto-fraco);">A senha é guardada criptografada e não aparece de novo para ninguém.${c.ultimo_teste_em ? ` Último teste: ${dh(String(c.ultimo_teste_em).replace('T', ' '))} — ${c.ultimo_teste_ok ? 'respondeu' : 'falhou'}.` : ''}</p>
      <div style="display:flex; gap:8px; flex-wrap:wrap;"><button class="btn btn-primario" id="wmsSalvar" style="width:auto;">Salvar</button>
        <button class="btn btn-secundario" id="wmsTestar" style="width:auto;">🔌 Salvar e testar conexão</button>
        <button class="btn btn-secundario" id="wmsTestarTela" style="width:auto;" title="Faz o login no WMS e abre a tela Expedição Mercadorias">🔐 Testar login e tela de expedição</button></div>
      <div style="display:flex; gap:8px; align-items:center; margin-top:8px; flex-wrap:wrap; font-size:13px;">Testar a OS da expedição nº
        <input id="wmsOsExp" placeholder="83383" style="width:110px;"><button class="btn btn-secundario" id="wmsTestarOs" style="width:auto;" title="Abre a OS da expedição no WMS e mostra quem imprimiu as etiquetas e quando">🏷 Testar OS (quem imprimiu)</button>
        <button class="btn btn-secundario" id="wmsTestarSep" style="width:auto;" title="Busca a expedição na tela Definir Equipe de Separação (apontamento) e mostra o separador e as datas">👷 Testar separador</button></div>
      <div id="wmsRes" style="margin-top:12px;"></div>`;
    const salvar = () => pedir('/config', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: $('wmsUrl').value, usuario: $('wmsUsuario').value, senha: $('wmsSenha').value, url_expedicao: $('wmsTela').value,
      ativo: $('wmsAtivo').checked, intervalo_min: $('wmsIntervalo').value, hora_inicio: $('wmsHoraIni').value, hora_fim: $('wmsHoraFim').value, dias: $('wmsDias').value, por_carga_max: $('wmsPorCarga').value }) });
    $('wmsSalvar').addEventListener('click', async () => { try { await salvar(); $('wmsSenha').value = ''; mostrarAlerta('Ligação com o WMS salva.', { tipo: 'sucesso' }); } catch (e) { erro(e); } });
    const testarCom = (caminho, msgOk, msgErro) => async () => {
      const res = $('wmsRes'); res.innerHTML = '<p style="font-size:13px;">Testando a partir do servidor...</p>';
      try {
        await salvar(); $('wmsSenha').value = '';
        const t = await pedir(caminho, { method: 'POST' });
        res.innerHTML = `<p style="font-size:13px;">${t.ok ? `<span style="color:var(--verde);">✓ ${msgOk}</span>` : `<span style="color:var(--vermelho);">✗ ${msgErro}</span>`}
          Copie o diagnóstico abaixo e envie para quem está montando a integração (ele não tem senha nem dados).</p>
          <textarea id="wmsDiag" readonly style="width:100%; height:260px; font-family:monospace; font-size:11.5px;">${esc(t.texto)}</textarea>
          <button class="btn btn-secundario" id="wmsCopiar" style="width:auto; margin-top:6px;">📋 Copiar diagnóstico</button>`;
        $('wmsCopiar').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('wmsDiag').value); mostrarAlerta('Diagnóstico copiado.', { tipo: 'sucesso' }); } catch (e) { $('wmsDiag').select(); document.execCommand('copy'); } });
      } catch (e) { res.innerHTML = `<p style="color:var(--vermelho); font-size:13px;">${esc(e.message)}</p>`; }
    };
    $('wmsTestar').addEventListener('click', testarCom('/testar', 'O servidor alcançou o WMS.', 'O servidor não conseguiu abrir a página do WMS.'));
    $('wmsTestarTela').addEventListener('click', testarCom('/testar-tela', 'Login feito e tela de expedição aberta.', 'Não consegui abrir a tela de expedição.'));
    $('wmsTestarOs').addEventListener('click', async () => {
      const res = $('wmsRes'); res.innerHTML = '<p style="font-size:13px;">Abrindo a OS no WMS...</p>';
      try {
        await salvar(); $('wmsSenha').value = '';
        const t = await pedir('/testar-os', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expedicao: $('wmsOsExp').value }) });
        res.innerHTML = `<p style="font-size:13px;">${t.ok ? `<span style="color:var(--verde);">✓ Quem imprimiu: <b>${esc(t.os.usuario)}</b> em ${esc(dh(t.os.impresso_em))}</span>` : '<span style="color:var(--vermelho);">✗ Não achei quem imprimiu na OS.</span>'} Copie e envie o diagnóstico se algo estiver errado.</p>
          <textarea readonly style="width:100%; height:180px; font-family:monospace; font-size:11.5px;">${esc(t.texto)}</textarea>`;
      } catch (e) { res.innerHTML = `<p style="color:var(--vermelho); font-size:13px;">${esc(e.message)}</p>`; }
    });
    $('wmsTestarSep').addEventListener('click', async () => {
      const res = $('wmsRes'); res.innerHTML = '<p style="font-size:13px;">Buscando a separação no WMS...</p>';
      try {
        await salvar(); $('wmsSenha').value = '';
        const t = await pedir('/testar-separacao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expedicao: $('wmsOsExp').value }) });
        res.innerHTML = `<p style="font-size:13px;">${t.ok ? `<span style="color:var(--verde);">✓ Separador: <b>${esc(t.separacao.separador || '?')}</b> · ${esc(dh(t.separacao.sep_inicio))} → ${esc(dh(t.separacao.sep_fim))}</span>` : '<span style="color:var(--vermelho);">✗ Não achei a separação desta expedição.</span>'} Copie e envie o diagnóstico se algo estiver errado.</p>
          <textarea readonly style="width:100%; height:150px; font-family:monospace; font-size:11.5px;">${esc(t.texto)}</textarea>`;
      } catch (e) { res.innerHTML = `<p style="color:var(--vermelho); font-size:13px;">${esc(e.message)}</p>`; }
    });
    $('wmsConsultar').addEventListener('click', async () => {
      const res = $('wmsRes'); res.innerHTML = '<p style="font-size:13px;">Consultando o WMS a partir do servidor...</p>';
      try {
        await salvar(); $('wmsSenha').value = '';
        const t = await pedir('/consultar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ teste: true }) });
        res.innerHTML = `<p style="font-size:13px;"><span style="color:var(--verde);">✓</span> ${esc(t.msg)}</p>`;
        desenharPedidos().catch(() => null);
      } catch (e) { res.innerHTML = `<p style="color:var(--vermelho); font-size:13px;">${esc(e.message)}</p>`; }
    });
  }

  // ---------- Pré-notas: a tabela cabe na tela (colunas juntadas), título fixo, selo colorido, ficha ao lado, Colunas e Compacta ----------
  const PN_COLS = [
    ['pedido', 'Pedido'], ['datas', 'Datas'], ['cliente', 'Cliente / destino'], ['valor', 'Valor'], ['vol', 'Vol. / peso'], ['nfe', 'NF-e'], ['dias', 'Dias'], ['situacao', 'Situação'],
  ];
  const lsPn = (k, v) => { try { if (v === undefined) return localStorage.getItem(`nexofretePrenotas.${k}`); localStorage.setItem(`nexofretePrenotas.${k}`, v); } catch (e) { /* sem armazenamento */ } return null; };
  const pnOcultas = () => { try { return new Set(JSON.parse(lsPn('ocultas') || '[]')); } catch (e) { return new Set(); } };
  const PN_COR = { 'A faturar': 'ambar', 'Parada sem faturar': 'vermelho', 'NF sem XML': 'azul', 'Faturada, confere': 'verde', 'Faturada, mudou': 'laranja', 'Cancelada no ERP': 'cinza' };
  const pnSelo = (s) => `<span class="pn-st pn-st-${PN_COR[s] || 'cinza'}">${esc(s || '—')}</span>`;
  const pnChave = (p) => String(p.id ? `nf${p.id}` : `pd${p.pedido}`);
  let pnLista = []; let pnSel = null; let pnMenuAberto = false; let pnResumo = ''; let pnChips = '';
  const pnDifValor = (p) => p.faturada && p.valor_nf != null && p.valor != null && Math.abs(p.valor_nf - p.valor) > 0.01;
  const PN_CEL = {
    pedido: (p) => `<b>${esc(p.pedido || '—')}</b>${p.pedido_cliente ? `<small>cliente ${esc(p.pedido_cliente)}</small>` : ''}`,
    datas: (p) => `${dia(p.data_pedido)}<small>recebida ${p.recebida_em ? esc(dia(p.recebida_em).slice(0, 5)) : '—'}</small>`,
    cliente: (p) => `<span class="pn-cli" title="${esc(p.cliente || '')}">${esc(p.cliente || '—')}</span><small>${esc([p.destino, p.transportadora].filter(Boolean).join(' · ') || '—')}</small>`,
    valor: (p) => `${p.valor == null ? '—' : num(p.valor, 2)}${pnDifValor(p) ? `<small>NF ${num(p.valor_nf, 2)}</small>` : ''}`,
    vol: (p) => `${p.volumes == null ? '—' : `${num(p.volumes)} vol.`}${p.peso ? `<small>${num(p.peso, 1)} kg</small>` : ''}`,
    nfe: (p) => (p.id ? `<a href="#" data-pd-nota="${p.id}">${esc(p.numero_nf)}</a><small>${dia(p.emissao_nf)}</small>` : esc(p.numero_nf || '—')),
    dias: (p) => (p.dias == null ? '—' : num(p.dias)),
    situacao: (p) => `${pnSelo(p.situacao)}${p.divergencias?.length ? `<small>mudou: ${esc(p.divergencias.join(', '))}</small>` : ''}`,
  };
  const PN_NUM = new Set(['valor', 'vol', 'dias']);
  function pnFicha(p) {
    const lin = (r, v) => `<div class="pn-f-l"><span>${r}</span><b>${v}</b></div>`;
    return `<div class="pn-f-cab"><div><h3>Pré-nota ${esc(p.pedido || '—')}</h3><small>${esc(p.cliente || '—')}</small></div><button type="button" class="pn-f-x" data-pn-fechar title="Fechar (Esc)">✕</button></div>
      <div class="pn-f-dica">↑ ↓ trocam · Esc fecha</div>
      ${lin('Situação', pnSelo(p.situacao))}
      ${p.divergencias?.length ? lin('Mudou na nota', esc(p.divergencias.join(', '))) : ''}
      ${p.pedido_cliente ? lin('Pedido do cliente', esc(p.pedido_cliente)) : ''}
      ${lin('Destino', esc(p.destino || '—'))}${lin('Transportadora', esc(p.transportadora || '—'))}
      ${lin('Valor', `${moeda(p.valor)}${pnDifValor(p) ? ` <small>(NF ${moeda(p.valor_nf)})</small>` : ''}`)}
      ${lin('Volumes / peso', `${p.volumes == null ? '—' : `${num(p.volumes)} vol.`}${p.peso ? ` · ${num(p.peso, 1)} kg` : ''}`)}
      ${p.cubagem ? lin('Cubagem', `${num(p.cubagem, 3)} m³`) : ''}${p.cif_fob ? lin('Frete', esc(p.cif_fob)) : ''}
      ${lin('Pedido em', dia(p.data_pedido))}${lin('Recebida em', dia(p.recebida_em))}
      ${lin('NF-e', p.numero_nf ? `${esc(p.numero_nf)}${p.emissao_nf ? ` <small>${dia(p.emissao_nf)}</small>` : ''}` : '—')}
      ${lin(p.faturada ? 'Do pedido à nota' : 'Esperando há', p.dias == null ? '—' : `${num(p.dias)} dia(s)`)}
      <div class="pn-f-bts">${p.pedido && window.nexoMesa ? '<button type="button" class="btn btn-secundario" data-pn-mesa>📋 Ficha do pedido</button>' : ''}${p.id ? `<button type="button" class="btn btn-secundario" data-pd-nota="${p.id}">🧾 Ver a nota</button>` : ''}<button type="button" class="btn btn-secundario" data-pn-copiar>Copiar</button></div>`;
  }
  async function desenharPrenotas() {
    const st = estado.prenotas;
    const d = await pedirLista(`/pre-notas?${new URLSearchParams({ situacao: st.situacao, busca: st.busca })}`);
    if (!d) return;
    pnLista = d.prenotas.slice(0, 1000);
    if (pnSel && !pnLista.some((p) => pnChave(p) === pnSel)) pnSel = null;
    const r = d.resumo;
    const resumo = `<div class="nf-resumo">
        <div>Esperando faturamento<b>${num(r.abertas)}</b><span>${moeda(r.valor_aberto)}</span></div>
        <div class="${r.paradas ? 'ex-alerta' : ''}">Paradas sem faturar<b>${num(r.paradas)}</b><span>há mais de ${d.dias_parada} dias</span></div>
        <div>Faturadas com diferença<b>${num(r.com_diferenca)}</b><span>últimos 60 dias</span></div>
        <div>Do pedido à nota (média)<b>${r.dias_ate_faturar == null ? '—' : `${num(r.dias_ate_faturar, 1)} d`}</b><span>&nbsp;</span></div></div>`;
    pnResumo = resumo; pnChips = chips(d, st);
    pnDesenhar(st);
  }
  function pnDesenhar(st) {
    const ocultas = pnOcultas(); const cols = PN_COLS.filter(([k]) => k === 'pedido' || !ocultas.has(k));
    const compacta = lsPn('compacta') === '1';
    const rolagem = cont.querySelector('.pn-rol')?.scrollTop || 0;
    const sel = pnLista.find((p) => pnChave(p) === pnSel);
    const menu = `<div class="pd-mais pn-colunas"><button class="btn btn-secundario mx-btn" id="pnColBtn" title="Escolher as colunas da lista (fica guardado neste computador)">⚙ Colunas</button>
        <div class="pd-menu ${pnMenuAberto ? '' : 'oculto'}" id="pnColMenu">${PN_COLS.filter(([k]) => k !== 'pedido').map(([k, t]) => `<label><input type="checkbox" data-pn-col="${k}" ${ocultas.has(k) ? '' : 'checked'}> ${esc(t)}</label>`).join('')}</div></div>
      <button class="btn btn-secundario mx-btn${compacta ? ' ativo' : ''}" id="pnCompacta" title="Linhas mais baixas, para caber mais pré-notas na tela">↕ ${compacta ? 'Normal' : 'Compacta'}</button>`;
    cont.innerHTML = `${pnResumo}
      <div class="pa-topo pn-topo" style="margin-top:12px;">${pnChips}<div class="pn-topo-dir">${menu}</div></div>
      <div class="pn-wrap${sel ? ' com-ficha' : ''}">
        <div class="painel pn-lista"><div class="pn-rol"><table class="tabela pn-tab${compacta ? ' compacta' : ''}"><thead><tr>${cols.map(([k, t]) => `<th class="${PN_NUM.has(k) ? 'n' : ''}">${esc(t)}</th>`).join('')}</tr></thead><tbody>
        ${pnLista.length ? pnLista.map((p) => `<tr data-pn="${esc(pnChave(p))}" class="${pnChave(p) === pnSel ? 'pn-sel' : ''}">${cols.map(([k]) => `<td class="pn-c-${k}${PN_NUM.has(k) ? ' n' : ''}">${PN_CEL[k](p)}</td>`).join('')}</tr>`).join('')
          : `<tr><td colspan="${cols.length}" style="text-align:center; padding:22px; color:var(--texto-fraco);">Nenhuma pré-nota. Elas entram pela planilha do ERP (Importação do ERP).</td></tr>`}
        </tbody></table></div></div>
        ${sel ? `<aside class="painel pn-ficha">${pnFicha(sel)}</aside>` : ''}
      </div>
      <p style="font-size:12px; color:var(--texto-fraco);">Clique na linha para ver a pré-nota ao lado. Faturadas: "Dias" é do pedido até a nota. Esperando: "Dias" é desde o pedido (ou desde que a planilha chegou). A comparação completa está no relatório 87 (Controle operacional).</p>`;
    const rol = cont.querySelector('.pn-rol'); if (rol) rol.scrollTop = rolagem;
    ligar(st, desenharPrenotas);
    cont.querySelectorAll('tr[data-pn]').forEach((tr) => tr.addEventListener('click', (e) => { if (e.target.closest('a, button, input')) return; pnSel = pnSel === tr.dataset.pn ? null : tr.dataset.pn; pnDesenhar(st); }));
    cont.querySelector('[data-pn-fechar]')?.addEventListener('click', () => { pnSel = null; pnDesenhar(st); });
    cont.querySelector('[data-pn-mesa]')?.addEventListener('click', () => window.nexoMesa.abrirFicha(sel.pedido).catch(erro));
    cont.querySelector('[data-pn-copiar]')?.addEventListener('click', async () => {
      const t = [`Pré-nota ${sel.pedido || ''} · ${sel.cliente || ''}`, `Situação: ${sel.situacao}`, `Destino: ${sel.destino || '—'} · ${sel.transportadora || '—'}`, `Valor: ${moeda(sel.valor)} · ${num(sel.volumes)} vol.`, sel.numero_nf ? `NF-e ${sel.numero_nf}` : ''].filter(Boolean).join('\n');
      try { await navigator.clipboard.writeText(t); mostrarAlerta('Copiado.', { tipo: 'sucesso' }); } catch (e) { erro(new Error('Não consegui copiar.')); }
    });
    $('pnColBtn').addEventListener('click', (e) => { e.stopPropagation(); pnMenuAberto = !pnMenuAberto; $('pnColMenu').classList.toggle('oculto', !pnMenuAberto); });
    $('pnColMenu').addEventListener('click', (e) => e.stopPropagation());
    cont.querySelectorAll('[data-pn-col]').forEach((c) => c.addEventListener('change', () => { const o = pnOcultas(); if (c.checked) o.delete(c.dataset.pnCol); else o.add(c.dataset.pnCol); lsPn('ocultas', JSON.stringify([...o])); pnDesenhar(st); }));
    $('pnCompacta').addEventListener('click', () => { lsPn('compacta', lsPn('compacta') === '1' ? '0' : '1'); pnDesenhar(st); });
    cont.querySelector('tr.pn-sel')?.scrollIntoView({ block: 'nearest' });
  }
  document.addEventListener('click', () => { if (pnMenuAberto) { pnMenuAberto = false; $('pnColMenu')?.classList.add('oculto'); } });
  // Teclado com a ficha aberta: ↑ ↓ trocam a pré-nota, Esc fecha (fora de campos e sem outra janela por cima).
  document.addEventListener('keydown', (e) => {
    if (aba !== 'prenotas' || !pnSel || !cont.querySelector('.pn-ficha') || cont.offsetParent === null) return;
    const a = e.target; if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
    if ([...document.querySelectorAll('.modal-overlay')].some((m) => !m.classList.contains('oculto') && getComputedStyle(m).display !== 'none')) return;
    const i = pnLista.findIndex((p) => pnChave(p) === pnSel);
    if (e.key === 'Escape') { e.preventDefault(); pnSel = null; pnDesenhar(estado.prenotas); }
    else if (e.key === 'ArrowDown' && i < pnLista.length - 1) { e.preventDefault(); pnSel = pnChave(pnLista[i + 1]); pnDesenhar(estado.prenotas); }
    else if (e.key === 'ArrowUp' && i > 0) { e.preventDefault(); pnSel = pnChave(pnLista[i - 1]); pnDesenhar(estado.prenotas); }
  });
})();
