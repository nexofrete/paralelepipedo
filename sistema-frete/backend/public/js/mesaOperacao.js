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
  // Nome curto no cartão: primeiro e último nome ("JANSSEY DA SILVA PEREREIRA LIMA" → "JANSSEY LIMA"); vários, o primeiro e "+N".
  const curto = (nomes) => {
    const ls2 = String(nomes || '').split(',').map((t) => t.trim()).filter(Boolean);
    const um = (n) => { const p = n.split(/\s+/).filter((x) => !/^(D[AEO]S?|E)$/i.test(x)); return p.length > 1 ? `${p[0]} ${p[p.length - 1]}` : n; };
    return ls2.length ? `${um(ls2[0])}${ls2.length > 1 ? ` +${ls2.length - 1}` : ''}` : '';
  };
  const api = async (c, op = {}) => { const r = await apiFetch(`/api/mesa${c}`, op); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || 'Erro na mesa de operação.'); return j; };
  const post = (c, b) => api(c, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  const filtro = { cliente: '', transportadora: '', uf: '', so_prioridade: false, regra: '', minhas: false };
  let dados = null; let timer = null; let carregando = false;
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(`nexofreteMesa.${k}`); localStorage.setItem(`nexofreteMesa.${k}`, v); } catch (e) { /* sem armazenamento */ } return null; };
  let semFila = ls('semFila') === '1';

  async function carregar() {
    if (carregando) return; carregando = true;
    try {
      const q = new URLSearchParams({ cliente: filtro.cliente, transportadora: filtro.transportadora, uf: filtro.uf, so_prioridade: filtro.so_prioridade ? '1' : '' });
      dados = await api(`/?${q}`);
      desenhar();
    } finally { carregando = false; }
  }
  // Atualiza sozinha enquanto a tela está aberta.
  function ligarTimer() {
    clearInterval(timer);
    timer = setInterval(() => { if (!sec.classList.contains('oculto') && !document.hidden && !document.querySelector('#modalMesa:not(.oculto)')) carregar().catch(() => {}); }, 60000);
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
  async function editarCapacidade() {
    const v = dados.indicadores.volumes;
    let m = $('modalMxCap');
    if (!m) {
      m = document.createElement('div'); m.className = 'modal-overlay'; m.id = 'modalMxCap';
      m.innerHTML = '<div class="painel modal-card" style="width:100%; max-width:470px; padding:22px 24px;" id="mxCapCard"></div>';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-cap-fechar]')) m.classList.add('oculto'); });
    }
    m.classList.remove('oculto');
    const hoje = dados.agora.slice(0, 10); const am = new Date(`${hoje}T12:00:00Z`); am.setUTCDate(am.getUTCDate() + 1); const amanha = am.toISOString().slice(0, 10);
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

  function coluna(c) {
    return `<div class="mx-col">
      <div class="mx-col-cab"><b>${esc(c.nome)}</b><span class="mx-qtd">${num(c.total)}</span>${c.volumes ? `<span class="mx-vol" title="Volumes (etiquetas) dos pedidos desta coluna">${num(c.volumes)} vol.</span>` : ''}
        <small>${c.fora ? `<span class="mx-txt-ruim">${c.fora} fora do prazo</span> · ` : ''}${c.media_horas != null ? `média ${tempo(c.media_horas)}` : ''}${c.limite ? ` · limite ${c.limite} h` : ''}</small></div>
      <div class="mx-cartoes">${c.cartoes.map((x) => `<div class="mx-cartao mx-${x.cor}${x.prioridade ? ' mx-prio' : ''}" data-mx-ped="${esc(x.pedido)}" title="${esc([x.cliente, x.destino, x.transportadora, x.obs].filter(Boolean).join(' · '))}">
          <div class="mx-l1"><b>${x.prioridade ? '⚡ ' : ''}${esc(x.pedido)}</b><span class="mx-tempo">${tempo(x.horas)}</span></div>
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

  // Busca no topo: número do pedido + Enter abre a ficha.
  $('mxBusca')?.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.value.trim()) abrirFicha(e.target.value.trim()).catch(erro); });

  // ---------- Ficha do pedido: linha do tempo, prioridade e tratativas ----------
  async function abrirFicha(pedido) {
    const f = await api(`/pedido/${encodeURIComponent(pedido)}`);
    const p = f.pedido;
    let m = $('modalMesa');
    if (!m) {
      m = document.createElement('div'); m.className = 'modal-overlay'; m.id = 'modalMesa';
      m.innerHTML = '<div class="painel modal-card" style="width:100%; max-width:720px; max-height:94vh; overflow-y:auto; padding:22px 24px;" id="mxFicha"></div>';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-mx-fechar]')) m.classList.add('oculto'); });
    }
    m.classList.remove('oculto');
    const passos = [
      ...(p.lib_comercial_qtd > 1 ? p.lib_comercial_lista.map((l, i) => [`${i + 1}ª liberação comercial`, l.em, l.de ? `por ${l.de}` : ''])
        : [['Liberação comercial', p.lib_comercial, p.lib_comercial ? (p.lib_comercial_de ? `por ${p.lib_comercial_de}` : '') : '⚠ Sem e-mail de liberação do comercial']]),
      ['Liberado no ERP', p.liberado_em || p.data_pedido, ''],
      ['Integrado no WMS', p.data_inicial, p.status_wms ? `situação ${p.status_wms}` : ''],
      ['Início da separação', p.sep_inicio, p.separador ? `👤 ${p.separador}` : ''],
      ['Fim da separação', p.sep_fim, ''],
      ['Início da conferência', p.conf_inicio, p.conferente ? `👤 ${p.conferente}` : ''],
      ['Fim da conferência', p.conf_fim, ''],
      ['Nota fiscal', p.emissao_nf, p.nf ? `NF ${p.nf}` : ''],
      ['Coleta / saída', p.data_saida, [p.transportadora, p.numero_cte ? `CT-e ${p.numero_cte}` : ''].filter(Boolean).join(' · ')],
      ['Entrega', p.data_entrega, p.previsao && !p.data_entrega ? `previsão ${dia(p.previsao)}${p.previsao < new Date().toISOString().slice(0, 10) ? ' (atrasada)' : ''}` : ''],
    ];
    // Próximo passo: o primeiro sem data depois do último já feito (a liberação comercial pode faltar com o resto andando).
    const ultimoFeito = passos.map((x) => !!x[1]).lastIndexOf(true);
    const proximo = ultimoFeito + 1 < passos.length ? ultimoFeito + 1 : -1;
    const prio = f.prioridade;
    $('mxFicha').innerHTML = `<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
        <div><h3 style="margin:0;">${prio ? '⚡ ' : ''}Pedido ${esc(p.pedido)}</h3><div style="font-size:13px; color:var(--texto-fraco);">${esc(p.cliente || '—')}${p.destino ? ` · ${esc(p.destino)}` : ''}${p.peso ? ` · ${num(p.peso)} kg` : ''} · <b>${esc(p.situacao)}</b></div></div>
        <span style="cursor:pointer; font-size:18px;" data-mx-fechar>✕</span></div>
      <div class="mx-prio-linha">${prio ? `<span>⚡ Prioritário${prio.motivo ? `: ${esc(prio.motivo)}` : ''} <small>(${esc(prio.usuario_nome || '')} ${esc(dh(prio.em))})</small></span><button id="mxDesprio">Tirar a prioridade</button>`
        : '<button id="mxPrioBtn">⚡ Marcar como prioritário</button>'}
        ${p.id && p.nf ? `<button id="mxNota">Abrir a nota</button>` : ''}</div>
      <ol class="mx-linha">${passos.map(([nome, quando, extra], i) => `<li class="${quando ? 'feito' : i === proximo ? 'agora' : ''}"><b>${esc(nome)}</b><span>${quando ? esc(dh(quando)) : i === proximo ? 'próximo passo' : ''}</span>${extra ? `<small>${esc(extra)}</small>` : ''}</li>`).join('')}</ol>
      ${p.obs ? `<p style="font-size:13px;">📝 <b>Observação:</b> ${esc(p.obs)} <small style="color:var(--texto-fraco);">(${esc(p.obs_por || '')})</small></p>` : ''}
      <h4 style="margin:14px 0 6px;">Tratativas</h4>
      ${f.tratativas.length ? f.tratativas.map((t) => `<div class="mx-trat"><div><b>${esc(t.nome)}</b> · ${t.status === 'resolvida' ? `<span class="mx-txt-bom">resolvida por ${esc(t.resolvido_por || '')} ${esc(dh(t.resolvido_em))}</span>` : `<span class="mx-txt-ruim">aberta</span>${t.responsavel_nome ? ` · 👤 ${esc(t.responsavel_nome)}` : ''}`}
          ${t.status === 'resolvida' ? `<button data-mx-t="reabrir" data-chave="${esc(t.chave)}">Reabrir</button>` : `<button data-mx-t="comentar" data-chave="${esc(t.chave)}">💬</button>`}</div>
          ${(t.comentarios || []).map((c) => `<div class="mx-com">${esc(dh(c.em))} · <b>${esc(c.por)}</b>: ${esc(c.texto)}</div>`).join('')}</div>`).join('')
        : '<p style="font-size:13px; color:var(--texto-fraco);">Nenhuma tratativa para este pedido.</p>'}`;
    const reabrir = () => abrirFicha(pedido).catch(erro);
    $('mxPrioBtn')?.addEventListener('click', async () => {
      const motivo = await pedirTexto('Motivo da prioridade (ex.: cliente chave, agendamento amanhã).', { titulo: 'Pedido prioritário', textoOk: '⚡ Priorizar' });
      if (motivo === null) return;
      await post('/prioridade', { pedido, ligar: true, motivo }).catch(erro); reabrir(); carregar().catch(() => {});
    });
    $('mxDesprio')?.addEventListener('click', async () => { await post('/prioridade', { pedido, ligar: false }).catch(erro); reabrir(); carregar().catch(() => {}); });
    $('mxNota')?.addEventListener('click', () => { m.classList.add('oculto'); window.abrirNotaDetalhe?.(Number(p.id)); });
    $('mxFicha').querySelectorAll('[data-mx-t]').forEach((b) => b.addEventListener('click', () => acao(b.dataset.mxT, b.dataset.chave, async () => { await reabrir(); carregar().catch(() => {}); }).catch(erro)));
  }
  window.nexoMesa = { abrirFicha };
})();
