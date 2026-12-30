// =====================================================================
// Mesa de operação (408): torre de controle dos pedidos (regras em src/mesaOperacao.js, /api/mesa).
// Indicadores do dia, o fluxo em colunas com o tempo na etapa, a fila de exceções com dono (Assumir, comentar,
// Resolver), a prioridade dos pedidos e a ficha com a linha do tempo. Atualiza sozinha a cada 60 segundos;
// "Tela cheia" deixa só o painel (para um monitor na expedição).
// Usa do dashboard.js: apiFetch, mostrarAlerta, pedirTexto, usuario; abre a nota com window.abrirNotaDetalhe.
// =====================================================================
(() => {
  const nav = document.getElementById('navMesa');
  const cont = document.getElementById('mxConteudo');
  if (!nav || !cont) return;
  nav.classList.remove('oculto');
  const sec = document.getElementById('pagina-mesa-operacao');
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const num = (v, c = 0) => (v == null || v === '' ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }));
  const dia = (v) => (v ? `${String(v).slice(8, 10)}/${String(v).slice(5, 7)}` : '');
  const dh = (v) => (v ? `${dia(v)}${/ 00:00$/.test(String(v).slice(0, 16)) || String(v).length <= 10 ? '' : ` ${String(v).slice(11, 16)}`}` : '—');
  const tempo = (h) => (h == null ? '—' : h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${num(h, h < 10 ? 1 : 0)} h` : `${num(h / 24, 1)} d`);
  const erro = (e) => mostrarAlerta(e.message, { tipo: 'erro' });
  // Pedido liberado de novo pelo WMS (mais de uma Data Integração): selo laranja "🔁 2ª lib." com as datas.
  // Com mais de uma expedição (o pedido mudou de expedição no WMS), o selo lista as expedições.
  const reint = (datas, exps) => (exps && exps.length > 1
    ? ` <span class="mx-reint" title="${esc(`Liberado de novo no WMS (nova expedição):\n${exps.map((x, i) => `${i + 1}ª expedição ${x.exp}${x.em ? ` · ${x.em.slice(8, 10)}/${x.em.slice(5, 7)}/${x.em.slice(0, 4)}` : ''}${x.cancelada ? ' (cancelada)' : ''}${i === exps.length - 1 ? ' (atual)' : ''}`).join('\n')}`)}">🔁 ${exps.length}ª lib.</span>`
    : datas && datas.length > 1 ? ` <span class="mx-reint" title="${esc(`Integrado ${datas.length} vezes no WMS (liberado de novo): ${datas.map((x) => `${x.slice(8, 10)}/${x.slice(5, 7)}/${x.slice(0, 4)}`).join(', ')}`)}">🔁 ${datas.length}ª lib.</span>` : '');
  // Nome curto no cartão: primeiro e último nome ("JANSSEY DA SILVA PEREREIRA LIMA" → "JANSSEY LIMA"); vários, o primeiro e "+N".
  const curto = (nomes) => {
    const ls2 = String(nomes || '').split(',').map((t) => t.trim()).filter(Boolean);
    const um = (n) => { const p = n.split(/\s+/).filter((x) => !/^(D[AEO]S?|E)$/i.test(x)); return p.length > 1 ? `${p[0]} ${p[p.length - 1]}` : n; };
    return ls2.length ? `${um(ls2[0])}${ls2.length > 1 ? ` +${ls2.length - 1}` : ''}` : '';
  };
  const api = async (c, op = {}) => { const r = await apiFetch(`/api/mesa${c}`, op); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || 'Erro na mesa de operação.'); return j; };
  const post = (c, b) => api(c, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  const filtro = { cliente: '', transportadora: '', uf: '', so_prioridade: false, regra: '', minhas: false };
  let dados = null; let timer = null; let carregando = false; let deNovo = false;
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(`nexofreteMesa.${k}`); localStorage.setItem(`nexofreteMesa.${k}`, v); } catch (e) { /* sem armazenamento */ } return null; };
  let semFila = ls('semFila') === '1';
  // Visão: 'abas' (as 5 tarefas da mesa; padrão) ou 'fluxo' (colunas e fila de exceções).
  let modo = ls('modo') === 'fluxo' ? 'fluxo' : 'abas';
  const ABAS_IDS = ['sem_lib', 'emitir', 'sep_sem', 'sep_com', 'nao_conferiu', 'nao_faturou', 'cancelados'];
  // 'todos': o cartão Todos os pedidos (antes da aba 1), também os que já saíram da mesa (faturados, coletados, entregues).
  let abaAtual = ABAS_IDS.includes(ls('aba')) || ls('aba') === 'todos' ? ls('aba') : 'sem_lib';
  let soReint = false; let dadosAbas = null; let buscaAbas = ''; const marcados = new Set();
  // Filtro rápido (chips), vendedor, linha com o foco do teclado, aviso do que mudou e a próxima atualização automática.
  let agrupar = ['transportadora', 'cidade'].includes(ls('agrupar')) ? ls('agrupar') : ''; let tvAberta = false;
  let filtroRap = ['velhos', 'semobs', 'obsvelha', 'prio', 'novos'].includes(ls('filtro')) ? ls('filtro') : ''; let vendSel = ''; let focoPed = null; let aviso = null; let proxima = Date.now() + 60000;
  const podeEditar = () => usuario?.perfil === 'admin' || !!usuario?.pode_editar_registros;

  async function carregar({ auto = false } = {}) {
    // Já carregando (ex.: a atualização automática): a busca digitada roda logo depois, não se perde.
    if (carregando) { if (!auto) deNovo = true; return; } carregando = true;
    try {
      proxima = Date.now() + 60000;
      if (modo === 'abas') {
        const antes = dadosAbas; const chave = `${buscaAbas}|${soReint}`;
        // Busca no cartão Todos: pede só a lista (o resto da tela fica como está) — responde bem mais rápido.
        if (!auto && abaAtual === 'todos' && buscaAbas && antes) {
          const so = await api(`/abas?${new URLSearchParams({ aba: 'todos', busca: buscaAbas, reint: soReint ? '1' : '', so_lista: '1' })}`);
          if (buscaAbas && abaAtual === 'todos') { dadosAbas = { ...antes, linhas: so.linhas, todos_total: so.todos_total, _chave: chave, _aba: 'todos' }; desenharAbas(); }
          return;
        }
        const novos = await api(`/abas?${new URLSearchParams({ aba: abaAtual, busca: buscaAbas, reint: soReint ? '1' : '' })}`);
        Object.assign(novos, { _chave: chave, _aba: abaAtual });
        // Na atualização automática: avisa o que entrou e saiu de cada aba desde a leitura anterior.
        if (auto && antes && antes._chave === chave) aviso = oQueMudou(antes, novos) || aviso;
        // Abriu espaço na expedição (passou do mínimo do aviso): avisa na tela e no navegador, uma vez por abertura.
        if (antes && !antes.aviso_liberar && novos.aviso_liberar) {
          aviso = { html: `📦 <b>Abriu espaço na expedição:</b> cabem mais <b>${num(novos.pode_mandar)} vol.</b> <a href="#" data-mxa-ir="emitir">ver a aba 2</a>`, em: Date.now() };
          try { if (window.Notification?.permission === 'granted' && document.hidden) new Notification('Mesa de operação', { body: `Abriu espaço: cabem mais ${novos.pode_mandar} vol. na expedição.` }); } catch (e) { /* sem notificação */ }
        }
        dadosAbas = novos;
        desenharAbas(); if (tvAberta) desenharTv(); return;
      }
      const q = new URLSearchParams({ cliente: filtro.cliente, transportadora: filtro.transportadora, uf: filtro.uf, so_prioridade: filtro.so_prioridade ? '1' : '' });
      dados = await api(`/?${q}`);
      desenhar();
    } finally { carregando = false; if (deNovo) { deNovo = false; carregar().catch(erro); } }
  }
  // Atualiza sozinha a cada 60 s enquanto a tela está aberta (contagem "Ao vivo" no alto das abas); pausa com uma observação em
  // edição ou a ficha aberta no meio da tela (a ficha ao lado não pausa).
  function ligarTimer() {
    clearInterval(timer); proxima = Date.now() + 60000;
    timer = setInterval(() => {
      if (sec.classList.contains('oculto')) return;
      const pausa = document.hidden || !!document.querySelector('#modalMesa:not(.oculto):not(.mx-lateral)') || !!document.querySelector('.mxa-editor');
      const txt = $('mxaVivoTxt');
      if (txt) { txt.textContent = pausa ? 'Pausado enquanto você edita' : `Ao vivo · atualiza em ${Math.max(0, Math.ceil((proxima - Date.now()) / 1000))} s`; txt.parentElement.classList.toggle('pausa', pausa); }
      if (pausa) { proxima = Math.max(proxima, Date.now() + 5000); return; }
      if (Date.now() >= proxima) carregar({ auto: true }).catch(() => {});
    }, 1000);
  }
  // O que mudou entre duas leituras: na aba aberta, pelos pedidos; nas outras, pelo total.
  function oQueMudou(a, b) {
    const partes = [];
    b.abas.forEach((x, i) => {
      const y = a.abas.find((z) => z.id === x.id); if (!y) return;
      let ent; let sai;
      if (x.id === b._aba && a._aba === b._aba) {
        const va = new Set(a.linhas.map((l) => String(l.pedido))); const vb = new Set(b.linhas.map((l) => String(l.pedido)));
        ent = [...vb].filter((p) => !va.has(p)).length; sai = [...va].filter((p) => !vb.has(p)).length;
      } else { ent = Math.max(0, x.total - y.total); sai = Math.max(0, y.total - x.total); }
      const ir = `<a href="#" data-mxa-ir="${x.id}" title="${esc(x.nome)}">aba ${i + 1}</a>`;
      if (ent) partes.push(`<b>${ent}</b> ${ent > 1 ? 'novos' : 'novo'} na ${ir}`);
      if (sai) partes.push(`<b>${sai}</b> ${sai > 1 ? 'saíram' : 'saiu'} da ${ir}`);
    });
    return partes.length ? { html: partes.join(' · '), em: Date.now() } : null;
  }
  nav.addEventListener('click', () => { carregar().catch(erro); ligarTimer(); });

  function desenhar() {
    const d = dados; const k = d.indicadores; const fp = k.fora_do_prazo || {};
    const foraTotal = Object.values(fp).reduce((t, x) => t + x, 0);
    const foco = document.activeElement?.id;
    cont.innerHTML = `
      <div class="mx-barra">
        <input id="mxCli" class="cte-entrada" placeholder="Cliente ou nº do pedido" value="${esc(filtro.cliente)}">
        <input id="mxTransp" class="cte-entrada" placeholder="Transportadora" value="${esc(filtro.transportadora)}">
        <input id="mxUf" class="cte-entrada" placeholder="UF" maxlength="2" style="width:60px;" value="${esc(filtro.uf)}">
        <label class="mx-check"><input type="checkbox" id="mxPrio" ${filtro.so_prioridade ? 'checked' : ''}> ⚡ Só prioritários</label>
        <span class="mx-hora" title="Atualiza sozinha a cada 60 segundos">Atualizado às ${esc(d.agora.slice(11, 16))}</span>
        <button class="btn btn-secundario mx-btn" id="mxAtualizar">⟳ Atualizar</button>
        <button class="btn btn-secundario mx-btn" id="mxModoAbas" title="Volta para as abas: emitir, não separou, não conferiu, não faturou e cancelados">☰ Ver as abas</button>
        <button class="btn btn-secundario mx-btn" id="mxFila" title="Esconde ou mostra a fila de exceções, para ver mais colunas">${semFila ? '▤ Mostrar a fila' : '▥ Esconder a fila'}</button>
        <button class="btn btn-secundario mx-btn" id="mxTela" title="Só o painel, em tela cheia (para um monitor). Esc sai.">⛶ Tela cheia</button>
      </div>
      <div class="mx-kpis">
        <div><span>Liberados hoje</span><b>${num(k.liberados_hoje)}</b></div>
        <div><span>Separados hoje</span><b>${num(k.separados_hoje)}</b></div>
        <div><span>Faturados hoje</span><b>${num(k.faturados_hoje)}</b></div>
        <div><span>Coletados hoje</span><b>${num(k.coletados_hoje)}</b></div>
        <div><span>Entregues hoje</span><b>${num(k.entregues_hoje)}</b></div>
        <div class="${foraTotal ? 'mx-ruim' : 'mx-bom'}" title="Fora do prazo nas etapas: ${esc(['liberado', 'integrado', 'separacao', 'conferencia', 'separado', 'faturado'].filter((c) => fp[c]).map((c) => `${{ liberado: 'fora do WMS', integrado: 'integrado', separacao: 'separação', conferencia: 'conferência', separado: 'sem nota', faturado: 'sem coleta' }[c]} ${fp[c]}`).join(', '))}"><span>Fora do prazo</span><b>${num(foraTotal)}</b><small>${['liberado', 'integrado', 'separacao', 'conferencia', 'separado', 'faturado'].filter((c) => fp[c]).map((c) => `${{ liberado: 'fora do WMS', integrado: 'integrado', separacao: 'separação', conferencia: 'conferência', separado: 'sem nota', faturado: 'sem coleta' }[c]} ${fp[c]}`).join(' · ') || 'tudo no prazo'}</small></div>
        <div title="Pedidos ainda sem nota fiscal"><span>Em aberto</span><b>${num(k.em_aberto)}</b><small>${num(k.peso_em_aberto)} kg</small></div>
        <div class="${k.dias_de_fila > 1 ? 'mx-ruim' : ''}" title="Pedidos a separar ÷ média de separados por dia nos últimos 7 dias"><span>Fila de separação</span><b>${k.dias_de_fila == null ? '—' : `${num(k.dias_de_fila, 1)} d`}</b><small>${num(k.a_separar)} a separar · ${num(k.separados_por_dia, 1)}/dia</small></div>
        <div class="${k.risco_entrega ? 'mx-ruim' : ''}" title="Em trânsito e já passou da previsão de entrega"><span>Entregas atrasadas</span><b>${num(k.risco_entrega)}</b><small>em trânsito, passou da previsão</small></div>
      </div>
      ${painelVolumes(k.volumes)}
      <div class="mx-grade${semFila ? ' mx-sem-fila' : ''}">
        <div class="mx-fluxo">${d.colunas.map(coluna).join('')}</div>
        ${semFila ? '' : `<div class="mx-excecoes painel">${excecoes()}</div>`}
      </div>`;
    if (foco && $(foco)) { const el = $(foco); el.focus(); if (el.setSelectionRange && el.value) el.setSelectionRange(el.value.length, el.value.length); }
    ligar();
  }

  // Volumes da expedição (etiquetas, uma por caixa): a etiqueta é impressa quando o pedido entra em separação; os volumes ficam
  // "na expedição" até a separação/conferência terminar. Pode mandar = capacidade − na expedição.
  function painelVolumes(v) {
    if (!v) return '';
    const pode = v.pode_mandar; const cap = v.capacidade;
    const pct = cap ? Math.max(0, Math.min(100, Math.round((v.em_andamento / cap) * 100))) : 0;
    const cor = cap == null ? '' : pode <= 0 ? 'ruim' : pode < cap * 0.25 ? 'medio' : 'bom';
    const podeEditar = usuario?.perfil === 'admin' || usuario?.pode_editar_registros;
    return `<div class="mx-vols">
      <div class="mx-vols-tit">📦 Volumes da expedição <small>(etiquetas · 1 por caixa)</small></div>
      <div><span>Etiquetas impressas hoje</span><b>${num(v.impressos_hoje)}</b><small>${num(v.impressos_hoje_pedidos)} pedido(s) entraram em separação</small></div>
      <div><span>Na expedição agora</span><b>${num(v.em_andamento)}</b><small>${num(v.em_andamento_pedidos)} pedido(s) em separação/conferência${v.sem_volume ? ` · ${v.sem_volume} sem volume` : ''}</small></div>
      <div><span>Separados hoje</span><b>${num(v.separados_hoje)}</b><small>volumes que terminaram</small></div>
      <div><span>Aguardando impressão</span><b>${num(v.aguardando_impressao)}</b><small>liberados e integrados</small></div>
      <div${v.capacidade_do_dia ? ' class="mx-cap-dia"' : ''} title="${esc(v.capacidade_do_dia ? `Capacidade só de hoje${v.capacidade_motivo ? `: ${v.capacidade_motivo}` : ''} (padrão ${v.capacidade_padrao ?? '—'})` : 'Capacidade padrão (vale nos dias sem uma capacidade própria)')}"><span>Capacidade de hoje ${podeEditar ? '<a href="#" id="mxCap" title="Mudar a capacidade (padrão, hoje e amanhã)">⚙</a>' : ''}</span><b>${cap == null ? '—' : num(cap)}</b><small>${cap == null ? (podeEditar ? 'clique em ⚙ para informar' : 'não informada') : v.capacidade_do_dia ? `só hoje${v.capacidade_motivo ? ` · ${esc(v.capacidade_motivo)}` : ''}` : 'padrão'}</small></div>
      <div class="mx-pode ${cor}"><span>Pode mandar para a expedição</span><b>${cap == null ? '—' : pode <= 0 ? 'Cheia' : `${num(pode)} vol.`}</b>
        ${cap == null ? '<small>informe a capacidade</small>' : `<div class="mx-pode-barra"><div style="width:${pct}%;"></div></div><small>${pct}% ocupada${pode < 0 ? ` · ${num(-pode)} acima da capacidade` : ''}</small>`}</div>
    </div>`;
  }

  // Capacidade: a padrão e, nos dias diferentes (muito recebimento = menos separação), a de hoje e a de amanhã.
  async function editarCapacidade(v = dados?.indicadores?.volumes || {}) {
    let m = $('modalMxCap');
    if (!m) {
      m = document.createElement('div'); m.className = 'modal-overlay'; m.id = 'modalMxCap';
      m.innerHTML = '<div class="painel modal-card" style="width:100%; max-width:470px; padding:22px 24px;" id="mxCapCard"></div>';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-cap-fechar]')) m.classList.add('oculto'); });
    }
    m.classList.remove('oculto');
    const hoje = String(dados?.agora || dadosAbas?.agora || new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })).slice(0, 10); const am = new Date(`${hoje}T12:00:00Z`); am.setUTCDate(am.getUTCDate() + 1); const amanha = am.toISOString().slice(0, 10);
    const campo = (id, rot, valor, motivo, ph) => `<div style="display:grid; grid-template-columns: 1fr 110px; gap:8px; align-items:end; margin-top:10px;">
        <label style="font-size:13px;">${rot}${motivo !== undefined ? `<input id="${id}Mot" placeholder="Motivo (ex.: muito recebimento)" value="${esc(motivo || '')}" style="display:block; width:100%; margin-top:3px;">` : ''}</label>
        <input id="${id}" type="number" min="0" placeholder="${ph}" value="${valor ?? ''}" style="width:100%;"></div>`;
    $('mxCapCard').innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center;"><h3 style="margin:0;">Capacidade da expedição</h3><span style="cursor:pointer; font-size:18px;" data-cap-fechar>✕</span></div>
      <p style="font-size:12.5px; color:var(--texto-fraco); margin:6px 0 0;">Quantos volumes (etiquetas) a expedição aguenta em separação e conferência ao mesmo tempo. A <b>padrão</b> vale todos os dias;
        num dia diferente (ex.: muito recebimento, menos gente na separação), informe a de <b>hoje</b> ou a de <b>amanhã</b>. Deixe o dia vazio para voltar à padrão.</p>
      ${campo('capPad', '<b>Padrão</b>', v.capacidade_padrao, undefined, 'volumes')}
      ${campo('capHoje', `<b>Só hoje</b> (${dia(hoje)})`, v.capacidade_do_dia ? v.capacidade : null, v.capacidade_motivo, 'padrão')}
      ${campo('capAm', `<b>Só amanhã</b> (${dia(amanha)})`, v.capacidade_amanha, undefined, 'padrão')}
      <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:14px;"><button class="btn btn-secundario" data-cap-fechar style="width:auto;">Cancelar</button><button class="btn btn-primario" id="capSalvar" style="width:auto;">Salvar</button></div>`;
    $('capSalvar').addEventListener('click', async () => {
      try {
        await api('/capacidade', { method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ padrao: $('capPad').value, hoje: $('capHoje').value, hoje_motivo: $('capHojeMot').value, amanha: $('capAm').value }) });
        m.classList.add('oculto'); await carregar();
      } catch (e) { erro(e); }
    });
  }

  // ---------- Visão em abas: as 5 tarefas da mesa (src/mesaAbas.js) ----------
  const COR_ETAPA = { sem_lib: '#64748b', emitir: '#3d6ae6', sep_sem: '#f97316', sep_com: '#8b5cf6', nao_conferiu: '#0d9488', nao_faturou: '#16a34a', cancelados: '#dc2626' };
  const NOME_CURTO = { sem_lib: 'Sem e-mail comercial', emitir: 'Liberados p/ emitir', sep_sem: 'Separação s/ separador', sep_com: 'Separação c/ separador', nao_conferiu: 'Em conferência', nao_faturou: 'Aguardando nota', cancelados: 'Cancelados' };
  const COLS = {
    todos: ['Pedido', 'Cliente', 'Volumes', 'Valor', 'Etapa', 'Data do pedido', 'Nota fiscal', 'Transportadora', 'Observação', ''],
    sem_lib: ['Pedido', 'Cliente', 'Volumes', 'Valor', 'No WMS há', 'Situação no WMS', 'Observação', ''],
    emitir: ['Pedido', 'Cliente', 'Volumes', 'Valor', 'Acumulado', 'Liberado há', 'Status', 'Observação', ''],
    sep_sem: ['Pedido', 'Cliente', 'Volumes', 'Valor', 'Lib. comercial', 'Etiquetas impressas', 'Em separação há', 'Observação', ''],
    sep_com: ['Pedido', 'Cliente', 'Volumes', 'Valor', 'Lib. comercial', 'Etiquetas impressas', 'Separando há', 'Separador', 'Observação', ''],
    nao_conferiu: ['Pedido', 'Cliente', 'Volumes', 'Valor', 'Etapa', 'Parado há', 'Separador', 'Conferente', 'Observação', ''],
    nao_faturou: ['Pedido', 'Cliente', 'Volumes', 'Valor', 'Etapa', 'Finalizado há', 'NF no ERP', 'Observação', ''],
    cancelados: ['Pedido', 'Cliente', 'Volumes', 'Valor', 'Cancelado no', 'Situação no WMS', 'Emitido por', 'Observação', ''],
  };
  // Ordenar pelo título da coluna: 1º clique crescente, 2º decrescente, 3º volta à ordem da aba. Lembrada por aba (neste navegador).
  const CHAVE_ORD = (c) => ({ Pedido: (l) => Number(l.pedido) || l.pedido, Cliente: (l) => l.cliente_completo || l.cliente, Volumes: (l) => l.volumes, Valor: (l) => l.valor, Acumulado: (l) => l.acumulado,
    'Lib. comercial': (l) => l.lib_comercial, 'Etiquetas impressas': (l) => l.etq_em, 'Situação no WMS': (l) => l.status_wms, Separador: (l) => l.separador, Conferente: (l) => l.conferente,
    Etapa: (l) => l.etapa, 'NF no ERP': (l) => Number(l.nf) || l.nf, 'Nota fiscal': (l) => Number(l.nf) || l.nf, 'Data do pedido': (l) => l.data_pedido, Transportadora: (l) => l.transportadora, 'Cancelado no': (l) => l.onde, 'Emitido por': (l) => l.emitido?.usuario_nome, Observação: (l) => l.obs,
  }[c] || (/ há$/.test(c) ? (l) => l.horas : null));
  const lerOrdem = (aba) => { try { return JSON.parse(ls(`ordem.${aba}`) || 'null'); } catch (e) { return null; } };
  function ordenar(linhas, ord) {
    const k = ord && CHAVE_ORD(ord.col); if (!k) return linhas;
    const vazio = (v) => v == null || v === '';
    return [...linhas].sort((a, b) => {
      const x = k(a); const y = k(b);
      if (vazio(x) || vazio(y)) return vazio(x) - vazio(y); // vazios sempre no fim
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR', { numeric: true, sensitivity: 'base' });
      return ord.dir === 'desc' ? -r : r;
    });
  }
  const DICA = {
    todos: 'Todos os pedidos, também os que já saíram da mesa (faturados, coletados, entregues), com a etapa de cada um. Sem busca: os últimos 30 dias. Com busca: qualquer data, por pedido, Mercus, cliente, CNPJ, NF, cidade, transportadora ou a chave da nota (o leitor de código de barras também). Clique na etapa para ir à aba; na NF, para ver a nota.',
    sem_lib: 'Integrados no WMS (ou liberados ainda fora dele) que não vieram em nenhum e-mail de liberação do comercial: cobre o comercial e anote na observação.',
    emitir: 'Integrados com a liberação do comercial, prontos para emitir as etiquetas, na ordem: prioritários, agendados e os mais antigos. Os volumes contam na capacidade quando o pedido entra em separação no WMS. Os já emitidos (Emiti) ficam no fim.',
    sep_sem: 'Em separação no WMS e ninguém deu entrada na separação ainda (sem separador no apontamento): veja quem vai separar e aponte no WMS.',
    sep_com: 'Em separação com o separador apontado, do que está há mais tempo separando para o mais recente.',
    nao_conferiu: 'Em conferência no WMS, e os separados que ainda não começaram a conferência, do mais parado para o menos parado.',
    nao_faturou: 'Finalizados (conferidos) no WMS e ainda sem nota fiscal, do mais antigo para o mais novo. Use "Copiar lista para o faturamento" para cobrar o setor.',
    cancelados: 'Pedidos cancelados que já tinham as etiquetas emitidas ou estavam no WMS: verifique as etiquetas e a separação.',
  };
  // Filtros rápidos (um clique) sobre a lista já carregada da aba; o vendedor (NmCurto dos Antecipados ou a Timeline do ERP).
  const diasObs = (l) => (l.obs_em ? Math.floor((Date.now() - new Date(String(l.obs_em).replace(' ', 'T')).getTime()) / 86400000) : null);
  const FILTROS = {
    velhos: ['⚠ Mais de 7 dias', (l) => (l.horas || 0) > 168],
    semobs: ['📝 Sem observação', (l) => !l.obs],
    obsvelha: ['🕘 Obs. antiga (3+ dias)', (l) => !!l.obs && diasObs(l) >= OBS_VELHA],
    prio: ['⚡ Prioritários', (l) => l.prioridade != null],
    novos: ['🆕 Entraram hoje', (l) => !!l.entrou_em],
  };
  // NOVO: entrou nesta aba há menos de 1 hora (mesa_vistos), pela hora do servidor (a do navegador pode estar em outro fuso).
  const minutosEntre = (a, b) => (Date.parse(`${String(b).replace(' ', 'T')}Z`) - Date.parse(`${String(a).replace(' ', 'T')}Z`)) / 60000;
  const novo = (l) => !!l.entrou_em && !!dadosAbas?.agora && minutosEntre(l.entrou_em, dadosAbas.agora) < 60;
  const linhasVisiveis = (linhas) => linhas.filter((l) => (!filtroRap || !FILTROS[filtroRap] || FILTROS[filtroRap][1](l)) && (!vendSel || l.vendedor === vendSel));
  // Cartão Todos (no começo do fluxo): o total de pendentes nas abas; aberto, quantos pedidos a lista trouxe.
  const cartaoTodos = (d) => `<button class="mxa-aba mxa-todos${abaAtual === 'todos' ? ' ativa' : ''}" style="--cor-et:#0ea5e9" data-mxa-aba="todos" title="Todos os pedidos, também os já faturados, coletados e entregues: a busca procura em qualquer data (pedido, NF, chave da nota, cliente). Tecla 0.">
      <i class="mxa-et-n">≡</i><span>Todos os pedidos</span><b>${abaAtual === 'todos' && d.todos_total != null ? num(d.todos_total) : num(d.pendentes_total || 0)}</b>
      <small>${abaAtual === 'todos' ? (buscaAbas ? 'achados (qualquer data)' : 'últimos 30 dias') : 'pendentes · + faturados'}</small><i class="mxa-et-barra"></i></button><span class="mxa-seta mxa-seta-todos"></span>`;
  function desenharAbas() {
    const ord = lerOrdem(abaAtual);
    const d = { ...dadosAbas, linhas: ordenar(dadosAbas.linhas, ord) }; const pode = d.pode_mandar; const cap = d.capacidade;
    const vis = linhasVisiveis(d.linhas);
    const cor = cap == null ? '' : pode <= 0 ? 'ruim' : pode < cap * 0.25 ? 'medio' : 'bom';
    const foco = document.activeElement?.id;
    // Guarda a rolagem da lista (e da página) para não voltar ao primeiro pedido a cada marcação ou atualização (só na mesma aba).
    const mesmaAba = cont.dataset.mxaAba === abaAtual;
    const rolLista = mesmaAba ? cont.querySelector('.mxa-lista .nf-rolagem')?.scrollTop || 0 : 0;
    const rolPag = { x: window.scrollX, y: window.scrollY };
    // Valor só aparece quando a planilha do ERP traz (VALOR_FATURADO).
    const temValor = d.linhas.some((l) => l.valor);
    const cols = COLS[abaAtual].filter((c) => temValor || c !== 'Valor');
    const ncol = cols.length + 1;
    const lim = d.limites?.[abaAtual] || 0;
    // Selos de 2ª liberação: roxo = e-mail do comercial; laranja 🔁 = nova Data Integração no WMS.
    const relibEmail = (l) => (l.liberacoes > 1 ? ` <span class="pd-relib" title="${esc(`Liberado ${l.liberacoes} vezes pelo comercial (e-mail): ${(l.liberacoes_lista || []).map((x, i) => `${i + 1}ª ${dh(x.em)}`).join(', ')}`)}">${l.liberacoes}ª lib.</span>` : '');
    // Cliente pelo nome completo; o nome curto (NM_CURTO, às vezes o grupo/rede) embaixo, só quando for diferente; e o vendedor.
    const cliCel = (l) => `${esc(l.cliente || '—')}${l.nome_curto && !String(l.cliente || '').toUpperCase().includes(String(l.nome_curto).toUpperCase()) ? `<br><small class="mxa-curto" title="Nome curto (NM_CURTO) na Timeline do ERP">${esc(l.nome_curto)}</small>` : ''}${l.vendedor ? `<br><small class="mxa-curto" title="Vendedor (NmCurto da planilha Pedidos Antecipados ou a Timeline do ERP)">vend. ${esc(l.vendedor)}</small>` : ''}`;
    const ped = (l) => `<a href="#" data-mx-ped="${esc(l.pedido)}"><b>${l.prioridade != null ? '⚡ ' : ''}${esc(l.pedido)}</b></a>${novo(l) ? ` <span class="mxa-novo-selo" title="Entrou nesta aba hoje às ${esc(String(l.entrou_em).slice(11, 16))}">NOVO</span>` : ''}${relibEmail(l)}${reint(l.integracoes, l.expedicoes)}${l.mercus ? `<br><small class="mxa-curto" title="Pedido do Mercus (PEDIDO_CLIENTE da Timeline do ERP)">Mercus ${esc(l.mercus)}</small>` : ''}`;
    // Observação: clicar edita (quem edita registros); embaixo, a data, a hora e quem gravou (vermelha se parada há OBS_VELHA dias);
    // 🕘 N abre o histórico. Sem observação: as 3 primeiras frases da aba gravam com um clique.
    // Status da linha (aba 2): selo colorido.
    const selo = (l) => (l.emitido ? '<span class="mxa-st st-emit">Emitido</span>' : l.bloqueio ? '<span class="mxa-st st-bloq">Bloqueado</span>'
      : l.prioridade != null ? '<span class="mxa-st st-prio">Prioritário</span>' : l.agenda ? '<span class="mxa-st st-ag">Agendado</span>'
        : !l.lib_comercial && abaAtual !== 'emitir' ? '' : '<span class="mxa-st st-lib">Liberado</span>');
    const rapidas = (d.motivos?.[abaAtual] || []).slice(0, 3);
    const obs = (l) => {
      const dias = diasObs(l);
      const velha = dias != null && dias >= OBS_VELHA;
      return `<div class="mxa-obsc${podeEditar() ? ' editavel' : ''}" data-mxa-obs="${esc(l.pedido)}" title="${podeEditar() ? 'Clique para editar a observação (tecla O)' : esc(l.obs || '')}">
        ${l.obs ? `<span class="mxa-obs-t"><span class="mxa-obs" title="${esc(l.obs)}">📝 ${esc(l.obs)}</span><small class="${velha ? 'mx-txt-ruim' : ''}">${esc(dh(l.obs_em))}${l.obs_por ? ` · ${esc(curto(l.obs_por))}` : ''}${velha ? ` · há ${dias} dias` : ''}</small></span>`
          : podeEditar() ? `<span class="mxa-obs-add">+ anotar observação</span>${rapidas.length ? `<span class="mxa-qobs">${rapidas.map((t) => `<button type="button" data-mxa-rap="${esc(t)}" data-ped="${esc(l.pedido)}" title="${esc(t)} — grava com um clique">+ ${esc(t)}</button>`).join('')}</span>` : ''}` : ''}
        ${l.obs_qtd ? `<button class="mxa-hist" data-mxa-hist="${esc(l.pedido)}" title="Histórico da observação">🕘 ${l.obs_qtd}</button>` : ''}</div>`;
    };
    // Tempo parado com a barra de idade: verde até a metade do limite da aba, laranja até o limite, vermelha depois; ⚠ acima de 30 dias.
    const idade = (l) => {
      if (l.horas == null) return '';
      const ref = lim > 0 ? lim * 2 : 168; const w = Math.min(100, Math.max(4, (l.horas / ref) * 100));
      const c = lim > 0 ? (l.horas > lim ? 'ruim' : l.horas > lim / 2 ? 'medio' : 'bom') : 'medio';
      return `<div class="mxa-idade ${c}" title="Limite da aba: ${lim} h"><i style="width:${w}%"></i></div>${l.horas > 720 ? '<small class="mx-txt-ruim" title="Parado há mais de 30 dias">⚠ verificar</small>' : ''}`;
    };
    const parado = (l) => `<span class="${l.vermelho ? 'mx-txt-ruim' : ''}" style="font-weight:600;">${tempo(l.horas)}</span>${idade(l)}`;
    const icones = (l) => `<button class="mxa-ico" data-mxa-copiar="${esc(l.pedido)}" title="Copiar o pedido (nº, cliente, tempo e observação) para mandar a alguém">📋</button><button class="mxa-ico${l.prioridade != null ? ' on' : ''}" data-mxa-prio="${esc(l.pedido)}" title="${l.prioridade != null ? `Prioritário${l.prioridade ? `: ${esc(l.prioridade)}` : ''} · clique para tirar` : 'Marcar como prioritário'}">⚡</button>`;
    // Atualizar só este pedido no WMS (a mesma busca, só de leitura, do "🔎 buscar" da tela Pedidos), em todas as abas (na aba emitir, no lugar do antigo "Emiti" da linha).
    const wmsBtn = (l) => (podeEditar() ? `<button class="mxa-btn mxa-wms" data-mxa-wms="${esc(l.pedido)}" title="Busca este pedido no WMS agora e atualiza a linha (situação, expedição, etiquetas)">🔄 WMS</button>` : '');
    const resolver = (l) => `<span class="mxa-acoes-l">${icones(l)}${wmsBtn(l)}<button class="mxa-btn" data-mxa-resolver="${esc(l.chave)}" title="Some da lista (volta amanhã se continuar) · tecla R">✓ Resolvido</button></span>`;
    // Sem as etiquetas do WMS ainda: os volumes da nota/planilha do ERP, com "~" (previstos).
    const vols = (l) => (l.volumes ? num(l.volumes) : l.vol_prev ? `<span class="mxa-prev-vol" title="Previsto (volumes da planilha do ERP); o WMS ainda não tem as etiquetas">~${num(l.vol_prev)}</span>` : '—');
    const vtd = (l) => (temValor ? `<td class="n">${l.valor ? num(l.valor) : '—'}</td>` : '');
    // Data da liberação do comercial e da impressão das etiquetas no WMS (com quem imprimiu); sem a do WMS, o "Emiti" da mesa.
    const libCel = (l) => `<span class="mxa-data">${l.lib_comercial ? esc(dh(l.lib_comercial)) : '—'}</span>`;
    const etqCel = (l) => (l.etq_em || l.etq_por ? `<span class="mxa-data">${l.etq_em ? esc(dh(l.etq_em)) : '—'}</span>${l.etq_tipo === 'mapa' ? ' <span class="mxa-tag" title="Separado por mapa (Mapas Impressos no WMS), sem etiqueta">mapa</span>' : ''}${l.etq_por ? `<br><small title="${l.etq_tipo === 'mapa' ? 'Imprimiu o mapa no WMS' : 'Imprimiu as etiquetas no WMS'}">👤 ${esc(curto(l.etq_por))}</small>` : ''}`
      : l.emitido ? `<small title="Registrado no Emiti da mesa">${esc(l.emitido.usuario_nome || '')} ${dh(l.emitido.em)}</small>` : '—');
    // Abre a linha: caixinha de marcar (todas as abas), foco do teclado, ficha aberta ao lado, NOVO e marcada.
    const abre = (l, cls = '') => `<tr data-ped="${esc(l.pedido)}" class="${[cls, novo(l) ? 'mxa-novo' : '', focoPed === String(l.pedido) ? 'mxa-foco' : '', fichaLateralAberta() && fichaAtual === String(l.pedido) ? 'mxa-aberta' : '', marcados.has(String(l.pedido)) ? 'mxa-marcada' : ''].filter(Boolean).join(' ')}">
      <td><input type="checkbox" data-mxa-marca="${esc(l.pedido)}" ${marcados.has(String(l.pedido)) ? 'checked' : ''} title="Marcar (Espaço)"></td>`;
    // Agendado: com a data lida da observação (vermelho = hoje ou vencido e ainda não começou).
    const tagAgenda = (l) => (l.agenda ? ` <span class="mxa-tag${l.agenda <= d.agora.slice(0, 10) ? ' mxa-tag-ag' : ''}" title="Data do agendamento lida da observação">📅 ${esc(dia(l.agenda))}</span>` : l.agendado ? ' <span class="mxa-tag">agendado</span>' : '');
    let corpo = '';
    if (abaAtual === 'emitir') {
      const livres = vis.filter((l) => !l.bloqueio && !l.emitido); const bloq = vis.filter((l) => l.bloqueio && !l.emitido); const emitidos = vis.filter((l) => l.emitido);
      // Com outra ordem ou um filtro, a linha "até aqui cabe" não vale (o acumulado é na ordem da aba, com todos).
      const ultimoCabe = ord || filtroRap || vendSel || agrupar ? -1 : livres.map((l) => !!l.cabe).lastIndexOf(true);
      // Agrupar por transportadora ou cidade: os grupos (maior volume primeiro) com o total e "marcar o que cabe" do grupo.
      const chaveGrupo = (l) => (agrupar === 'cidade' ? [l.cidade, l.uf].filter(Boolean).join('/') : l.transportadora) || '(sem ' + (agrupar === 'cidade' ? 'cidade' : 'transportadora') + ')';
      let cabGrupo = () => '';
      if (agrupar) {
        const grupos = new Map(); livres.forEach((l) => { const k = chaveGrupo(l); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(l); });
        const ordem = [...grupos.entries()].sort((a, b) => b[1].reduce((t, l) => t + (l.vol_prev || 0), 0) - a[1].reduce((t, l) => t + (l.vol_prev || 0), 0));
        livres.splice(0, livres.length, ...ordem.flatMap(([, ls2]) => ls2));
        const primeiro = new Map(ordem.map(([k, ls2]) => [ls2[0], [k, ls2]]));
        cabGrupo = (l) => { const g = primeiro.get(l); if (!g) return ''; const [k, ls2] = g; const v = ls2.reduce((t, x) => t + (x.vol_prev || 0), 0);
          return `<tr class="mxa-grupo"><td colspan="${ncol}"><b>${agrupar === 'cidade' ? '📍' : '🚚'} ${esc(k)}</b> · ${num(ls2.length)} pedido(s) · ${num(v)} vol.
            <button class="mxa-btn" data-mxa-grupo="${esc(k)}" title="Marca os pedidos deste grupo, na ordem, até a capacidade livre">Marcar o que cabe do grupo</button></td></tr>`; };
      }
      corpo = livres.map((l, i) => `${cabGrupo(l)}${abre(l, [l.cabe || d.capacidade == null ? '' : 'mxa-nao-cabe', String(l.obs || '').trim() ? '' : 'mxa-sem-obs'].filter(Boolean).join(' '))}<td>${ped(l)}${tagAgenda(l)}${!l.no_wms ? ' <span class="mxa-tag cinza" title="Ainda não aparece no WMS">fora do WMS</span>' : ''}</td>
          <td class="mxa-cli" title="${esc(l.cliente_completo || '')}">${cliCel(l)}</td><td class="n">${vols(l)}</td>${vtd(l)}<td class="n">${l.acumulado ? num(l.acumulado) : '—'}</td><td>${parado(l)}</td><td>${selo(l)}</td><td>${obs(l)}</td>
          <td><span class="mxa-acoes-l">${icones(l)}${wmsBtn(l)}</span></td></tr>
          ${i === ultimoCabe && cap != null ? `<tr class="mxa-linha-cabe"><td colspan="${ncol}">▲ até aqui cabe (${num(Math.max(0, pode))} vol. livres)</td></tr>` : ''}`).join('')
        + (bloq.length ? `<tr class="mxa-sep"><td colspan="${ncol}">🚫 Bloqueados — não entram no lote (${bloq.length})</td></tr>` + bloq.map((l) => `${abre(l, 'mxa-bloq')}
          <td>${ped(l)}</td><td class="mxa-cli" title="${esc(l.cliente_completo || '')}">${cliCel(l)}</td><td class="n">${vols(l)}</td>${vtd(l)}<td></td><td>${parado(l)}</td><td>${selo(l)}</td>
          <td><span class="mxa-bloq-tag">⚠ bloqueado</span>${obs(l)}</td><td><span class="mxa-acoes-l">${icones(l)}${wmsBtn(l)}</span></td></tr>`).join('') : '')
        + (emitidos.length ? `<tr class="mxa-sep"><td colspan="${ncol}">✓ Etiquetas já emitidas, aguardando entrar em separação no WMS (${emitidos.length})</td></tr>` + emitidos.map((l) => `${abre(l, 'mxa-bloq')}
          <td>${ped(l)}</td><td class="mxa-cli" title="${esc(l.cliente_completo || '')}">${cliCel(l)}</td><td class="n">${vols(l)}</td>${vtd(l)}<td></td><td>${parado(l)}</td><td>${selo(l)}</td>
          <td>${obs(l)}</td><td><span class="mxa-acoes-l"><small>${esc(l.emitido.usuario_nome || '')} ${dh(l.emitido.em)}</small> <a href="#" data-mxa-desfazer="${esc(l.pedido)}" title="Desfaz o registro da emissão">desfazer</a>${wmsBtn(l)}</span></td></tr>`).join('') : '');
    } else if (abaAtual === 'sem_lib') {
      corpo = vis.map((l) => `${abre(l, l.vermelho ? 'mxa-verm' : '')}<td>${ped(l)}${tagAgenda(l)}${!l.no_wms ? ' <span class="mxa-tag cinza" title="Ainda não aparece no WMS">fora do WMS</span>' : ''}</td><td class="mxa-cli" title="${esc(l.cliente_completo || '')}">${cliCel(l)}</td><td class="n">${vols(l)}</td>${vtd(l)}<td>${parado(l)}</td>
        <td>${esc(l.status_wms || '—')}</td><td>${obs(l)}</td><td>${resolver(l)}</td></tr>`).join('');
    } else if (abaAtual === 'sep_sem') {
      corpo = vis.map((l) => `${abre(l, l.vermelho ? 'mxa-verm' : '')}<td>${ped(l)}</td><td class="mxa-cli" title="${esc(l.cliente_completo || '')}">${cliCel(l)}</td><td class="n">${vols(l)}</td>${vtd(l)}<td>${libCel(l)}</td><td>${etqCel(l)}</td><td>${parado(l)}</td>
        <td>${obs(l)}</td><td>${resolver(l)}</td></tr>`).join('');
    } else if (abaAtual === 'sep_com') {
      corpo = vis.map((l) => `${abre(l, l.vermelho ? 'mxa-verm' : '')}<td>${ped(l)}</td><td class="mxa-cli" title="${esc(l.cliente_completo || '')}">${cliCel(l)}</td><td class="n">${vols(l)}</td>${vtd(l)}<td>${libCel(l)}</td><td>${etqCel(l)}</td><td>${parado(l)}</td>
        <td title="${esc(l.separador || '')}">👤 ${esc(curto(l.separador) || '—')}</td><td>${obs(l)}</td><td>${resolver(l)}</td></tr>`).join('');
    } else if (abaAtual === 'nao_conferiu') {
      corpo = vis.map((l) => `${abre(l, l.vermelho ? 'mxa-verm' : '')}<td>${ped(l)}</td><td class="mxa-cli" title="${esc(l.cliente_completo || '')}">${cliCel(l)}</td><td class="n">${vols(l)}</td>${vtd(l)}<td>${esc(l.etapa)}</td><td>${parado(l)}</td>
        <td>${esc(curto(l.separador) || '—')}</td><td>${esc(curto(l.conferente) || '—')}</td><td>${obs(l)}</td><td>${resolver(l)}</td></tr>`).join('');
    } else if (abaAtual === 'todos') {
      // Etapa: a aba em que o pedido está (clique vai até ela) ou a situação depois da mesa; NF: abre a nota inteira.
      const COR_SIT = (t) => (/cancel/i.test(t) ? '#dc2626' : /entregue/i.test(t) ? '#16a34a' : /coletad|trânsito/i.test(t) ? '#3d6ae6' : /faturad|embarque|coleta/i.test(t) ? '#0d9488' : '#64748b');
      const etapaCel = (l) => (l.etapa_aba ? `<a href="#" class="mxa-etapa" style="--cor-et:${COR_ETAPA[l.etapa_aba]}" data-mxa-ir="${esc(l.etapa_aba)}" title="Ir para a aba ${esc(NOME_CURTO[l.etapa_aba])} (${esc(l.etapa)})">${ABAS_IDS.indexOf(l.etapa_aba) + 1} · ${esc(NOME_CURTO[l.etapa_aba])} ›</a>`
        : `<span class="mxa-etapa" style="--cor-et:${COR_SIT(l.etapa)}" title="Já saiu da mesa">${esc(l.etapa)}</span>`);
      const nfCel = (l) => (l.nf ? `${l.id && l.tem_nota ? `<a href="#" class="mxa-nf" data-mxa-nf="${esc(l.id)}" title="Ver tudo da nota (protocolo, emitente, entrega, CT-e, eventos)">🧾 ${esc(l.nf)}</a>` : `<span title="Número da NF no ERP (o XML da nota ainda não chegou)">${esc(l.nf)}</span>`}${l.emissao_nf ? `<br><small>${esc(dia(l.emissao_nf))}</small>` : ''}` : '—');
      const trCel = (l) => `${esc(l.transportadora || '—')}${l.data_entrega ? `<br><small class="mx-txt-bom">entregue ${esc(dia(l.data_entrega))}</small>` : l.data_saida ? `<br><small>saiu ${esc(dia(l.data_saida))}${l.previsao ? ` · prev. ${esc(dia(l.previsao))}` : ''}</small>` : ''}`;
      corpo = vis.map((l) => `${abre(l)}<td>${ped(l)}</td><td class="mxa-cli" title="${esc(l.cliente_completo || '')}">${cliCel(l)}</td><td class="n">${vols(l)}</td>${vtd(l)}<td>${etapaCel(l)}</td>
        <td><span class="mxa-data">${l.data_pedido ? esc(dia(l.data_pedido)) : '—'}</span></td><td>${nfCel(l)}</td><td>${trCel(l)}</td><td>${obs(l)}</td><td><span class="mxa-acoes-l">${icones(l)}${wmsBtn(l)}</span></td></tr>`).join('');
    } else if (abaAtual === 'nao_faturou') {
      corpo = vis.map((l) => `${abre(l, l.vermelho ? 'mxa-verm' : '')}<td>${ped(l)}</td><td class="mxa-cli" title="${esc(l.cliente_completo || '')}">${cliCel(l)}</td><td class="n">${vols(l)}</td>${vtd(l)}<td>${esc(l.etapa)}</td><td>${parado(l)}</td>
        <td>${esc(l.nf || '—')}</td><td>${obs(l)}</td><td>${resolver(l)}</td></tr>`).join('');
    } else {
      corpo = vis.map((l) => `${abre(l, l.alerta ? 'mxa-canc-alerta' : 'mxa-canc')}<td>${ped(l)}${l.alerta ? '<br><span class="mxa-alerta-canc" title="O pedido foi cancelado no ERP (ESTATUS_PEDIDO C), mas está integrado no WMS e não foi cancelado lá">⚠ Cancelado no ERP e ainda ativo no WMS: cancelar no WMS</span>' : ''}</td><td class="mxa-cli" title="${esc(l.cliente_completo || '')}">${cliCel(l)}</td><td class="n">${vols(l)}</td>${vtd(l)}<td><b class="mx-txt-ruim">${esc(l.onde)}</b></td><td>${esc(l.status_wms || '—')}</td>
        <td>${l.emitido ? `${esc(l.emitido.usuario_nome || '')} <small>${dh(l.emitido.em)}</small>` : '—'}</td><td>${obs(l)}</td><td>${resolver(l)}</td></tr>`).join('');
    }
    const aba = abaAtual === 'todos' ? { id: 'todos', nome: 'Todos os pedidos', volumes: d.linhas.reduce((t, l) => t + (l.volumes || 0), 0), sairam_hoje: null }
      : d.abas.find((a) => a.id === abaAtual) || d.abas[0];
    const marcLin = d.linhas.filter((l) => marcados.has(String(l.pedido)));
    const marcadosVol = marcLin.reduce((t, l) => t + (l.volumes || l.vol_prev || 0), 0);
    const desde = d.vistos_desde ? String(d.vistos_desde).slice(11, 16) : '';
    // Resumo da aba (todas as linhas da aba, sem os filtros rápidos).
    const L = d.linhas;
    const valorAba = L.reduce((t, l) => t + (Number(l.valor) || 0), 0);
    const maisAntigo = L.reduce((m, l) => (l.horas != null && l.horas > m ? l.horas : m), -1);
    const porVend = Object.entries(L.reduce((o, l) => { if (l.vendedor) o[l.vendedor] = (o[l.vendedor] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]);
    const resumo = `<div class="mxa-resumo"><span class="mxa-info" title="${esc(DICA[abaAtual])}">i</span>
        <span><b>${num(L.length)}</b> pedido(s)</span><span><b>${num(aba.volumes)}</b> vol.</span>
        ${valorAba && abaAtual !== 'todos' ? `<span title="Soma do valor dos pedidos da aba (VALOR_FATURADO da Timeline do ERP)"><b>R$ ${num(valorAba)}</b> parados</span>` : ''}
        ${maisAntigo >= 0 && abaAtual !== 'todos' ? `<span>mais antigo <b class="${maisAntigo > lim && lim > 0 ? 'mx-txt-ruim' : ''}">${tempo(maisAntigo)}</b></span>` : ''}
        <span>${abaAtual === 'emitir' ? '<span class="mxa-leg-semobs" title="Na lista, os pedidos sem nada na observação ficam em destaque amarelo"><i></i></span> ' : ''}<b>${num(L.filter((l) => !l.obs).length)}</b> sem observação</span>
        ${aba.sairam_hoje != null ? `<span title="Desde a primeira leitura da Mesa hoje${desde ? ` (${desde})` : ''}. Saíram = foram para a próxima etapa ou resolvidos.">hoje: <b class="mx-txt-bom">${num(aba.sairam_hoje)}</b> saíram · <b>${num(aba.entraram_hoje)}</b> entraram</span>` : ''}
        ${porVend.length ? `<span>por vendedor: ${porVend.slice(0, 6).map(([n, c]) => `<a href="#" data-mxa-vend="${esc(n)}" class="${vendSel === n ? 'ativo' : ''}" title="Filtrar por ${esc(n)}">${esc(curto(n) || n)} ${c}</a>`).join(' · ')}${porVend.length > 6 ? ` · +${porVend.length - 6}` : ''}</span>` : ''}
      </div>`;
    // Filtros de um clique.
    const chips = `<div class="mxa-chips-f">
        <button class="mxa-chip${!filtroRap ? ' on' : ''}" data-mxa-filtro="">Todos ${num(L.length)}</button>
        ${Object.entries(FILTROS).map(([k, [rot, f]]) => { const n = L.filter(f).length; return `<button class="mxa-chip${filtroRap === k ? ' on' : ''}" data-mxa-filtro="${k}" ${n || filtroRap === k ? '' : 'disabled'}>${esc(rot)} ${num(n)}</button>`; }).join('')}
        ${porVend.length ? `<select class="cte-entrada mxa-vend" id="mxaVend" title="Filtrar por vendedor"><option value="">👤 Todos os vendedores</option>${porVend.map(([n, c]) => `<option value="${esc(n)}" ${vendSel === n ? 'selected' : ''}>${esc(n)} (${c})</option>`).join('')}</select>` : ''}
        ${filtroRap || vendSel ? `<span class="mxa-filtrando">mostrando ${num(vis.length)} de ${num(L.length)} · <a href="#" id="mxaSemFiltro">limpar</a></span>` : ''}
      </div>`;
    // Ações em lote: aparecem quando há pedidos marcados.
    const cabeSel = abaAtual === 'emitir' && cap != null ? (marcadosVol <= Math.max(0, pode) ? '<span class="mxa-lote-ok">cabe ✔</span>' : `<span class="mxa-lote-nao">passa ${num(marcadosVol - Math.max(0, pode))} vol. ✖</span>`) : '';
    const lote = marcLin.length ? `<div class="mxa-lote"><b>${num(marcLin.length)} marcado(s)</b>${marcadosVol ? `<span>· ${num(marcadosVol)} vol.</span>` : ''}${cabeSel}
        <button data-mxa-lote="copiar" title="Copia a lista dos marcados (nº, cliente, tempo e observação) para colar no e-mail ou WhatsApp">📋 ${abaAtual === 'sem_lib' ? 'Cobrar o comercial' : abaAtual === 'nao_faturou' ? 'Cobrar o faturamento' : 'Copiar a lista'}</button>
        ${podeEditar() ? '<button data-mxa-lote="obs" title="Grava a mesma observação em todos os marcados">📝 Mesma observação</button>' : ''}
        <button data-mxa-lote="prio" title="Marca todos como prioritários">⚡ Priorizar</button>
        ${abaAtual !== 'emitir' && abaAtual !== 'todos' ? '<button data-mxa-lote="resolver" title="Somem da lista (voltam amanhã se continuarem)">✓ Resolvido</button>' : ''}
        <button data-mxa-lote="limpar" class="mxa-lote-fim">Desmarcar</button>
        ${abaAtual === 'emitir' ? `<button class="mxa-lote-emitir" id="mxaEmitirSel">Emiti os selecionados (${marcados.size} · ${num(marcadosVol)} vol.)</button>` : ''}</div>` : '';
    const todosMarc = vis.length && vis.every((l) => marcados.has(String(l.pedido)));
    // Aviso do que mudou na última atualização automática (some em 2 minutos ou no ✕).
    const temAviso = aviso && Date.now() - aviso.em < 120000;
    const segs = Math.max(0, Math.ceil((proxima - Date.now()) / 1000));
    cont.innerHTML = `
      <div class="mxa-cab">
        <div class="mxa-cab-esq">
          <div class="mxa-kpis">${cartaoVolumetria(d, cor)}${cartaoPrevisao(d)}${cartaoEmitidos(d)}</div>
          <div class="mxa-abas mxa-fluxo">${cartaoTodos(d)}${d.abas.map((a, i) => `${i ? `<span class="mxa-seta">${a.id === 'cancelados' ? '' : '›'}</span>` : ''}<button class="mxa-aba${a.menor ? ' menor' : ''}${a.id === abaAtual ? ' ativa' : ''}${a.vermelhos ? ' tem-verm' : ''}" style="--cor-et:${COR_ETAPA[a.id] || 'var(--azul)'}" data-mxa-aba="${a.id}" title="${esc(a.nome)}. ${esc(DICA[a.id] || '')} ${a.limite ? `Vermelho: parado há mais de ${a.limite} h. ` : ''}Tecla ${i + 1}.${a.entraram_hoje != null ? ` Hoje${desde ? ` (desde ${desde})` : ''}: entraram ${a.entraram_hoje}, saíram ${a.sairam_hoje}.` : ''}">
              <i class="mxa-et-n">${i + 1}</i><span>${esc(NOME_CURTO[a.id] || a.nome)}</span><b>${num(a.total)}</b>${a.vermelhos ? `<small>${num(a.vermelhos)} ${a.id === 'cancelados' ? 'ativo(s) no WMS' : 'atrasado(s)'}</small>` : `<small>${a.volumes ? `${num(a.volumes)} vol.` : '&nbsp;'}</small>`}
              ${a.entraram_hoje || a.sairam_hoje ? `<em class="mxa-mov">${a.entraram_hoje ? `<span class="ent" title="Entraram hoje">▲${num(a.entraram_hoje)}</span>` : ''}${a.sairam_hoje ? `<span class="sai" title="Saíram hoje">▼${num(a.sairam_hoje)}</span>` : ''}</em>` : ''}
              <i class="mxa-et-barra"></i></button>`).join('')}</div>
        </div>
        ${alertasMesa(d, segs, temAviso)}
      </div>
      <div class="mxa-topo">
        <input id="mxaBusca" class="cte-entrada" placeholder="${abaAtual === 'todos' ? '🔎 Pedido, NF, chave da nota, cliente, Mercus, cidade ou transportadora  ( / )' : '🔎 Cliente, pedido, Mercus ou vendedor  ( / )'}" title="${abaAtual === 'todos' ? 'No cartão Todos: qualquer data, também os faturados e entregues' : 'Busca nesta aba pelo cliente, nº do pedido, nº do pedido do Mercus ou vendedor (para achar em qualquer etapa, use o cartão Todos)'}" value="${esc(buscaAbas)}">
        <label class="mx-check" title="Só os pedidos liberados de novo: mais de um e-mail de liberação do comercial (selo roxo) ou nova Data Integração no WMS (selo laranja)"><input type="checkbox" id="mxaReint" ${soReint ? 'checked' : ''}> 🔁 Só 2ª liberação</label>
        <button class="btn btn-secundario mx-btn" id="mxaAtualizar">⟳ Atualizar</button>
        <div class="pd-mais"><button class="btn btn-secundario mx-btn" id="mxaExcelBtn" title="Excel, PDF, Limites, Fechamento do dia, Modo TV e Fluxo em colunas">⋯ Mais ▾</button>
          <div class="pd-menu oculto" id="mxaExcelMenu">
            <button id="mxaExcelAba">⬇ Excel: ${selExp() ? `só os ${selExp()} marcados` : 'esta aba'}</button><button id="mxaExcelTodas">⬇ Excel: todas as abas</button>
            <button id="mxaPdf">📄 PDF${selExp() ? ` (${selExp()} marcados)` : ''}</button>
            ${podeEditar() ? '<button id="mxaConfig" title="Limite de horas de cada aba para o pedido ficar vermelho">⚙ Limites</button>' : ''}
            <button id="mxaFechamento" title="O resumo do dia em imagem para o grupo">🗓 Fechamento do dia</button>
            <button id="mxaTv" title="Tela cheia com letras grandes para um monitor na expedição">📺 Modo TV</button>
            <button id="mxaFluxo" title="Fluxo em colunas, indicadores e fila de exceções">▦ Fluxo em colunas</button>
          </div></div>
      </div>
      <div class="painel mxa-lista">
        ${resumo}
        ${chips}
        ${abaAtual === 'emitir' ? `<div class="mxa-acoes"><button class="mxa-btn" id="mxaCabe" ${cap == null ? 'disabled title="Informe a capacidade (⚙ no alto) para o sistema saber o que cabe"' : ''}>Marcar o que cabe</button><button class="mxa-btn" id="mxaLimpar">Desmarcar</button>
          ${marcados.size ? '' : '<span class="mxa-dica-sel">marque os pedidos para emitir: a barra com "Emiti os selecionados" aparece embaixo</span>'}
          <label class="mxa-agrupar" title="Junta os pedidos do mesmo carregamento para emitir as etiquetas juntas">Agrupar por <select id="mxaAgrupar" class="cte-entrada"><option value="">— nada —</option><option value="transportadora" ${agrupar === 'transportadora' ? 'selected' : ''}>Transportadora</option><option value="cidade" ${agrupar === 'cidade' ? 'selected' : ''}>Cidade</option></select></label></div>` : ''}
        ${abaAtual === 'sem_lib' && d.linhas.length ? '<div class="mxa-acoes"><button class="mxa-btn" id="mxaCobrarTodos" title="Uma imagem e um texto com todos os pedidos desta aba (ou os marcados), para mandar ao comercial">📣 Cobrar o comercial (imagem e texto)</button></div>' : ''}
        ${abaAtual === 'nao_faturou' && d.linhas.length ? '<div class="mxa-acoes"><button class="mxa-btn" id="mxaCopiar">📋 Copiar lista para o faturamento</button></div>' : ''}
        ${lote}
        <div class="nf-rolagem" style="max-height:calc(100vh - 360px);"><table class="tabela pd-compacta mxa-tab"><thead><tr><th><input type="checkbox" id="mxaTodos" title="Marcar todos os pedidos da lista" ${todosMarc ? 'checked' : ''}></th>${cols.map((c) => (CHAVE_ORD(c) ? `<th class="mxa-ord${ord?.col === c ? ' ativa' : ''}" data-mxa-ord="${esc(c)}" title="Clique para ordenar (de novo para inverter; 3ª vez volta à ordem da aba)">${esc(c)} ${ord?.col === c ? (ord.dir === 'desc' ? '▼' : '▲') : '<span>⇅</span>'}</th>` : `<th>${esc(c)}</th>`)).join('')}</tr></thead>
          <tbody>${corpo || `<tr><td colspan="${ncol}" class="mx-vazio">${filtroRap || vendSel ? 'Nenhum pedido com este filtro.' : abaAtual === 'todos' ? (buscaAbas ? `Nenhum pedido encontrado com "${esc(buscaAbas)}".` : 'Nenhum pedido nos últimos 30 dias.') : buscaAbas ? `Nenhum pedido com "${esc(buscaAbas)}" em ${esc(aba.nome)}. <a href="#" data-mxa-ir="todos">Procurar em todos os pedidos (também os faturados) ›</a>` : `Nada pendente em ${esc(aba.nome)}. 👍`}</td></tr>`}</tbody></table></div>
        <div class="mxa-teclas">Teclado: <kbd>↑</kbd><kbd>↓</kbd> andar · <kbd>Espaço</kbd> marcar · <kbd>Enter</kbd> abrir a ficha ao lado · <kbd>O</kbd> observação${abaAtual !== 'emitir' && abaAtual !== 'todos' ? ' · <kbd>R</kbd> resolvido' : ''} · <kbd>0</kbd> todos · <kbd>1</kbd>…<kbd>7</kbd> trocar de aba · <kbd>/</kbd> buscar · <kbd>Esc</kbd> fechar a ficha</div>
      </div>`;
    cont.dataset.mxaAba = abaAtual;
    if (rolLista) { const r = cont.querySelector('.mxa-lista .nf-rolagem'); if (r) r.scrollTop = rolLista; }
    if (mesmaAba) window.scrollTo(rolPag.x, rolPag.y);
    if (foco && $(foco)) { const el = $(foco); el.focus({ preventScroll: true }); if (el.setSelectionRange && el.value) el.setSelectionRange(el.value.length, el.value.length); }
    ligarAbas();
  }

  // Previsão do dia: o ritmo da separação de hoje contra a fila (em separação + liberados ainda não emitidos).
  function cartaoPrevisao(d) {
    const p = d.previsao; if (!p) return '';
    const txt = !p.fila ? '<b>Fila zerada</b><small>nada em separação nem esperando as etiquetas</small>'
      : !p.ritmo ? `<b>${num(p.fila)} vol. na fila</b><small>sem separação terminada hoje ainda: sem ritmo para prever</small>`
        : p.termina_em ? `<b>termina ~${esc(p.termina_em)}</b><small>${num(p.fila)} vol. na fila · ritmo ${num(p.ritmo, 1)} vol./h</small>`
          : p.encerrado ? `<b class="mx-txt-ruim">~${num(p.sobra)} vol. para amanhã</b><small>o expediente acabou às ${num(p.fim_expediente)}h · ritmo de hoje ${num(p.ritmo, 1)} vol./h</small>`
            : `<b class="mx-txt-ruim">sobram ~${num(p.sobra)} vol.</b><small>para amanhã (até as ${num(p.fim_expediente)}h) · fila ${num(p.fila)} · ritmo ${num(p.ritmo, 1)} vol./h</small>`;
    return `<div class="mxa-coletado mxa-prev mxa-kpi" data-ic="📈" style="--ic:#f97316" title="${esc(`Ritmo = volumes com a separação terminada hoje ÷ horas desde a primeira separação do dia${p.inicio ? ` (${String(p.inicio).slice(11, 16)})` : ''}.\nFila = em separação (${p.fila_separacao} vol.) + liberados pelo comercial ainda não emitidos (${p.fila_emitir} vol.).\nFim do expediente: ${p.fim_expediente}h (⚙ Limites).`)}">
        <span>Previsão do dia</span>${txt}</div>`;
  }
  // Quadro de alertas (à direita do fluxo): atrasados, cancelados ainda ativos no WMS, agendados de hoje, pode liberar e sem mapa.
  function alertasMesa(d, segs, temAviso) {
    const it = [];
    const canc = d.abas.find((a) => a.id === 'cancelados');
    if (d.atrasados_total) it.push(`<a href="#" class="mxa-al ruim" data-mxa-al="atrasados"><i>⏱</i><span><b>${num(d.atrasados_total)}</b> parado(s) além do limite <u>ver lista ›</u></span></a>`);
    if (canc?.vermelhos) it.push(`<a href="#" class="mxa-al ruim" data-mxa-ir="cancelados"><i>🚫</i><span><b>${num(canc.vermelhos)}</b> cancelado(s) ainda ativo(s) no WMS <u>ver ›</u></span></a>`);
    if (d.agendados_hoje?.length) it.push(`<a href="#" class="mxa-al ruim" data-mxa-al="agendados"><i>📅</i><span><b>${num(d.agendados_hoje.length)}</b> agendado(s) para hoje sem começar <u>ver ›</u></span></a>`);
    if (d.aviso_liberar) it.push(`<a href="#" class="mxa-al bom" data-mxa-ir="emitir"><i>✅</i><span>Pode liberar <b>${num(d.pode_mandar)} vol.</b> <u>ver liberados ›</u></span></a>`);
    if (d.sem_mapa?.length) it.push(`<a href="#" class="mxa-al medio" data-mxa-al="semmapa"><i>🗺</i><span><b>${num(d.sem_mapa.length)}</b> faturado(s) há +${num(d.ajustes?.dias_sem_mapa)} dias sem mapa <u>ver ›</u></span></a>`);
    return `<div class="mxa-alertas${it.length ? '' : ' vazio'}"><h4>🔔 Alertas da Mesa ${it.length ? `<em>${it.length}</em>` : ''}</h4>
      ${it.join('') || '<p class="mxa-al-ok">Nenhum alerta agora 👍</p>'}
      ${temAviso ? `<div class="mxa-aviso">🔔 ${aviso.html} <a href="#" id="mxaAvisoX" title="Fechar o aviso">✕</a></div>` : ''}
      <span class="mxa-vivo" title="Atualizado às ${esc(d.agora.slice(11, 16))}. Atualiza sozinha a cada 60 segundos sem tirar você do lugar; pausa enquanto você edita uma observação."><i></i><span id="mxaVivoTxt">Ao vivo · atualiza em ${segs} s</span></span></div>`;
  }
  function cartaoEmitidos(d) {
    const f = d.fechamento; if (!f) return '';
    return `<div class="mxa-coletado mxa-kpi-emit mxa-kpi" data-ic="✔" style="--ic:#22a35a" title="Pedidos com as etiquetas emitidas hoje (Emiti os selecionados)"><span>Emitidos hoje</span><b>${num(f.emitidos)}</b><small>separados hoje: ${num(f.separados.volumes)} vol.</small></div>`;
  }
  function verAlerta(qual) {
    const d = dadosAbas; if (!d) return;
    const pedLink = (x) => `<a href="#" data-mx-ped="${esc(x.pedido)}"><b>${esc(x.pedido)}</b></a>`;
    if (qual === 'atrasados') {
      janelaMesa(`⏱ Parados além do limite (${num(d.atrasados_total)})`, `<p class="mxa-jan-dica">O mais parado primeiro. O limite de cada aba fica em ⚙ Limites.${d.atrasados_total > d.atrasados.length ? ` Mostrando os ${d.atrasados.length} mais parados.` : ''}</p>
        <table class="tabela pd-compacta"><thead><tr><th>Pedido</th><th>Cliente</th><th>Aba</th><th class="n">Parado</th><th class="n">Limite</th><th>Observação</th></tr></thead><tbody>
        ${d.atrasados.map((x) => `<tr><td>${pedLink(x)}</td><td>${esc(x.cliente || '—')}</td><td><a href="#" data-mxa-ir-j="${esc(x.aba)}">${esc(x.aba_nome)}</a></td><td class="n mx-txt-ruim"><b>${tempo(x.horas)}</b></td><td class="n">${x.limite ? `${num(x.limite)} h` : '—'}</td><td>${esc(x.obs || '')}</td></tr>`).join('')}</tbody></table>`);
    } else if (qual === 'agendados') {
      janelaMesa(`📅 Agendados para hoje sem começar (${num(d.agendados_hoje.length)})`, `<p class="mxa-jan-dica">A data vem da observação do pedido (ex.: "AGENDADO 23/12"). Vencido = a data já passou.</p>
        <table class="tabela pd-compacta"><thead><tr><th>Pedido</th><th>Cliente</th><th>Agendado</th><th>Onde está</th><th>Observação</th></tr></thead><tbody>
        ${d.agendados_hoje.map((x) => `<tr><td>${pedLink(x)}</td><td>${esc(x.cliente || '—')}</td><td class="${x.vencido ? 'mx-txt-ruim' : ''}"><b>${esc(dia(x.agenda))}</b>${x.vencido ? ' (vencido)' : ' (hoje)'}</td><td><a href="#" data-mxa-ir-j="${esc(x.aba)}">${esc(x.aba_nome)}</a></td><td>${esc(x.obs || '')}</td></tr>`).join('')}</tbody></table>`);
    } else if (qual === 'semmapa') {
      janelaMesa(`🗺 Faturados sem mapa há +${num(d.ajustes?.dias_sem_mapa)} dias (${num(d.sem_mapa.length)})`, `<p class="mxa-jan-dica">Têm nota fiscal e nunca entraram num mapa de carregamento. Saíram da conta do controle de volumetria para não prendê-la: confira se foram coletados, se o mapa não foi importado ou se a nota foi cancelada. O número de dias fica em ⚙ Limites.</p>
        <table class="tabela pd-compacta"><thead><tr><th>Pedido</th><th>Cliente</th><th>NF</th><th>Emissão</th><th class="n">Dias</th><th class="n">Vol.</th><th>Transportadora</th></tr></thead><tbody>
        ${d.sem_mapa.map((x) => `<tr><td>${pedLink(x)}</td><td>${esc(x.cliente || '—')}</td><td>${esc(x.nf || '—')}</td><td>${esc(dia(x.emissao_nf))}</td><td class="n mx-txt-ruim"><b>${num(x.dias)}</b></td><td class="n">${num(x.volumes)}</td><td>${esc(x.transportadora || '—')}</td></tr>`).join('')}</tbody></table>`);
    }
  }
  // Imagem e texto para cobrar o comercial (aba 1): os marcados ou todos.
  function cobrarComercial() {
    const d = dadosAbas; const ls2 = marcados.size ? d.linhas.filter((l) => marcados.has(String(l.pedido))) : d.linhas;
    const vol = ls2.reduce((t, l) => t + (l.volumes || l.vol_prev || 0), 0);
    const valor = ls2.reduce((t, l) => t + (Number(l.valor) || 0), 0);
    const antigo = ls2.reduce((m, l) => Math.max(m, l.horas || 0), 0);
    const MAX = 25;
    window.nexoImagemPedido?.quadro({ arquivo: `cobrar-comercial-${d.agora.slice(0, 10)}`, titulo: 'Pedidos aguardando a liberação do comercial',
      subtitulo: `Integrados no WMS sem o e-mail de liberação · ${dh(d.agora)}`,
      numeros: [{ rotulo: 'Pedidos', valor: num(ls2.length), cor: 'vermelho' }, { rotulo: 'Volumes', valor: num(vol) }, valor ? { rotulo: 'Valor parado', valor: `R$ ${num(valor)}`, cor: 'ambar' } : { rotulo: 'Mais antigo', valor: tempo(antigo), cor: 'ambar' }],
      secoes: [{ titulo: 'Pedidos', linhas: ls2.slice(0, MAX).map((l) => ({ esq: `${l.pedido} · ${l.cliente || ''}`, dir: `há ${tempo(l.horas)}`, cor: l.vermelho ? 'vermelho' : '',
        sub: [l.vendedor ? `vend. ${l.vendedor}` : '', l.volumes || l.vol_prev ? `${l.volumes || l.vol_prev} vol.` : '', l.obs].filter(Boolean).join(' · ') })), mais: ls2.length > MAX ? `+ ${ls2.length - MAX} pedido(s) no texto` : '' }],
      rodape: 'Por favor, enviem a liberação para seguirmos com a separação.' }, textoLista(ls2));
  }
  // Fechamento do dia em imagem (para o grupo).
  function fechamentoDia() {
    const d = dadosAbas; const f = d.fechamento; const p = d.previsao || {};
    const texto = [`Fechamento da expedição · ${dh(d.agora)}`, `Etiquetas emitidas: ${f.emitidos} pedido(s)`, `Separados: ${f.separados.pedidos} pedido(s), ${f.separados.volumes} vol.`,
      `Conferidos: ${f.conferidos.pedidos} pedido(s), ${f.conferidos.volumes} vol.`, `Faturados: ${f.faturados.pedidos} pedido(s), ${f.faturados.volumes} vol.${f.faturados.valor ? ` · R$ ${num(f.faturados.valor, 2)}` : ''}`,
      `Coletados: ${f.coletados.volumes} vol. em ${f.coletados.mapas} mapa(s) (${f.coletados.notas} notas)`, `Em processo na expedição: ${f.em_processo} vol.`, `Liberados esperando as etiquetas: ${f.fila_emitir} vol.`,
      ...(d.coletado_hoje?.mapas || []).map((m) => `- Mapa ${m.mapa}${m.transportadora ? ` · ${m.transportadora}` : ''}: ${m.volumes} vol. (${m.notas} notas)`),
      f.atrasados ? `Atenção: ${f.atrasados} pedido(s) parado(s) além do limite.` : ''].filter(Boolean).join('\n');
    window.nexoImagemPedido?.quadro({ arquivo: `fechamento-${f.dia}`, titulo: 'Fechamento da expedição', subtitulo: `${dia(f.dia)}/${f.dia.slice(0, 4)} · até as ${d.agora.slice(11, 16)}`,
      numeros: [{ rotulo: 'Emitidos (etiquetas)', valor: num(f.emitidos), sub: 'pedido(s)' }, { rotulo: 'Separados', valor: `${num(f.separados.volumes)} vol.`, sub: `${num(f.separados.pedidos)} pedido(s)`, cor: 'azul' },
        { rotulo: 'Conferidos', valor: `${num(f.conferidos.volumes)} vol.`, sub: `${num(f.conferidos.pedidos)} pedido(s)` },
        { rotulo: 'Faturados', valor: `${num(f.faturados.volumes)} vol.`, sub: `${num(f.faturados.pedidos)} pedido(s)${f.faturados.valor ? ` · R$ ${num(f.faturados.valor)}` : ''}`, cor: 'verde' },
        { rotulo: 'Coletados', valor: `${num(f.coletados.volumes)} vol.`, sub: `${num(f.coletados.mapas)} mapa(s) · ${num(f.coletados.notas)} nota(s)`, cor: 'verde' },
        { rotulo: 'Fica para amanhã', valor: `${num(f.em_processo + f.fila_emitir)} vol.`, sub: `${num(f.em_processo)} em processo + ${num(f.fila_emitir)} liberados`, cor: 'ambar' }],
      secoes: [{ titulo: 'Coletado por mapa', linhas: (d.coletado_hoje?.mapas || []).slice(0, 15).map((m) => ({ esq: `Mapa ${m.mapa}${m.transportadora ? ` · ${m.transportadora}` : ''}`, dir: `${m.volumes} vol.`, sub: `${m.notas} nota(s)${m.peso ? ` · ${num(m.peso)} kg` : ''}` })) }],
      rodape: [f.atrasados ? `Atenção: ${f.atrasados} pedido(s) parado(s) além do limite.` : '', p.ritmo ? `Ritmo da separação hoje: ${num(p.ritmo, 1)} vol./h.` : ''].filter(Boolean).join(' ') }, texto);
  }
  // Modo TV: tela cheia com letras grandes (volumetria, pode liberar, coletado, previsão, as abas e os atrasados); atualiza com a Mesa.
  function desenharTv() {
    let t = $('mxTv');
    if (!t) { t = document.createElement('div'); t.id = 'mxTv'; t.className = 'mx-tvp'; document.body.appendChild(t); t.addEventListener('click', (e) => { if (e.target.closest('[data-tv-sair]')) fecharTv(); }); }
    const d = dadosAbas; const cap = d.capacidade; const pode = d.pode_mandar; const p = d.previsao || {};
    t.innerHTML = `<div class="mx-tv-topo"><b>🛰 Mesa de operação</b><span>${esc(dh(d.agora))} · atualiza sozinha</span><button data-tv-sair title="Sair (Esc)">✕ Sair</button></div>
      <div class="mx-tv-num">
        <div class="${cap == null ? '' : pode <= 0 ? 'ruim' : 'bom'}"><span>Pode liberar</span><b>${cap == null ? '—' : pode <= 0 ? 'CHEIA' : `${num(pode)} vol.`}</b><small>${cap == null ? 'capacidade não informada' : `em processo ${num(d.na_expedicao)} de ${num(cap)} vol.`}</small></div>
        <div><span>Coletado hoje</span><b>${num(d.coletado_hoje?.volumes || 0)} vol.</b><small>${num(d.coletado_hoje?.mapas?.length || 0)} mapa(s)</small></div>
        <div class="${p.sobra ? 'ruim' : ''}"><span>Previsão</span><b>${!p.fila ? 'zerada' : !p.ritmo ? '—' : p.termina_em ? `~${esc(p.termina_em)}` : `${num(p.sobra)} vol.`}</b><small>${p.fila && p.ritmo && !p.termina_em ? 'ficam para amanhã · ' : ''}${p.ritmo ? `${num(p.ritmo, 1)} vol./h · fila ${num(p.fila)} vol.` : `fila ${num(p.fila || 0)} vol.`}</small></div>
        <div class="${d.atrasados_total ? 'ruim' : 'bom'}"><span>Atrasados</span><b>${num(d.atrasados_total || 0)}</b><small>${d.agendados_hoje?.length ? `${num(d.agendados_hoje.length)} agendado(s) hoje sem começar` : 'além do limite das abas'}</small></div>
      </div>
      <div class="mx-tv-abas">${d.abas.map((a, i) => `<div class="${a.vermelhos ? 'ruim' : ''}"><span>${i + 1} · ${esc(a.nome)}</span><b>${num(a.total)}</b><small>${a.vermelhos ? `${num(a.vermelhos)} atrasado(s)` : a.volumes ? `${num(a.volumes)} vol.` : '&nbsp;'}</small></div>`).join('')}</div>
      <div class="mx-tv-lista"><h3>⏱ Mais parados</h3>${(d.atrasados || []).length ? `<table>${d.atrasados.slice(0, 10).map((x) => `<tr><td><b>${esc(x.pedido)}</b></td><td>${esc(x.cliente || '')}</td><td>${esc(x.aba_nome)}</td><td class="n">${tempo(x.horas)}</td></tr>`).join('')}</table>` : '<p class="mx-tv-ok">Nenhum pedido além do limite 👍</p>'}</div>`;
  }
  function abrirTv() { tvAberta = true; desenharTv(); document.body.classList.add('mx-tv-on'); document.documentElement.requestFullscreen?.().catch(() => {}); }
  function fecharTv() { tvAberta = false; $('mxTv')?.remove(); document.body.classList.remove('mx-tv-on'); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); }
  document.addEventListener('keydown', (e) => { if (tvAberta && e.key === 'Escape') { e.stopPropagation(); fecharTv(); } }, true);
  document.addEventListener('fullscreenchange', () => { if (tvAberta && !document.fullscreenElement) fecharTv(); });

  // Texto da lista para colar no e-mail ou WhatsApp (cobrar o comercial, o faturamento ou mandar a alguém).
  // Controle de volumetria: conta do cartão 3 (etiquetas impressas, em separação no WMS) até o pedido ter a nota E o mapa de
  // carregamento. Pode liberar = capacidade − em processo. Ao lado, o que foi coletado no dia (as notas dos mapas do dia).
  const CORES_VOL = { separacao: '#3b82f6', conferencia: '#8b5cf6', nota: '#f59e0b', mapa: '#14b8a6' };
  function cartaoVolumetria(d, cor) {
    const cap = d.capacidade; const pode = d.pode_mandar; const v = d.volumetria || { etapas: {} };
    const total = d.na_expedicao || 0; const base = Math.max(cap || 0, total) || 1;
    const barra = Object.entries(v.etapas).filter(([, x]) => x.volumes).map(([k, x]) => `<i style="width:${(x.volumes / base) * 100}%; background:${CORES_VOL[k]}" title="${esc(x.nome)}: ${num(x.volumes)} vol. (${num(x.pedidos)} ped.)"></i>`).join('');
    const leg = Object.entries(v.etapas).filter(([, x]) => x.pedidos).map(([k, x]) => `<span><i style="background:${CORES_VOL[k]}"></i>${esc(x.nome)} <b>${num(x.volumes)}</b></span>`).join('');
    const col = d.coletado_hoje;
    return `<div class="mxa-pode mxa-vol ${cor} mxa-kpi" data-ic="📦" style="--ic:#16a34a">
        <span class="mxa-vol-tit" title="Controle de volumetria">Pode liberar</span>
        <div class="mxa-vol-num"><b>${cap == null ? '—' : pode <= 0 ? 'Cheia' : `${num(pode)} vol.`}</b>${cap != null ? `<em>${pode <= 0 ? `passou ${num(-pode)} vol. da capacidade` : 'ainda pode liberar'}</em>` : ''}</div>
        <small>${cap == null ? 'informe a capacidade' : `capacidade ${num(cap)}${d.capacidade_do_dia ? ` (só hoje${d.capacidade_motivo ? `: ${esc(d.capacidade_motivo)}` : ''})` : ''}`} ${podeEditar() ? '<a href="#" id="mxaCap" title="Capacidade: padrão, hoje e amanhã">⚙</a>' : ''}
          · em processo <b>${num(total)} vol.</b> (${num(d.na_expedicao_pedidos)} ped.) <a href="#" id="mxaVolDet" title="Os pedidos que estão contando, por etapa">ver</a></small>
        ${cap != null ? `<div class="mxa-vol-barra" title="Em processo ${num(total)} de ${num(cap)} vol.">${barra}</div>` : ''}
        ${leg ? `<div class="mxa-vol-leg">${leg}</div>` : ''}
      </div>
      <div class="mxa-coletado mxa-kpi" data-ic="🚚" style="--ic:#3d6ae6" title="Soma dos volumes das notas de cada mapa de carregamento com a data de hoje">
        <span>Coletado hoje</span><b>${num(col?.volumes || 0)} vol.</b>
        <small>${col?.mapas?.length ? `${num(col.mapas.length)} mapa(s) · ${num(col.notas)} nota(s)${col.peso ? ` · ${num(col.peso)} kg` : ''} <a href="#" id="mxaColDet">ver</a>` : 'nenhum mapa com a data de hoje'}</small>
      </div>`;
  }
  function janelaMesa(titulo, corpo) {
    const f = document.createElement('div'); f.className = 'modal-overlay mxa-janela';
    f.innerHTML = `<div class="painel modal-card" style="max-width:760px; width:100%; max-height:88vh; overflow:auto;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;"><h3 style="margin:0;">${titulo}</h3><span style="cursor:pointer; font-size:18px;" data-fechar title="Fechar (Esc)">✕</span></div>${corpo}</div>`;
    document.body.appendChild(f);
    const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } };
    const fechar = () => { f.remove(); document.removeEventListener('keydown', tecla, true); };
    document.addEventListener('keydown', tecla, true);
    f.addEventListener('click', (e) => { if (e.target === f || e.target.closest('[data-fechar]')) fechar(); const a = e.target.closest('[data-mx-ped]'); if (a) { e.preventDefault(); fechar(); abrirFicha(a.dataset.mxPed).catch(erro); }
      const ab = e.target.closest('[data-mxa-ir-j]'); if (ab) { e.preventDefault(); fechar(); trocarAba(ab.dataset.mxaIrJ); } });
  }
  function detalheVolumetria(d) {
    const ps = (d.volumetria?.pedidos || []).slice().sort((a, b) => String(a.etapa).localeCompare(String(b.etapa)) || (b.volumes || 0) - (a.volumes || 0));
    janelaMesa(`📦 Em processo: ${num(d.na_expedicao)} vol. (${num(ps.length)} ped.)`, `
      <p style="font-size:13px; color:var(--texto-fraco); margin:6px 0 10px;">Conta desde o cartão 3 (etiquetas impressas, em separação no WMS) até o pedido ter a nota fiscal <b>e</b> o mapa de carregamento.</p>
      ${ps.length ? `<table class="tabela" style="width:100%; font-size:13px;"><thead><tr><th>Pedido</th><th>Cliente</th><th>Etapa</th><th class="n">Volumes</th><th>NF</th><th>Mapa</th></tr></thead><tbody>
      ${ps.map((p) => `<tr><td><a href="#" data-mx-ped="${esc(p.pedido)}">${esc(p.pedido)}</a></td><td>${esc(p.cliente || '—')}</td><td>${esc(p.etapa)}</td><td class="n">${p.volumes ? num(p.volumes) : '—'}</td><td>${esc(p.nf || '—')}</td><td>${esc(p.mapa || '—')}</td></tr>`).join('')}
      </tbody></table>` : '<p>Nenhum pedido em processo.</p>'}`);
  }
  function detalheColetado(d) {
    const c = d.coletado_hoje || { mapas: [] };
    janelaMesa(`🚚 Coletado hoje: ${num(c.volumes)} vol.`, `
      <p style="font-size:13px; color:var(--texto-fraco); margin:6px 0 10px;">As notas de cada mapa de carregamento com a data de hoje (a data de referência do mapa), somando os volumes das notas.</p>
      <table class="tabela" style="width:100%; font-size:13px;"><thead><tr><th>Mapa</th><th>Descrição</th><th>Transportadora</th><th class="n">Notas</th><th class="n">Volumes</th><th class="n">Peso (kg)</th></tr></thead><tbody>
      ${c.mapas.map((m) => `<tr><td><b>${esc(m.mapa)}</b></td><td>${esc(m.descricao || '—')}</td><td>${esc(m.transportadora || '—')}</td><td class="n">${num(m.notas)}</td><td class="n"><b>${num(m.volumes)}</b></td><td class="n">${num(m.peso, 1)}</td></tr>`).join('')}
      <tr><td colspan="3"><b>Total</b></td><td class="n"><b>${num(c.notas)}</b></td><td class="n"><b>${num(c.volumes)}</b></td><td class="n"><b>${num(c.peso, 1)}</b></td></tr></tbody></table>`);
  }
  function textoLista(ls) {
    const d = dadosAbas;
    const cab = abaAtual === 'sem_lib' ? `Pedidos integrados no WMS sem o e-mail de liberação do comercial (${dh(d.agora)}):`
      : abaAtual === 'nao_faturou' ? `Pedidos finalizados no WMS e ainda sem nota fiscal (${dh(d.agora)}):` : `${nomeAba(abaAtual)} (${dh(d.agora)}):`;
    return [cab, ...ls.map((l) => `- ${l.pedido} · ${l.cliente_completo || l.cliente || ''}${l.vendedor ? ` · vend. ${l.vendedor}` : ''} · ${l.volumes ? `${l.volumes} vol. · ` : ''}${l.etapa ? `${l.etapa.toLowerCase()} ` : ''}há ${tempo(l.horas)}${l.obs ? ` · ${l.obs}` : ''}`)].join('\n');
  }
  async function copiarTexto(texto) {
    try { await navigator.clipboard.writeText(texto); } catch (e) {
      const ta = document.createElement('textarea'); ta.value = texto; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
  }
  // Confirma no próprio botão (sem janela para fechar).
  const confirmar = (b, txt, ms = 2500) => { if (!b) return; const antes = b.innerHTML; b.innerHTML = txt; b.disabled = true; setTimeout(() => { if (b.isConnected) { b.innerHTML = antes; b.disabled = false; } }, ms); };
  // Busca um pedido no WMS na hora (POST /api/wms/consultar-carga) e recarrega a aba.
  async function atualizarWms(btn) {
    const pedido = btn.dataset.mxaWms; const antes = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = '⏳ WMS…';
    try {
      const r = await apiFetch('/api/wms/consultar-carga', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ carga: pedido }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.erro || 'Não deu para consultar o WMS.');
      mostrarAlerta(j.msg || `Pedido ${pedido} atualizado.`, { tipo: j.achou ? 'sucesso' : 'aviso' });
      await carregar();
      if (!$('modalMesa')?.classList.contains('oculto') && String(fichaAtual) === String(pedido)) abrirFicha(pedido).catch(() => {});
    } finally { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = antes; } }
  }
  const linhaDe = (pedido) => (dadosAbas?.linhas || []).find((l) => String(l.pedido) === String(pedido));
  // Ações em lote, um pedido por vez; os que derem erro aparecem no fim.
  async function emLote(lista, fn, rotulo, { limpar = false } = {}) {
    let ok = 0; const falhas = [];
    for (const l of lista) { try { await fn(l); ok += 1; } catch (e) { falhas.push(`${l.pedido}: ${e.message}`); } }
    if (falhas.length) mostrarAlerta(`${rotulo}: ${ok} certo(s) e ${falhas.length} com erro.\n${falhas.slice(0, 8).join('\n')}`, { tipo: 'erro' });
    if (limpar) marcados.clear();
    await carregar();
  }
  async function priorizar(lista, ligar) {
    let motivo = null;
    if (ligar) { motivo = await pedirTexto(`Motivo da prioridade${lista.length > 1 ? ` dos ${lista.length} pedidos` : ''} (ex.: cliente chave, agendamento amanhã).`, { titulo: 'Pedido prioritário', textoOk: '⚡ Priorizar' }); if (motivo === null) return; }
    await emLote(lista, (l) => post('/prioridade', { pedido: l.pedido, ligar, motivo }), 'Prioridade');
  }
  const resolverLinhas = (lista) => emLote(lista, (l) => post('/pendencia', { chave: l.chave, resolver: true }), 'Resolvido', { limpar: true });
  function alternarMarca(pedido) { const k = String(pedido); if (marcados.has(k)) marcados.delete(k); else marcados.add(k); desenharAbas(); }
  function trocarAba(id) { if (!id || id === abaAtual) return; abaAtual = id; ls('aba', abaAtual); marcados.clear(); focoPed = null; carregar().catch(erro); }

  function ligarAbas() {
    const d = dadosAbas;
    let t = null;
    $('mxaBusca').addEventListener('input', (e) => { buscaAbas = e.target.value.trim(); clearTimeout(t); t = setTimeout(() => carregar().catch(erro), 500); });
    // Enter busca na hora (sem esperar a pausa da digitação).
    $('mxaBusca').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(t); buscaAbas = e.target.value.trim(); carregar().catch(erro); } });
    $('mxaAtualizar').addEventListener('click', () => carregar().catch(erro));
    $('mxaReint').addEventListener('change', (e) => { soReint = e.target.checked; carregar().catch(erro); });
    $('mxaFluxo').addEventListener('click', () => { fecharFicha(); modo = 'fluxo'; ls('modo', 'fluxo'); carregar().catch(erro); });
    $('mxaVolDet')?.addEventListener('click', (e) => { e.preventDefault(); detalheVolumetria(d); });
    $('mxaColDet')?.addEventListener('click', (e) => { e.preventDefault(); detalheColetado(d); });
    $('mxaCap')?.addEventListener('click', (e) => { e.preventDefault(); editarCapacidade({ capacidade: d.capacidade, capacidade_do_dia: d.capacidade_do_dia, capacidade_motivo: d.capacidade_motivo, capacidade_padrao: d.capacidade_padrao, capacidade_amanha: d.capacidade_amanha }); });
    $('mxaConfig')?.addEventListener('click', () => editarMotivos());
    $('mxaFechamento')?.addEventListener('click', () => fechamentoDia());
    $('mxaTv')?.addEventListener('click', () => abrirTv());
    $('mxaCobrarTodos')?.addEventListener('click', () => cobrarComercial());
    cont.querySelectorAll('[data-mxa-al]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); verAlerta(a.dataset.mxaAl); }));
    $('mxaAgrupar')?.addEventListener('change', (e) => { agrupar = e.target.value; ls('agrupar', agrupar); desenharAbas(); });
    cont.querySelectorAll('[data-mxa-grupo]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.mxaGrupo; let livre = Math.max(0, d.pode_mandar ?? Infinity);
      const chave = (l) => (agrupar === 'cidade' ? [l.cidade, l.uf].filter(Boolean).join('/') : l.transportadora) || '(sem ' + (agrupar === 'cidade' ? 'cidade' : 'transportadora') + ')';
      d.linhas.filter((l) => !l.bloqueio && !l.emitido && chave(l) === k).forEach((l) => { const v = l.vol_prev || l.volumes || 0; if (v <= livre) { marcados.add(String(l.pedido)); livre -= v; } });
      desenharAbas();
    }));
    // Pedir permissão de notificação do navegador (aviso "abriu espaço") na primeira vez que a Mesa abre.
    try { if (window.Notification && Notification.permission === 'default' && !ls('notifPedida')) { ls('notifPedida', '1'); Notification.requestPermission().catch(() => {}); } } catch (e) { /* sem notificação */ }
    $('mxaAvisoX')?.addEventListener('click', (e) => { e.preventDefault(); aviso = null; desenharAbas(); });
    cont.querySelectorAll('[data-mxa-ir]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); trocarAba(a.dataset.mxaIr); }));
    cont.querySelectorAll('[data-mxa-nf]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); window.abrirNotaDetalhe?.(Number(a.dataset.mxaNf)); }));
    // Exportar: Excel (esta aba ou todas) e PDF (esta aba), com os filtros da tela.
    const menuX = $('mxaExcelMenu');
    $('mxaExcelBtn').addEventListener('click', (e) => { e.stopPropagation(); menuX.classList.toggle('oculto'); });
    document.addEventListener('click', () => menuX?.classList.add('oculto'), { once: true });
    $('mxaExcelAba').addEventListener('click', () => { menuX.classList.add('oculto'); exportarExcelAbas([abaAtual]).catch(erro); });
    $('mxaExcelTodas').addEventListener('click', () => { menuX.classList.add('oculto'); exportarExcelAbas(ABAS_IDS).catch(erro); });
    $('mxaPdf').addEventListener('click', () => { menuX.classList.add('oculto'); exportarPdf(); });
    menuX.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => menuX.classList.add('oculto')));
    cont.querySelectorAll('[data-mxa-ord]').forEach((th) => th.addEventListener('click', () => {
      const c = th.dataset.mxaOrd; const o = lerOrdem(abaAtual);
      const novoO = o?.col !== c ? { col: c, dir: 'asc' } : o.dir === 'asc' ? { col: c, dir: 'desc' } : null;
      ls(`ordem.${abaAtual}`, novoO ? JSON.stringify(novoO) : ''); desenharAbas();
    }));
    cont.querySelectorAll('[data-mxa-aba]').forEach((b) => b.addEventListener('click', () => trocarAba(b.dataset.mxaAba)));
    cont.querySelectorAll('[data-mx-ped]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); focoPed = String(el.dataset.mxPed); abrirFicha(el.dataset.mxPed).catch(erro); }));
    // Clicar na linha põe o foco do teclado nela (e troca a ficha aberta ao lado).
    cont.querySelectorAll('.mxa-tab tr[data-ped]').forEach((tr) => tr.addEventListener('click', (e) => { if (!e.target.closest('[data-mx-ped], input, button, a, .mxa-editor')) focar(tr.dataset.ped, false); }));
    cont.querySelectorAll('[data-mxa-marca]').forEach((c) => c.addEventListener('change', () => { focoPed = String(c.dataset.mxaMarca); if (c.checked) marcados.add(c.dataset.mxaMarca); else marcados.delete(c.dataset.mxaMarca); desenharAbas(); }));
    $('mxaTodos')?.addEventListener('change', (e) => { const vis = linhasVisiveis(d.linhas); vis.forEach((l) => { if (e.target.checked) marcados.add(String(l.pedido)); else marcados.delete(String(l.pedido)); }); desenharAbas(); });
    // Filtros rápidos e vendedor.
    cont.querySelectorAll('[data-mxa-filtro]').forEach((b) => b.addEventListener('click', () => { filtroRap = b.dataset.mxaFiltro; ls('filtro', filtroRap); desenharAbas(); }));
    $('mxaVend')?.addEventListener('change', (e) => { vendSel = e.target.value; desenharAbas(); });
    cont.querySelectorAll('[data-mxa-vend]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); vendSel = vendSel === a.dataset.mxaVend ? '' : a.dataset.mxaVend; desenharAbas(); }));
    $('mxaSemFiltro')?.addEventListener('click', (e) => { e.preventDefault(); filtroRap = ''; vendSel = ''; ls('filtro', ''); desenharAbas(); });
    $('mxaCabe')?.addEventListener('click', () => { d.linhas.filter((l) => !l.bloqueio && l.cabe).forEach((l) => marcados.add(String(l.pedido))); desenharAbas(); });
    $('mxaLimpar')?.addEventListener('click', () => { marcados.clear(); desenharAbas(); });
    const emitir = async (lista, desfazer = false) => { await post('/emitir', { pedidos: lista, desfazer }); lista.forEach((p) => marcados.delete(String(p))); await carregar(); };
    $('mxaEmitirSel')?.addEventListener('click', () => emitir([...marcados]).catch(erro));
    cont.querySelectorAll('[data-mxa-wms]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); atualizarWms(b).catch(erro); }));
    cont.querySelectorAll('[data-mxa-desfazer]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); emitir([a.dataset.mxaDesfazer], true).catch(erro); }));
    cont.querySelectorAll('[data-mxa-resolver]').forEach((b) => b.addEventListener('click', () => { const l = d.linhas.find((x) => x.chave === b.dataset.mxaResolver); if (l) resolverLinhas([l]).catch(erro); }));
    // Ações na linha: copiar o pedido e ligar/desligar a prioridade.
    cont.querySelectorAll('[data-mxa-copiar]').forEach((b) => b.addEventListener('click', async () => { const l = linhaDe(b.dataset.mxaCopiar); if (!l) return; await copiarTexto(textoLista([l]).split('\n')[1].replace(/^- /, '')); confirmar(b, '✓'); }));
    cont.querySelectorAll('[data-mxa-prio]').forEach((b) => b.addEventListener('click', () => { const l = linhaDe(b.dataset.mxaPrio); if (l) priorizar([l], l.prioridade == null).catch(erro); }));
    // Observação rápida: grava a frase com um clique.
    cont.querySelectorAll('[data-mxa-rap]').forEach((b) => b.addEventListener('click', async (e) => { e.stopPropagation(); try { await salvarObs(b.dataset.ped, b.dataset.mxaRap); await carregar(); } catch (x) { erro(x); } }));
    // Ações em lote.
    cont.querySelectorAll('[data-mxa-lote]').forEach((b) => b.addEventListener('click', async () => {
      const lista = d.linhas.filter((l) => marcados.has(String(l.pedido)));
      const q = b.dataset.mxaLote;
      try {
        if (q === 'limpar') { marcados.clear(); desenharAbas(); return; }
        if (q === 'copiar') { await copiarTexto(textoLista(lista)); confirmar(b, `✓ Copiada (${lista.length}) — cole no e-mail ou WhatsApp`, 4000); return; }
        if (q === 'prio') { await priorizar(lista, true); return; }
        if (q === 'resolver') { await resolverLinhas(lista); return; }
        if (q === 'obs') {
          const texto = await pedirTexto(`Observação para os ${lista.length} pedido(s) marcados. Substitui a observação atual de cada um (a anterior fica no histórico).`, { titulo: 'Mesma observação', textoOk: '📝 Gravar' });
          if (texto === null || !String(texto).trim()) return;
          await emLote(lista, (l) => salvarObs(l.pedido, texto), 'Observação');
        }
      } catch (x) { erro(x); }
    }));
    cont.querySelectorAll('[data-mxa-hist]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); mostrarHistorico(b.dataset.mxaHist, b).catch(erro); }));
    cont.querySelectorAll('.mxa-obsc.editavel').forEach((c) => c.addEventListener('click', (e) => { if (e.target.closest('[data-mxa-hist], [data-mxa-rap]') || c.querySelector('.mxa-editor')) return; editarObsLinha(c, d.linhas.find((l) => String(l.pedido) === c.dataset.mxaObs)).catch(erro); }));
    $('mxaCopiar')?.addEventListener('click', async () => {
      await copiarTexto(textoLista(d.linhas));
      confirmar($('mxaCopiar'), `✓ Copiada (${d.linhas.length} pedido(s)) — cole no e-mail ou WhatsApp`, 4000);
    });
  }

  // ---------- Teclado e ficha ao lado (visão em abas) ----------
  let tFicha = null;
  const fichaLateralAberta = () => !!document.querySelector('#modalMesa.mx-lateral:not(.oculto)');
  function fecharFicha() {
    const m = $('modalMesa'); if (m) m.classList.add('oculto');
    document.body.classList.remove('mx-lat-aberta');
    cont.querySelectorAll('.mxa-tab tr.mxa-aberta').forEach((tr) => tr.classList.remove('mxa-aberta'));
  }
  const trDe = (pedido) => (pedido ? cont.querySelector(`.mxa-tab tr[data-ped="${CSS.escape(String(pedido))}"]`) : null);
  function focar(pedido, rolar = true) {
    focoPed = pedido ? String(pedido) : null;
    cont.querySelectorAll('.mxa-tab tr.mxa-foco').forEach((tr) => tr.classList.remove('mxa-foco'));
    const tr = trDe(focoPed);
    if (!tr) return;
    tr.classList.add('mxa-foco'); if (rolar) tr.scrollIntoView({ block: 'nearest' });
    // Com a ficha aberta ao lado, ela acompanha a linha.
    if (fichaLateralAberta() && fichaAtual !== focoPed) { clearTimeout(tFicha); const p = focoPed; tFicha = setTimeout(() => { if (focoPed === p) abrirFicha(p).catch(erro); }, 350); }
  }
  const outraJanela = () => !!document.querySelector('#mxaHistPop, .mxa-editor, .dlg-fundo')
    || [...document.querySelectorAll('.modal-overlay')].some((m) => !m.classList.contains('oculto') && !m.classList.contains('mx-lateral') && getComputedStyle(m).display !== 'none');
  document.addEventListener('keydown', (e) => {
    if (modo !== 'abas' || sec.classList.contains('oculto') || !dadosAbas || e.ctrlKey || e.metaKey || e.altKey) return;
    const alvo = e.target;
    if (alvo && (/^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName) || alvo.isContentEditable)) {
      if (e.key === 'Escape' && alvo.id === 'mxaBusca') alvo.blur();
      if (alvo.type !== 'checkbox') return;
    }
    if (outraJanela()) return;
    const k = e.key;
    const trs = [...cont.querySelectorAll('.mxa-tab tr[data-ped]')];
    const i = trs.findIndex((tr) => tr.dataset.ped === focoPed);
    if (k === 'ArrowDown' || k === 'j') { e.preventDefault(); const n = trs[Math.min(trs.length - 1, i + 1)]; if (n) focar(n.dataset.ped); } else if (k === 'ArrowUp' || k === 'k') { e.preventDefault(); const n = trs[Math.max(0, i - 1)]; if (n) focar(n.dataset.ped); } else if (k === ' ' && focoPed) { e.preventDefault(); alternarMarca(focoPed); } else if (k === 'Enter' && focoPed) { e.preventDefault(); abrirFicha(focoPed).catch(erro); } else if ((k === 'o' || k === 'O') && focoPed && podeEditar()) { e.preventDefault(); trDe(focoPed)?.querySelector('.mxa-obsc.editavel')?.click(); } else if ((k === 'r' || k === 'R') && focoPed && abaAtual !== 'emitir' && abaAtual !== 'todos') { e.preventDefault(); const l = linhaDe(focoPed); if (l) resolverLinhas([l]).catch(erro); } else if (/^[0-7]$/.test(k)) { e.preventDefault(); const ab = k === '0' ? 'todos' : ABAS_IDS[Number(k) - 1]; setTimeout(() => { if (Date.now() > leituraAte) trocarAba(ab); }, 90); } else if (k === '/') { e.preventDefault(); $('mxaBusca')?.focus(); } else if (k === 'Escape' && fichaLateralAberta()) { fecharFicha(); }
  });
  // Saiu da Mesa: fecha a ficha ao lado.
  new MutationObserver(() => { if (sec.classList.contains('oculto') && fichaLateralAberta()) fecharFicha(); }).observe(sec, { attributes: true, attributeFilter: ['class'] });

  // ---------- Observação do pedido: edição na linha e histórico (a mesma da tela Pedidos e da ficha) ----------
  const OBS_VELHA = 3; // dias: a data da observação fica vermelha
  let frasesObs = null;
  const frases = async () => { if (!frasesObs) { const r = await apiFetch('/api/pedidos/frases'); frasesObs = (await r.json().catch(() => ({}))).frases || []; } return frasesObs; };
  async function salvarObs(pedido, texto) {
    const r = await apiFetch(`/api/pedidos/observacao/${encodeURIComponent(pedido)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || 'Erro ao salvar a observação.');
    return j;
  }
  // Caixinha de edição dentro do elemento (linha da aba ou ficha). depois(): o que fazer ao salvar (recarregar).
  async function editorObs(alvo, pedido, valor, depois) {
    const lista = await frases().catch(() => []);
    alvo.innerHTML = `<div class="mxa-editor"><textarea maxlength="500" rows="2" placeholder="Ex.: agendado para 17/12">${esc(valor || '')}</textarea>
      ${lista.length ? `<div class="mxa-chips">${lista.map((t) => `<button type="button" data-frase="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
      <div class="mxa-ed-pe"><span>Enter salva · Esc cancela${valor ? ' · <a href="#" data-apagar>apagar</a>' : ''}</span><span><button type="button" class="mxa-btn" data-cancelar>Cancelar</button> <button type="button" class="mxa-btn prim" data-salvar>Salvar</button></span></div></div>`;
    const ta = alvo.querySelector('textarea'); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
    const fechar = () => depois(false);
    const gravar = async (t) => { try { await salvarObs(pedido, t); depois(true); } catch (e) { erro(e); } };
    alvo.querySelectorAll('[data-frase]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); ta.value = ta.value.trim() ? `${ta.value.trim()} · ${b.dataset.frase}` : b.dataset.frase; ta.focus(); }));
    alvo.querySelector('[data-cancelar]').addEventListener('click', (e) => { e.stopPropagation(); fechar(); });
    alvo.querySelector('[data-salvar]').addEventListener('click', (e) => { e.stopPropagation(); gravar(ta.value); });
    alvo.querySelector('[data-apagar]')?.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); gravar(''); });
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); }
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); gravar(ta.value); }
    });
    alvo.querySelector('.mxa-editor').addEventListener('click', (e) => e.stopPropagation());
  }
  async function editarObsLinha(celula, l) {
    if (!l) return;
    await editorObs(celula, l.pedido, l.obs, (salvou) => { if (salvou) carregar().catch(erro); else desenharAbas(); });
  }
  async function historicoObs(pedido) {
    const r = await apiFetch(`/api/pedidos/observacao/${encodeURIComponent(pedido)}/historico`);
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || 'Erro ao ler o histórico.');
    return j.historico || [];
  }
  const itensHist = (h) => {
    const atual = h.findIndex((x) => x.origem === 'observacao');
    return h.map((x, i) => `<div class="mxa-hit${i === atual && x.texto ? ' atual' : ''}${x.texto ? '' : ' removida'}">${x.texto ? esc(x.texto) : 'observação removida'}
      <small>${esc(dh(x.em))}${x.usuario_nome ? ` · ${esc(x.usuario_nome)}` : ''}${i === atual && x.texto ? ' (atual)' : ''}${x.origem === 'motivo' ? ' · era o motivo da Mesa' : ''}</small></div>`).join('') || '<small>Sem histórico.</small>';
  };
  async function mostrarHistorico(pedido, botao) {
    document.getElementById('mxaHistPop')?.remove();
    const h = await historicoObs(pedido);
    const pop = document.createElement('div'); pop.id = 'mxaHistPop'; pop.className = 'mxa-hist-pop';
    pop.innerHTML = `<div class="mxa-hist-cab"><b>Histórico da observação · pedido ${esc(pedido)}</b><span data-fechar>✕</span></div>${itensHist(h)}`;
    document.body.appendChild(pop);
    const r = (botao.closest('.mxa-obsc') || botao).getBoundingClientRect(); const w = pop.offsetWidth;
    pop.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w))}px`;
    pop.style.top = `${Math.min(window.innerHeight - pop.offsetHeight - 8, r.bottom + 6)}px`;
    const sair = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !pop.contains(e.target) || e.target.closest('[data-fechar]')) { pop.remove(); document.removeEventListener('click', sair, true); document.removeEventListener('keydown', sair); } };
    setTimeout(() => { document.addEventListener('click', sair, true); document.addEventListener('keydown', sair); }, 0);
  }

  // ---------- Exportar (Excel e PDF) ----------
  // Colunas de cada aba: [título, valor no PDF, valor no Excel (opcional; senão o do PDF)].
  const libTxt = (l) => [l.liberacoes > 1 ? `${l.liberacoes}ª lib. e-mail` : '', (l.integracoes || []).length > 1 ? `${l.integracoes.length}ª lib. WMS` : ''].filter(Boolean).join(' · ');
  const emit = (l) => (l.emitido ? `${l.emitido.usuario_nome || ''} ${dh(l.emitido.em)}`.trim() : '');
  const horasN = (l) => (l.horas == null ? null : Math.round(l.horas * 10) / 10);
  const COLS_EXP = (aba) => {
    const base = [['Pedido', (l) => l.pedido], ['Cliente', (l) => l.cliente_completo || l.cliente || ''], ['Nome curto', (l) => l.nome_curto || ''], ['Volumes', (l) => l.volumes ?? '', (l) => l.volumes ?? null],
      ['Valor', (l) => (l.valor != null ? num(l.valor, 2) : ''), (l) => l.valor ?? null], ['Vendedor', (l) => l.vendedor || ''], ['Mercus', (l) => l.mercus || '']];
    const tempoCol = (t) => [t, (l) => tempo(l.horas), horasN];
    const libEtq = [['Liberação comercial', (l) => dh(l.lib_comercial).replace('—', '')], ['Etiquetas impressas em', (l) => dh(l.etq_em).replace('—', '')], ['Impressas por', (l) => l.etq_por || ''], ['Impressão', (l) => (l.etq_tipo === 'mapa' ? 'Mapa' : l.etq_em || l.etq_por ? 'Etiquetas' : '')]];
    const fim = [['Observação', (l) => l.obs || ''], ['Observação em', (l) => (l.obs ? `${dh(l.obs_em).replace('—', '')}${l.obs_por ? ` · ${l.obs_por}` : ''}`.trim() : '')], ['2ª liberação', libTxt]];
    const x = {
      todos: [['Etapa', (l) => (l.etapa_aba ? `${ABAS_IDS.indexOf(l.etapa_aba) + 1} ${NOME_CURTO[l.etapa_aba]}` : l.etapa || '')], ['Data do pedido', (l) => dia(l.data_pedido)], ['NF', (l) => l.nf || ''], ['Emissão NF', (l) => dia(l.emissao_nf)], ['Transportadora', (l) => l.transportadora || ''], ['Saída', (l) => dia(l.data_saida)], ['Entrega', (l) => dia(l.data_entrega)]],
      sem_lib: [tempoCol('No WMS há'), ['Situação no WMS', (l) => l.status_wms || ''], ['Fora do WMS', (l) => (l.no_wms ? '' : 'Sim')]],
      emitir: [tempoCol('Liberado há'), ['Acumulado', (l) => l.acumulado ?? '', (l) => l.acumulado ?? null], ['Cabe', (l) => (l.emitido ? 'Já emitido' : l.bloqueio ? `Bloqueado: ${l.bloqueio}` : l.cabe ? 'Sim' : 'Não')], ['Emitido por', emit]],
      sep_sem: [...libEtq, tempoCol('Em separação há'), ['Emitido na mesa por', emit]],
      sep_com: [...libEtq, tempoCol('Separando há'), ['Separador', (l) => l.separador || '']],
      nao_conferiu: [['Etapa', (l) => l.etapa || ''], tempoCol('Parado há'), ['Separador', (l) => l.separador || ''], ['Conferente', (l) => l.conferente || '']],
      nao_faturou: [['Etapa', (l) => l.etapa || ''], tempoCol('Finalizado há'), ['NF no ERP', (l) => l.nf || '']],
      cancelados: [['Cancelado no', (l) => l.onde || ''], ['Situação no WMS', (l) => l.status_wms || ''], ['Alerta', (l) => (l.alerta ? 'Cancelado no ERP e ainda ativo no WMS: cancelar no WMS' : '')], ['Emitido por', emit]],
    }[aba] || [];
    return [...base, ...x, ...fim];
  };
  const nomeAba = (id) => (id === 'todos' ? 'Todos os pedidos' : (dadosAbas.abas.find((a) => a.id === id) || {}).nome || id);
  const filtrosTxt = () => [buscaAbas ? `busca "${buscaAbas}"` : '', soReint ? 'só 2ª liberação' : ''].filter(Boolean).join(' · ');
  // Pedidos marcados (caixinhas) na aba atual: o Excel e o PDF levam só eles; sem nenhum marcado, a aba inteira.
  const doMarcados = (ls) => (selExp() ? ls.filter((l) => marcados.has(String(l.pedido))) : ls);
  const selExp = () => (dadosAbas?.linhas || []).filter((l) => marcados.has(String(l.pedido))).length;
  async function linhasDa(aba) {
    // Na ordem escolhida na tela (título da coluna), quando houver.
    if (aba === abaAtual) return ordenar(dadosAbas.linhas, lerOrdem(aba));
    return ordenar((await api(`/abas?${new URLSearchParams({ aba, busca: buscaAbas, reint: soReint ? '1' : '' })}`)).linhas, lerOrdem(aba));
  }
  // Nome da planilha no Excel (até 31 letras).
  const FOLHA = { todos: 'Todos os pedidos', sem_lib: '1 Sem e-mail do comercial', emitir: '2 Liberados pelo comercial', sep_sem: '3 Separação sem separador', sep_com: '4 Separação com separador',
    nao_conferiu: '5 Em conferência', nao_faturou: '6 Finalizados (sem nota)', cancelados: '7 Cancelados' };
  async function exportarExcelAbas(abas) {
    const folhas = [];
    for (const aba of abas) {
      // Uma aba só: com pedidos marcados, só eles. Todas as abas: tudo.
      const ls = abas.length === 1 && aba === abaAtual ? doMarcados(await linhasDa(aba)) : await linhasDa(aba); const cols = COLS_EXP(aba);
      folhas.push({ nome: FOLHA[aba] || nomeAba(aba).slice(0, 31), colunas: cols.map((c) => (c[2] && /há$/.test(c[0]) ? `${c[0]} (horas)` : c[0])), linhas: ls.map((l) => cols.map((c) => (c[2] ? c[2](l) : c[1](l)))) });
    }
    const quando = dadosAbas.agora.replace(/[: ]/g, '-');
    await window.exportarExcel(`mesa-de-operacao-${abas.length === 1 ? abas[0] + (selExp() ? '-marcados' : '') : 'todas'}-${quando}`, folhas);
  }
  function exportarPdf() {
    const d = { ...dadosAbas, linhas: doMarcados(ordenar(dadosAbas.linhas, lerOrdem(abaAtual))) }; const cols = COLS_EXP(abaAtual);
    const w = window.open('', '_blank'); if (!w) { mostrarAlerta('Libere as janelas (pop-ups) deste site para gerar o PDF.', { tipo: 'erro' }); return; }
    const cap = d.capacidade == null ? '' : `Controle de volumetria: pode liberar ${num(Math.max(0, d.pode_mandar))} vol. (capacidade ${num(d.capacidade)}, em processo ${num(d.na_expedicao)} vol.)${d.coletado_hoje ? ` · coletado hoje ${num(d.coletado_hoje.volumes)} vol. em ${num(d.coletado_hoje.mapas.length)} mapa(s)` : ''}`;
    w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Mesa de operação — ${esc(nomeAba(abaAtual))}</title><style>
      @page { size: A4 landscape; margin: 10mm; } body { font-family: Arial, Helvetica, sans-serif; font-size: 11px; color: #111; margin: 0; }
      @media screen { body { padding: 18px; } } .acoes { margin-bottom: 10px; } @media print { .acoes { display: none; } }
      h1 { font-size: 16px; margin: 0 0 2px; } .sub { color: #555; margin: 0 0 8px; } table { width: 100%; border-collapse: collapse; }
      th, td { border: 1px solid #bbb; padding: 3px 5px; text-align: left; vertical-align: top; } th { background: #eee; font-size: 10px; } tr.verm td { color: #b91c1c; } tr.alerta td { background: #fee2e2; }
      td.n { text-align: right; white-space: nowrap; }
    </style></head><body><div class="acoes"><button onclick="window.print()">Imprimir / Salvar em PDF</button> <small>No destino da impressão, escolha "Salvar como PDF".</small></div>
      <h1>Mesa de operação — ${esc(nomeAba(abaAtual))} (${d.linhas.length} pedido(s)${selExp() ? ' marcados' : ''})</h1>
      <p class="sub">${esc(dh(d.agora))}${filtrosTxt() ? ` · ${esc(filtrosTxt())}` : ''}${cap ? ` · ${esc(cap)}` : ''}</p>
      <table><thead><tr>${cols.map((c) => `<th>${esc(c[0])}</th>`).join('')}</tr></thead><tbody>
      ${d.linhas.map((l) => `<tr class="${l.alerta ? 'alerta' : l.vermelho ? 'verm' : ''}">${cols.map((c) => `<td class="${['Volumes', 'Acumulado'].includes(c[0]) ? 'n' : ''}">${esc(c[1](l))}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}">Nada nesta aba.</td></tr>`}
      </tbody></table></body></html>`);
    w.document.close();
  }

  // Motivos prontos (um por linha) e limite em horas de cada aba.
  async function editarMotivos() {
    const d = dadosAbas;
    let m = $('modalMxaCfg');
    if (!m) {
      m = document.createElement('div'); m.className = 'modal-overlay'; m.id = 'modalMxaCfg';
      m.innerHTML = '<div class="painel modal-card" style="width:100%; max-width:640px; max-height:94vh; overflow-y:auto; padding:22px 24px;" id="mxaCfgCard"></div>';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-cfg-fechar]')) m.classList.add('oculto'); });
    }
    m.classList.remove('oculto');
    $('mxaCfgCard').innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center;"><h3 style="margin:0;">Limites e avisos</h3><span style="cursor:pointer; font-size:18px;" data-cfg-fechar>✕</span></div>
      <p style="font-size:12.5px; color:var(--texto-fraco); margin:6px 0 10px;">Em cada aba, o limite em horas para o pedido ficar vermelho (0 = não fica). As anotações ficam na observação do pedido (frases prontas na janela da observação).</p>
      ${d.abas.map((a) => `<div style="margin-bottom:12px;"><div style="display:flex; justify-content:space-between; align-items:center;"><b style="font-size:13.5px;">${esc(a.nome)}</b>
          ${a.id === 'cancelados' ? '' : `<label style="font-size:12.5px;">vermelho depois de <input type="number" min="0" max="720" step="0.5" data-cfg-lim="${a.id}" value="${esc(d.limites[a.id])}" style="width:70px;"> h</label>`}</div>
          </div>`).join('')}
      <h4 style="margin:16px 0 8px; font-size:13.5px;">Avisos e previsão</h4>
      <div class="mxa-ajustes">
        <label>Faturado sem mapa sai do controle de volumetria (e vira alerta) depois de <input type="number" min="0" max="60" data-cfg-aj="dias_sem_mapa" value="${esc(d.ajustes?.dias_sem_mapa ?? 5)}"> dias <small>(0 = conta até ter o mapa)</small></label>
        <label>Fim do expediente da expedição, para a previsão do dia: <input type="number" min="1" max="24" step="0.5" data-cfg-aj="fim_expediente" value="${esc(d.ajustes?.fim_expediente ?? 18)}"> h</label>
        <label>Avisar "abriu espaço" quando couberem pelo menos <input type="number" min="1" data-cfg-aj="aviso_liberar" value="${esc(d.ajustes?.aviso_liberar ?? 20)}"> vol.</label>
      </div>
      <div style="display:flex; gap:8px; justify-content:flex-end;"><button class="btn btn-secundario" data-cfg-fechar style="width:auto;">Cancelar</button><button class="btn btn-primario" id="cfgSalvar" style="width:auto;">Salvar</button></div>`;
    $('cfgSalvar').addEventListener('click', async () => {
      const motivos = {}; const limites = {};
      Object.assign(motivos, d.motivos || {});
      m.querySelectorAll('[data-cfg-lim]').forEach((t) => { limites[t.dataset.cfgLim] = t.value || 0; });
      const ajustes = {}; m.querySelectorAll('[data-cfg-aj]').forEach((t) => { ajustes[t.dataset.cfgAj] = t.value; });
      try { await api('/abas/config', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ motivos, limites, ajustes }) }); m.classList.add('oculto'); await carregar(); } catch (e) { erro(e); }
    });
  }

  function coluna(c) {
    return `<div class="mx-col">
      <div class="mx-col-cab"><b>${esc(c.nome)}</b><span class="mx-qtd">${num(c.total)}</span>${c.volumes ? `<span class="mx-vol" title="Volumes (etiquetas) dos pedidos desta coluna">${num(c.volumes)} vol.</span>` : ''}
        <small>${c.fora ? `<span class="mx-txt-ruim">${c.fora} fora do prazo</span> · ` : ''}${c.media_horas != null ? `média ${tempo(c.media_horas)}` : ''}${c.limite ? ` · limite ${c.limite} h` : ''}</small></div>
      <div class="mx-cartoes">${c.cartoes.map((x) => `<div class="mx-cartao mx-${x.cor}${x.prioridade ? ' mx-prio' : ''}" data-mx-ped="${esc(x.pedido)}" title="${esc([x.cliente, x.destino, x.transportadora, x.obs].filter(Boolean).join(' · '))}">
          <div class="mx-l1"><b>${x.prioridade ? '⚡ ' : ''}${esc(x.pedido)}${reint(x.integracoes, x.expedicoes)}</b><span class="mx-tempo">${tempo(x.horas)}</span></div>
          <div class="mx-l2">${esc(x.cliente || '—')}</div>
          ${x.peso || x.volumes || x.liberacoes > 1 ? `<div class="mx-l3">${[x.liberacoes > 1 ? `<span class="pd-relib">${x.liberacoes}ª lib.</span>` : '', x.volumes ? `${num(x.volumes)} vol.` : '', x.peso ? `${num(x.peso)} kg` : ''].filter(Boolean).join(' · ')}</div>` : ''}
          ${x.obs ? `<div class="mx-obs" title="${esc(x.obs)}">📝 ${esc(x.obs)}</div>` : ''}
          ${x.pessoa ? `<div class="mx-l3" title="${esc(x.pessoa)}">👤 ${esc(curto(x.pessoa))}</div>` : ''}</div>`).join('')
        || '<div class="mx-vazio">—</div>'}${c.total > c.cartoes.length ? `<div class="mx-vazio">+ ${num(c.total - c.cartoes.length)} pedido(s)</div>` : ''}</div></div>`;
  }

  function excecoes() {
    const d = dados; const eu = usuario?.nome;
    let ls2 = d.excecoes;
    if (filtro.regra) ls2 = ls2.filter((e) => e.regra === filtro.regra);
    if (filtro.minhas) ls2 = ls2.filter((e) => e.tratativa?.responsavel_nome === eu && e.tratativa?.status !== 'resolvida');
    const semDono = d.excecoes.filter((e) => !e.tratativa?.responsavel_nome).length;
    return `<div class="mx-exc-cab"><b>O que fazer agora</b><span class="mx-qtd">${num(d.total_excecoes)}</span><small>${num(semDono)} sem dono</small></div>
      <div class="mx-chips"><button class="pd-chip${!filtro.regra && !filtro.minhas ? ' ativo' : ''}" data-mx-regra="">Todas</button>
        <button class="pd-chip${filtro.minhas ? ' ativo' : ''}" data-mx-minhas>👤 Minhas</button>
        ${d.regras.filter((r) => d.resumo_excecoes[r.id]).map((r) => `<button class="pd-chip mx-g${r.gravidade}${filtro.regra === r.id ? ' ativo' : ''}" data-mx-regra="${r.id}">${esc(r.nome)} <b>${d.resumo_excecoes[r.id]}</b></button>`).join('')}</div>
      <div class="mx-lista">${ls2.map((e) => {
        const t = e.tratativa; const meu = t?.responsavel_nome && t.responsavel_nome === eu;
        const ult = (t?.comentarios || []).filter((c) => !/^(Assumiu|Soltou|Reabriu)$/.test(c.texto)).slice(-1)[0];
        return `<div class="mx-exc mx-g${e.gravidade}">
          <div class="mx-l1"><span><b>${esc(e.nome)}</b></span><span class="mx-tempo">${e.horas != null ? `há ${tempo(e.horas)}` : ''}</span></div>
          <div class="mx-l2"><a href="#" data-mx-ped="${esc(e.pedido)}">${e.prioridade ? '⚡ ' : ''}${esc(e.pedido)}</a> · ${esc(e.cliente || '—')} <small>(${esc(e.situacao)})</small></div>
          <div class="mx-l3">➜ ${esc(e.acao)}</div>
          ${e.obs ? `<div class="mx-obs" title="${esc(e.obs)}">📝 ${esc(e.obs)}</div>` : ''}
          ${e.sem_lib && e.regra !== 'sem_lib_comercial' ? '<div class="mx-sem-email">⚠ Sem e-mail de liberação do comercial</div>' : ''}
          ${ult ? `<div class="mx-l3">💬 ${esc(ult.por)}: ${esc(ult.texto)}</div>` : ''}
          <div class="mx-acoes">${t?.responsavel_nome ? `<span class="mx-dono${meu ? ' meu' : ''}">👤 ${esc(t.responsavel_nome)}</span>` : '<span class="mx-dono sem">sem dono</span>'}
            ${meu ? `<button data-mx-acao="soltar" data-chave="${esc(e.chave)}">Soltar</button>` : `<button data-mx-acao="assumir" data-chave="${esc(e.chave)}">Assumir</button>`}
            <button data-mx-acao="comentar" data-chave="${esc(e.chave)}" title="Comentar">Comentar</button>
            <button data-mx-acao="resolver" data-chave="${esc(e.chave)}" class="mx-ok" title="Resolvida (some da fila; se continuar assim por mais 24 h, volta)">✓ Resolver</button></div></div>`;
      }).join('') || '<div class="mx-vazio">Nada pendente aqui. 👍</div>'}</div>`;
  }

  function ligar() {
    const t = {};
    [['mxCli', 'cliente'], ['mxTransp', 'transportadora'], ['mxUf', 'uf']].forEach(([id, k]) => $(id).addEventListener('input', (e) => {
      filtro[k] = e.target.value.trim(); clearTimeout(t[k]); t[k] = setTimeout(() => carregar().catch(erro), 500);
    }));
    $('mxPrio').addEventListener('change', (e) => { filtro.so_prioridade = e.target.checked; carregar().catch(erro); });
    $('mxAtualizar').addEventListener('click', () => carregar().catch(erro));
    $('mxModoAbas').addEventListener('click', () => { modo = 'abas'; ls('modo', 'abas'); carregar().catch(erro); });
    $('mxTela').addEventListener('click', alternarTela);
    $('mxCap')?.addEventListener('click', (e) => { e.preventDefault(); editarCapacidade(); });
    $('mxFila').addEventListener('click', () => { semFila = !semFila; ls('semFila', semFila ? '1' : '0'); desenhar(); });
    cont.querySelectorAll('[data-mx-ped]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); abrirFicha(el.dataset.mxPed).catch(erro); }));
    cont.querySelectorAll('[data-mx-regra]').forEach((b) => b.addEventListener('click', () => { filtro.regra = b.dataset.mxRegra; filtro.minhas = false; desenhar(); }));
    cont.querySelector('[data-mx-minhas]')?.addEventListener('click', () => { filtro.minhas = !filtro.minhas; filtro.regra = ''; desenhar(); });
    cont.querySelectorAll('[data-mx-acao]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); acao(b.dataset.mxAcao, b.dataset.chave).catch(erro); }));
  }

  async function acao(qual, chave, depois = carregar) {
    let texto = null;
    if (qual === 'comentar') { texto = await pedirTexto('Comentário (ex.: "cobrei o faturamento, sai até 15h").', { titulo: 'Comentar', multilinha: true, textoOk: 'Comentar' }); if (!texto) return; }
    if (qual === 'resolver') { texto = await pedirTexto('O que foi feito? (opcional)', { titulo: 'Resolver', textoOk: '✓ Resolver' }); if (texto === null) return; }
    await post('/excecao', { chave, acao: qual, texto });
    await depois();
  }

  // Tela cheia: só o painel (sem menu), para um monitor; Esc ou o botão saem.
  function alternarTela() {
    const ligado = document.body.classList.toggle('mx-tv');
    if (ligado) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    ls('tv', ligado ? '1' : '0');
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) document.body.classList.remove('mx-tv'); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('mx-tv')) document.body.classList.remove('mx-tv'); });

  // Leitura (leitor de código de barras): número do pedido abre a ficha; a chave da NF-e (44 dígitos) procura no cartão Todos.
  const abrirCodigo = (cod) => {
    const t = String(cod || '').trim(); const dig = t.replace(/\D/g, '');
    if (dig.length === 44) { buscaAbas = dig; abaAtual = 'todos'; ls('aba', abaAtual); marcados.clear(); focoPed = null; carregar().catch(erro); return; }
    abrirFicha(dig && dig.length <= 12 ? dig.replace(/^0+(?=\d)/, '') : t).catch(erro);
  };
  // Leitor de código de barras: os leitores "digitam" muito rápido e mandam Enter. Com a Mesa aberta e fora de um campo,
  // a leitura do número do pedido (ou da chave da nota) abre direto, sem clicar na busca.
  let bip = ''; let bipUlt = 0; let leituraAte = 0;
  document.addEventListener('keydown', (e) => {
    if (sec.classList.contains('oculto') || e.ctrlKey || e.metaKey || e.altKey) return;
    const a = e.target; if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
    const agora = Date.now();
    if (agora - bipUlt > 60) bip = '';
    // Segunda tecla em menos de 60 ms: é o leitor; as teclas não valem como atalho (aba, marcar, observação...).
    else if (bip) { leituraAte = agora + 300; if (e.key !== 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); } }
    bipUlt = agora;
    if (e.key === 'Enter') { if (bip.length >= 4) { e.preventDefault(); e.stopImmediatePropagation(); const c = bip; bip = ''; abrirCodigo(c); } bip = ''; return; }
    if (e.key.length === 1) bip += e.key;
  }, true);
  // Avisos do sino: abre a Mesa no ponto do aviso.
  async function alvo(qual) {
    if (modo !== 'abas') { modo = 'abas'; ls('modo', 'abas'); }
    if (qual === 'emitir' || qual === 'atrasados' || qual === 'agendados' || qual === 'semmapa') {
      if (qual === 'emitir' && abaAtual !== 'emitir') { abaAtual = 'emitir'; ls('aba', abaAtual); }
      await carregar().catch(erro);
      if (qual !== 'emitir') verAlerta(qual);
    }
  }

  // ---------- Ficha do pedido: linha do tempo, prioridade e tratativas ----------
  // Andamento da conferência (lido da OS do WMS): Box, etiquetas conferidas/pendentes, % e as etiquetas pendentes deste pedido.
  let fichaAtual = null;
  const confEmAberto = (p) => !!p.exp_wms && !p.conf_fim && !p.cancelado && (!!p.conf_inicio || !!p.sep_fim || /CONFER/i.test(p.status_wms || ''));
  function blocoConf(p, lendo) {
    // Conferência finalizada (OS/histórico): o quadro de etiquetas do WMS pode continuar com "pendente" (o coletor não baixa);
    // mostra só o fim, quem conferiu e o box.
    if (p.conf_fim) {
      return `<div class="mx-conf"><div class="mx-conf-num">${p.box ? `<span>📦 Box <b>${esc(p.box)}</b></span>` : ''}<span class="mx-txt-bom">✔ Conferência finalizada em <b>${esc(dh(p.conf_fim))}</b>${p.conferente ? ` por <b>${esc(p.conferente)}</b>` : ''}</span></div>
        ${p.etq_pendentes > 0 ? `<small class="mx-conf-fonte">O quadro de etiquetas do WMS ainda mostra ${num(p.etq_pendentes)} pendente(s); vale o fim da conferência registrado na OS.</small>` : ''}</div>`;
    }
    const tem = p.box || p.etq_conferidas != null || p.etq_pendentes != null || p.etq_pendentes_lista;
    if (!tem && !lendo) return '';
    const total = p.etq_conferidas != null && p.etq_pendentes != null ? p.etq_conferidas + p.etq_pendentes : null;
    const pct = p.conferencia_pct != null ? Number(p.conferencia_pct) : (total ? (p.etq_conferidas / total) * 100 : null);
    const todas = Array.isArray(p.etq_pendentes_lista) ? p.etq_pendentes_lista : null;
    const doPedido = todas && todas.some((x) => x.pedido || x.carga) ? todas.filter((x) => String(x.pedido || x.carga) === String(p.pedido)) : todas;
    const outros = todas && doPedido ? todas.length - doPedido.length : 0;
    return `<div class="mx-conf">
      ${tem ? `<div class="mx-conf-num">${p.box ? `<span>📦 Box <b>${esc(p.box)}</b></span>` : ''}
        ${p.etq_conferidas != null ? `<span>✔ <b>${num(p.etq_conferidas)}</b>${total != null ? ` de ${num(total)}` : ''} conferidas</span>` : ''}
        ${p.etq_pendentes != null ? `<span class="${p.etq_pendentes ? 'mx-txt-ruim' : 'mx-txt-bom'}">⏳ <b>${num(p.etq_pendentes)}</b> pendente(s)</span>` : ''}
        ${pct != null ? `<span><b>${num(pct, 2)}%</b> conferido</span>` : ''}</div>
      ${pct != null ? `<div class="mx-conf-barra"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>` : ''}
      ${doPedido && doPedido.length ? `<div class="mx-conf-pend"><b>Etiquetas pendentes de conferência${outros ? ' deste pedido' : ''}:</b>${doPedido.map((x) => `<div>🏷 ${esc(x.etiqueta || '')} · <b>${esc(x.produto || '—')}</b> ${esc(x.descricao || '')}${x.volume ? ` <small>(${esc(x.volume)})</small>` : ''}</div>`).join('')}</div>`
        : p.etq_pendentes > 0 && !lendo ? '<div class="mx-conf-pend"><small>Não consegui ler quais etiquetas estão pendentes (Visualizar Etiquetas).</small></div>' : ''}
      ${outros ? `<small>+ ${outros} etiqueta(s) pendente(s) de outros pedidos da expedição ${esc(p.exp_wms)}.</small>` : ''}` : ''}
      <small class="mx-conf-fonte">${lendo ? '⟳ lendo a conferência no WMS…' : `Expedição ${esc(p.exp_wms || '—')}${p.conf_lida_em ? ` · lido do WMS em ${esc(dh(p.conf_lida_em))}` : ''} (os números são da expedição)`}</small></div>`;
  }

  // Sem o apontamento do separador no WMS (tela Definir Equipe de Separação): conferência já feita ou só o status EM SEPARACAO.
  const semApontamento = (p) => (p.sep_inicio || p.cancelado ? ''
    : p.conf_inicio || p.conf_fim ? '<div class="mx-etq nao">⚠ O separador não deu entrada na separação no WMS (Definir Equipe de Separação), mas a conferência já foi feita.</div>'
      : /SEPARA/i.test(p.status_wms || '') ? '<div class="mx-etq nao">⚠ Sem separador apontado no WMS: definir a equipe na tela Definir Equipe de Separação.</div>' : '');
  // Separação por mapa (sem etiqueta): no WMS sai "Mapas Impressos" em vez de "Etiquetas Impressas".
  const etqFicha = (p) => (p.impressao_tipo === 'mapa' && (p.etiquetas_em || p.usuario)
    ? `<div class="mx-etq">🗺 Mapa de separação impresso${p.etiquetas_em ? ` em <b>${esc(dh(p.etiquetas_em))}</b>` : ''}${p.usuario ? ` por <b>${esc(p.usuario)}</b>` : ''} · separado por mapa, sem etiqueta</div>`
    : p.etiquetas_em || p.usuario
    ? `<div class="mx-etq">🏷 Etiquetas impressas${p.etiquetas_em ? ` em <b>${esc(dh(p.etiquetas_em))}</b>` : ''}${p.usuario ? ` por <b>${esc(p.usuario)}</b>` : ''}${p.qtd_etiquetas != null ? ` · ${num(p.qtd_etiquetas)} etiquetas` : ''}</div>`
    : p.data_inicial && !p.cancelado ? '<div class="mx-etq nao">🏷 Etiquetas (ou mapa) ainda não impressas</div>' : '');
  async function abrirFicha(pedido, { lida = false } = {}) {
    const f = await api(`/pedido/${encodeURIComponent(pedido)}`);
    const p = f.pedido;
    fichaAtual = String(pedido);
    // Também sem a impressão gravada (etiquetas ou mapa): a mesma leitura da OS traz quem imprimiu.
    // E na separação sem início ou sem fim gravado (status do WMS em separação): a busca do apontamento traz o separador.
    const lendo = !lida && (confEmAberto(p) || (!!p.exp_wms && !p.cancelado && ((!p.etiquetas_em && !p.usuario) || (/SEPARA/i.test(p.status_wms || '') && (!p.sep_inicio || !p.sep_fim)))));
    let m = $('modalMesa');
    if (!m) {
      m = document.createElement('div'); m.className = 'modal-overlay'; m.id = 'modalMesa';
      m.innerHTML = '<div class="painel modal-card" style="width:100%; max-width:720px; max-height:94vh; overflow-y:auto; padding:22px 24px;" id="mxFicha"></div>';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-mx-fechar]')) fecharFicha(); });
    }
    // Na visão em abas, a ficha abre ao lado da lista (não cobre os pedidos; ↑↓ trocam o pedido).
    const lateral = modo === 'abas' && !sec.classList.contains('oculto');
    m.classList.toggle('mx-lateral', lateral); document.body.classList.toggle('mx-lat-aberta', lateral);
    m.classList.remove('oculto');
    cont.querySelectorAll('.mxa-tab tr.mxa-aberta').forEach((tr) => tr.classList.remove('mxa-aberta'));
    if (lateral) { trDe(pedido)?.classList.add('mxa-aberta'); if (trDe(pedido)) { focoPed = String(pedido); cont.querySelectorAll('.mxa-tab tr.mxa-foco').forEach((tr) => tr.classList.remove('mxa-foco')); trDe(pedido).classList.add('mxa-foco'); } }
    const passos = [
      ...(p.lib_comercial_qtd > 1 ? p.lib_comercial_lista.map((l, i) => [`${i + 1}ª liberação comercial`, l.em, l.de ? `por ${l.de}` : ''])
        : [['Liberação comercial', p.lib_comercial, p.lib_comercial ? (p.lib_comercial_de ? `por ${p.lib_comercial_de}` : '') : '⚠ Sem e-mail de liberação do comercial']]),
      ['Liberado no ERP', p.liberado_em || p.data_pedido, ''],
      // Impressão das etiquetas (OS do WMS): quadro embaixo da situação no WMS, na (última) integração; antes de imprimir, em cinza.
      // Mudou de expedição no WMS (liberado de novo): um passo por expedição, com o número.
      ...((p.wms_expedicoes || []).length > 1 ? p.wms_expedicoes.map((x, i) => [`${i + 1}ª integração no WMS · expedição ${x.exp}${x.cancelada ? ' (cancelada)' : ''}${i ? ' (liberado de novo)' : ''}`, x.em, i === p.wms_expedicoes.length - 1 && p.status_wms ? `situação ${p.status_wms}` : '', i === p.wms_expedicoes.length - 1 ? etqFicha(p) : ''])
        : (p.wms_integracoes || []).length > 1 ? p.wms_integracoes.map((d, i) => [`${i + 1}ª integração no WMS${i ? ' (liberado de novo)' : ''}`, d, i === p.wms_integracoes.length - 1 && p.status_wms ? `situação ${p.status_wms}` : '', i === p.wms_integracoes.length - 1 ? etqFicha(p) : ''])
        : [['Integrado no WMS', p.data_inicial, p.status_wms ? `situação ${p.status_wms}` : '', etqFicha(p)]]),
      // Início da separação: só a data em que o separador começou (lida do WMS), nunca a da impressão das etiquetas.
      ['Início da separação', p.sep_inicio, p.separador ? `👤 separador ${p.separador}` : '', semApontamento(p)],
      ['Fim da separação', p.sep_fim, ''],
      ['Início da conferência', p.conf_inicio, p.conferente ? `👤 ${p.conferente}` : '', blocoConf(p, lendo)],
      ['Fim da conferência', p.conf_fim, ''],
      // Com a nota no sistema, o número vira link para todas as informações da nota (protocolo, emitente, entrega, CT-e, eventos).
      ['Nota fiscal', p.emissao_nf, p.nf && !p.id ? `NF ${p.nf}` : '', p.id && p.nf ? `<a href="#" class="mx-nf-link" data-mx-nf="${esc(p.id)}" title="Abre a nota com todas as informações">🧾 NF ${esc(p.nf)} <span>· ver tudo da nota ›</span></a>` : ''],
      ['Coleta / saída', p.data_saida, [p.transportadora, p.numero_cte ? `CT-e ${p.numero_cte}` : ''].filter(Boolean).join(' · ')],
      ['Entrega', p.data_entrega, p.previsao && !p.data_entrega ? `previsão ${dia(p.previsao)}${p.previsao < new Date().toISOString().slice(0, 10) ? ' (atrasada)' : ''}` : ''],
    ];
    // Próximo passo: o primeiro sem data depois do último já feito (a liberação comercial pode faltar com o resto andando).
    const ultimoFeito = passos.map((x) => !!x[1]).lastIndexOf(true);
    const proximo = ultimoFeito + 1 < passos.length ? ultimoFeito + 1 : -1;
    const prio = f.prioridade;
    // Pedido do Mercus (PEDIDO_CLIENTE da Timeline): só os números.
    const mercus = (String(p.pedido_cliente || '').match(/\d+/) || [null])[0];
    // Cabeçalho: número e situação; selos da expedição/Box e do Mercus (clique copia); cliente; destino, vendedor e peso.
    const corSit = /cancel/i.test(p.situacao) ? 'vermelho' : /entregue|faturado|coletado|embarque|coleta pedida/i.test(p.situacao) ? 'verde'
      : /separa|confer/i.test(p.situacao) ? 'azul' : /aguardando/i.test(p.situacao) ? 'ambar' : 'roxo';
    $('mxFicha').innerHTML = `<div class="mx-cab">
        <div class="mx-cab-top"><h3 class="mx-tit">${prio ? '<span class="mx-cab-prio" title="Prioritário">⚡</span>' : ''}Pedido ${esc(p.pedido)}</h3>
          <span class="mx-sit mx-sit-${corSit}" title="${p.status_wms ? `WMS: ${esc(p.status_wms)}` : 'Situação do pedido'}">${esc(p.situacao || '—')}</span>
          <button type="button" class="mx-cab-x" data-mx-fechar title="Fechar (Esc)">✕</button></div>
        ${p.exp_wms || mercus ? `<div class="mx-selos">${p.exp_wms ? `<button type="button" class="mx-exp" id="mxExp" data-exp="${esc(p.exp_wms)}" title="Clique para copiar o número da expedição (para a busca do WMS)"><span class="mx-selo-rot">📦 Expedição</span> ${esc(p.exp_wms)}${p.box ? ` <small>· ${esc(p.box)}</small>` : ''}</button>` : ''}${mercus ? `<button type="button" class="mx-exp mx-mercus" id="mxMercus" data-num="${esc(mercus)}" title="Pedido do Mercus (PEDIDO_CLIENTE da Timeline do ERP). Clique para copiar o número"><span class="mx-selo-rot">🧾 Mercus</span> ${esc(mercus)}</button>` : ''}</div>` : ''}
        <div class="mx-cab-cli" title="${esc(p.cliente || '')}">${esc(p.cliente || '—')}</div>
        <div class="mx-cab-meta">${p.destino ? `<span title="Destino">📍 ${esc(p.destino)}</span>` : ''}${p.vendedor ? `<span title="Vendedor (NmCurto da planilha Pedidos Antecipados ou a Timeline do ERP)">👤 ${esc(p.vendedor)}</span>` : ''}${p.volumes ? `<span title="Volumes">📦 ${num(p.volumes)} vol.</span>` : ''}${p.peso ? `<span title="Peso">⚖️ ${num(p.peso)} kg</span>` : ''}${p.status_wms ? `<span title="Situação no WMS">WMS: ${esc(p.status_wms)}</span>` : ''}</div>
      </div>
      ${lateral ? '<div class="mx-lat-dica">↑ ↓ trocam o pedido · Esc fecha</div>' : ''}
      <div class="mx-prio-linha">${prio ? `<span>⚡ Prioritário${prio.motivo ? `: ${esc(prio.motivo)}` : ''} <small>(${esc(prio.usuario_nome || '')} ${esc(dh(prio.em))})</small></span><button id="mxDesprio">Tirar a prioridade</button>`
        : '<button id="mxPrioBtn">⚡ Marcar como prioritário</button>'}
        ${p.id && p.nf ? `<button id="mxNota">Abrir a nota</button>` : ''}
        ${podeEditar() ? `<button id="mxWmsFicha" data-mxa-wms="${esc(p.pedido)}" title="Busca este pedido no WMS agora e atualiza a ficha">🔄 Atualizar WMS</button>` : ''}
        <button id="mxCopiarResumo" title="Copia o resumo do pedido (situação, linha do tempo e observação) para colar onde quiser">📋 Copiar resumo</button>
        <button id="mxWhats" class="mx-whats" title="Imagem do pedido para colar (Ctrl+V) na conversa do WhatsApp, baixar ou compartilhar">💬 WhatsApp</button></div>
      <ol class="mx-linha">${passos.map(([nome, quando, extra, html], i) => `<li class="${quando ? 'feito' : i === proximo ? 'agora' : ''}"><b>${esc(nome)}</b><span>${quando ? esc(dh(quando)) : i === proximo ? 'próximo passo' : ''}</span>${extra ? `<small>${esc(extra)}</small>` : ''}${html || ''}</li>`).join('')}</ol>
      <h4 style="margin:14px 0 6px;">📝 Observação</h4>
      <div class="mx-obs-ficha" id="mxObsFicha">${p.obs ? `<div class="mx-obs-atual"><span><b>${esc(p.obs)}</b><small>${esc(dh(p.obs_em))}${p.obs_por ? ` · ${esc(p.obs_por)}` : ''}</small></span>` : `<div class="mx-obs-atual"><span class="mxa-obs-add">Sem observação.</span>`}
        ${podeEditar() ? '<button class="mxa-btn" id="mxObsEditar">✏ Editar</button>' : ''}</div></div>
      ${p.obs_qtd ? '<div id="mxObsHist" class="mx-obs-hist"><small>carregando o histórico…</small></div>' : ''}
      <h4 style="margin:14px 0 6px;">Tratativas</h4>
      ${f.tratativas.length ? f.tratativas.map((t) => `<div class="mx-trat"><div><b>${esc(t.nome)}</b> · ${t.status === 'resolvida' ? `<span class="mx-txt-bom">resolvida por ${esc(t.resolvido_por || '')} ${esc(dh(t.resolvido_em))}</span>` : `<span class="mx-txt-ruim">aberta</span>${t.responsavel_nome ? ` · 👤 ${esc(t.responsavel_nome)}` : ''}`}
          ${t.status === 'resolvida' ? `<button data-mx-t="reabrir" data-chave="${esc(t.chave)}">Reabrir</button>` : `<button data-mx-t="comentar" data-chave="${esc(t.chave)}">💬</button>`}</div>
          ${(t.comentarios || []).map((c) => `<div class="mx-com">${esc(dh(c.em))} · <b>${esc(c.por)}</b>: ${esc(c.texto)}</div>`).join('')}</div>`).join('')
        : '<p style="font-size:13px; color:var(--texto-fraco);">Nenhuma tratativa para este pedido.</p>'}`;
    const reabrir = () => abrirFicha(pedido).catch(erro);
    $('mxObsEditar')?.addEventListener('click', () => editorObs($('mxObsFicha'), pedido, p.obs, (salvou) => { abrirFicha(pedido, { lida: true }).catch(erro); if (salvou && modo === 'abas') carregar().catch(() => {}); }).catch(erro));
    if (p.obs_qtd) historicoObs(pedido).then((h) => { if ($('mxObsHist') && fichaAtual === String(pedido)) $('mxObsHist').innerHTML = `<b style="font-size:13px;">Histórico</b>${itensHist(h)}`; }).catch(() => {});
    // Conferência em aberto ou impressão ainda não lida: lê agora no WMS e redesenha a ficha (se ela ainda estiver aberta neste pedido).
    if (lendo) {
      post(`/pedido/${encodeURIComponent(pedido)}/conferencia`, {}).catch(() => null).then(() => {
        if (fichaAtual === String(pedido) && !$('modalMesa')?.classList.contains('oculto')) abrirFicha(pedido, { lida: true }).catch(() => {});
      });
    }
    // Selo da expedição: copia o número.
    $('mxExp')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget; const n = btn.dataset.exp;
      try { await navigator.clipboard.writeText(n); } catch (x) {
        const ta = document.createElement('textarea'); ta.value = n; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      }
      // Confirma no próprio selo (sem janela para fechar).
      const antes = btn.innerHTML; btn.innerHTML = `✓ Expedição ${esc(n)} copiada`; setTimeout(() => { if (btn.isConnected) btn.innerHTML = antes; }, 2000);
    });
    // Selo do pedido do Mercus: copia o número.
    $('mxMercus')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget; await copiarTexto(btn.dataset.num);
      const antes = btn.innerHTML; btn.innerHTML = `✓ Mercus ${esc(btn.dataset.num)} copiado`; setTimeout(() => { if (btn.isConnected) btn.innerHTML = antes; }, 2000);
    });
    $('mxPrioBtn')?.addEventListener('click', async () => {
      const motivo = await pedirTexto('Motivo da prioridade (ex.: cliente chave, agendamento amanhã).', { titulo: 'Pedido prioritário', textoOk: '⚡ Priorizar' });
      if (motivo === null) return;
      await post('/prioridade', { pedido, ligar: true, motivo }).catch(erro); reabrir(); carregar().catch(() => {});
    });
    $('mxDesprio')?.addEventListener('click', async () => { await post('/prioridade', { pedido, ligar: false }).catch(erro); reabrir(); carregar().catch(() => {}); });
    $('mxNota')?.addEventListener('click', () => window.abrirNotaDetalhe?.(Number(p.id)));
    $('mxFicha').querySelectorAll('[data-mx-nf]').forEach((x) => x.addEventListener('click', (e) => { e.preventDefault(); window.abrirNotaDetalhe?.(Number(x.dataset.mxNf)); }));
    // Resumo do pedido para o WhatsApp (negrito com *): situação, expedição/Box, os passos feitos, o próximo e a observação.
    const etq = p.etiquetas_em || p.usuario ? `${p.impressao_tipo === 'mapa' ? 'Mapa impresso' : 'Etiquetas impressas'}${p.etiquetas_em ? ` em ${dh(p.etiquetas_em)}` : ''}${p.usuario ? ` por ${p.usuario}` : ''}${p.qtd_etiquetas != null && p.impressao_tipo !== 'mapa' ? ` (${p.qtd_etiquetas})` : ''}`
        : p.data_inicial && !p.cancelado ? 'Etiquetas (ou mapa) ainda não impressas' : '';
    const conf = !p.conf_fim && (p.etq_conferidas != null || p.conferencia_pct != null) ? `Conferência: ${p.etq_conferidas != null ? `${p.etq_conferidas} conferidas` : ''}${p.etq_pendentes != null ? `, ${p.etq_pendentes} pendentes` : ''}${p.conferencia_pct != null ? ` (${num(p.conferencia_pct, 0)}%)` : ''}` : '';
    const resumoPedido = () => [
        `*${prio ? '⚡ ' : ''}Pedido ${p.pedido}*${mercus ? ` · Mercus ${mercus}` : ''}${p.exp_wms ? ` · Expedição ${p.exp_wms}${p.box ? ` · Box ${p.box}` : ''}` : ''}`,
        [p.cliente, p.destino, p.vendedor ? `Vendedor: ${p.vendedor}` : ''].filter(Boolean).join(' · '),
        `Situação: *${p.situacao}*${p.status_wms ? ` (WMS: ${p.status_wms})` : ''}`,
        prio ? `Prioritário${prio.motivo ? `: ${prio.motivo}` : ''}` : '',
        '',
        ...passos.map(([nome, quando, extra], i) => (quando ? `✅ ${nome}: ${dh(quando)}${extra && !/^(⚠|situação )/.test(extra) ? ` (${extra.replace(/^👤 /, '')})` : ''}`
          : i === proximo ? `➡️ Próximo passo: ${nome}` : '')),
        !p.lib_comercial ? '⚠️ Sem e-mail de liberação do comercial' : '',
        etq ? `🏷️ ${etq}` : '', conf,
        p.obs ? `\n📝 *Observação:* ${p.obs}${p.obs_em ? ` (${dh(p.obs_em)}${p.obs_por ? ` · ${p.obs_por}` : ''})` : ''}` : '',
      ].filter((x, i) => x !== '' || i === 4).join('\n').replace(/\n{3,}/g, '\n\n');
    const copiarResumo = async (btn) => { await copiarTexto(resumoPedido()); confirmar(btn, '✓ Copiado'); };
    $('mxWmsFicha')?.addEventListener('click', (e) => atualizarWms(e.currentTarget).catch(erro));
    $('mxCopiarResumo')?.addEventListener('click', (e) => copiarResumo(e.currentTarget).catch(erro));
    // WhatsApp: abre a imagem do pedido (js/pedidoImagem.js) para copiar e colar na conversa, baixar ou compartilhar; não abre o WhatsApp.
    const dadosImagem = () => ({
      pedido: p.pedido, mercus, exp: p.exp_wms, box: p.box, cliente: p.cliente, destino: p.destino, vendedor: p.vendedor, situacao: p.situacao, status_wms: p.status_wms,
      prioridade: prio ? (prio.motivo || '') : null, sem_lib: !p.lib_comercial && !p.cancelado,
      etapas: passos.map(([nome, quando, extra], i) => ({ nome, quando: quando ? dh(quando) : '', estado: quando ? 'feito' : i === proximo ? 'proximo' : 'pendente',
        extra: extra && !/^(⚠|situação )/.test(extra) ? extra.replace(/^👤 /, '') : '' })),
      etiquetas: etq, conferencia: conf, obs: p.obs, obs_meta: p.obs ? [p.obs_em ? dh(p.obs_em) : '', p.obs_por].filter(Boolean).join(' · ') : '',
    });
    $('mxWhats')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget; btn.disabled = true;
      try { await window.nexoImagemPedido.abrir(dadosImagem(), resumoPedido()); } catch (err) { erro(err); } finally { btn.disabled = false; }
    });
    $('mxFicha').querySelectorAll('[data-mx-t]').forEach((b) => b.addEventListener('click', () => acao(b.dataset.mxT, b.dataset.chave, async () => { await reabrir(); carregar().catch(() => {}); }).catch(erro)));
  }
  // Ficha aberta fora da Mesa (ex.: Pré-notas): Esc fecha (com outra janela por cima, como a nota, ela fecha primeiro).
  document.addEventListener('keydown', (e) => {
    const m = $('modalMesa');
    if (e.key !== 'Escape' || !m || m.classList.contains('oculto') || !sec.classList.contains('oculto') || document.querySelector('.nfd, .dlg-fundo, .mxa-editor, #mxaHistPop')) return;
    e.preventDefault(); e.stopPropagation(); fecharFicha();
  }, true);
  window.nexoMesa = { abrirFicha, alvo };
})();
