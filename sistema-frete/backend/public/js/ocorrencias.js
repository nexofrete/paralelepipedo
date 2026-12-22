// =====================================================================
// Ocorrências de entrega dos CT-e emitidos (estilo SSW): painel com
// previsão e situação, lançamento (um a um ou em lote) com comprovante,
// histórico e link de rastreio para o cliente.
// Usa do dashboard.js: usuario, token, apiFetch, mostrarAlerta, confirmar.
// =====================================================================
(() => {
  const pode = usuario?.perfil === 'admin' || !!usuario?.pode_emitir_cte;
  const nav = document.getElementById('navOcorrencias');
  if (!pode || !nav) return;
  nav.classList.remove('oculto');

  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const moeda = (v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
  const dia = (v) => (v ? new Date(`${String(v).slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '—');
  const diaSemana = (v) => (v ? new Date(`${String(v).slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }) : '—');
  const dataHora = (v) => (v ? new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
  const p2 = (n) => String(n).padStart(2, '0');
  const agoraLocal = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const api = async (caminho, opcoes = {}) => {
    const formulario = opcoes.body instanceof FormData;
    const r = await apiFetch(`/api/ocorrencias${caminho}`, { ...opcoes, headers: formulario ? (opcoes.headers || {}) : { 'Content-Type': 'application/json', ...(opcoes.headers || {}) } });
    const corpo = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(corpo.erro || 'Erro ao falar com o servidor.');
    return corpo;
  };
  const CULPAS_OC = { cliente: 'Cliente (destinatário/remetente)', empresa: 'Empresa (operação)', motorista: 'Motorista', parceiro: 'Parceiro (redespacho)', terceiros: 'Terceiros / força maior', indefinida: 'A definir' };
  const ST_TRAT = { aberta: '🆕 aberta', tratamento: '🔧 em tratamento', aguardando: '⏳ aguardando', resolvida: '✅ resolvida' };
  const COR_TIPO = { transito: '#4d7cff', em_rota: '#06b6d4', agendada: '#a855f7', entrega: '#22c55e', problema: '#f59e0b', devolucao: '#ef4444', informativo: '#8a94a6' };

  let catalogo = []; let situacoes = {};
  let estado = { filtro: 'abertos', dados: null };
  const FILTROS = [
    ['abertos', 'Em aberto'], ['atrasados', 'Atrasados', 'perigo'], ['hoje', 'Previsão hoje'], ['agendar', 'A agendar', 'perigo'], ['agendados', 'Agendados'], ['em_rota', 'Saiu para entrega'],
    ['ocorrencia', 'Com ocorrência', 'perigo'], ['entregues', 'Entregues'], ['devolvidos', 'Devolvidos'], ['todos', 'Todos'],
  ];

  async function iniciar() {
    if (!catalogo.length) {
      const c = await api('/catalogo');
      catalogo = c.catalogo; situacoes = c.situacoes;
      $('ocLoteTipo').innerHTML = opcoesCatalogo();
    }
    await carregar();
  }
  nav.addEventListener('click', () => iniciar().catch((e) => mostrarAlerta(e.message, { tipo: 'erro' })));

  const opcoesCatalogo = (selecionado = '') => {
    const grupos = [...new Set(catalogo.map((c) => c.grupo))];
    return `<option value="">Escolha a ocorrência...</option>${grupos.map((g) => `<optgroup label="${esc(g)}">${catalogo.filter((c) => c.grupo === g)
      .map((c) => `<option value="${c.id}" ${c.id === selecionado ? 'selected' : ''}>${esc(c.rotulo)}</option>`).join('')}</optgroup>`).join('')}`;
  };

  let temporizador = null;
  $('ocBusca').addEventListener('input', () => { clearTimeout(temporizador); temporizador = setTimeout(carregar, 350); });
  // Período (entregues/devolvidos/todos): igual às outras telas, lembra a escolha.
  Periodo.ligar({ select: $('ocPer'), de: $('ocDe'), ate: $('ocAte'), chave: 'ocorrencias', padrao: 'mes', opcoes: ['hoje', '7d', '30d', 'mes', 'mes_passado', '3m', 'ano'], aoMudar: () => carregar() });

  async function carregar() {
    const q = new URLSearchParams({ filtro: estado.filtro, busca: $('ocBusca').value.trim(), de: $('ocDe').value, ate: $('ocAte').value });
    estado.dados = await api(`/painel?${q}`);
    desenhar();
  }

  function previsaoHtml(l, hoje) {
    if (!l.previsao_entrega) return '<span class="oc-prev">—</span>';
    if (l.situacao_entrega === 'entregue') {
      const atraso = l.previsao_original && l.data_entrega && String(l.data_entrega).slice(0, 10) > String(l.previsao_original).slice(0, 10);
      return `<span class="oc-prev ${atraso ? 'atraso' : ''}">${dia(l.previsao_entrega)}<small>${atraso ? 'entregue com atraso' : 'no prazo'}</small></span>`;
    }
    if (l.situacao_entrega === 'devolvido') return `<span class="oc-prev">${dia(l.previsao_entrega)}</span>`;
    const p = String(l.previsao_entrega).slice(0, 10);
    const dias = Math.round((new Date(`${p}T12:00:00`) - new Date(`${hoje}T12:00:00`)) / 86400000);
    if (dias < 0) return `<span class="oc-prev atraso">${diaSemana(p)}<small>${-dias} dia${dias < -1 ? 's' : ''} de atraso</small></span>`;
    if (dias === 0) return `<span class="oc-prev hoje">${diaSemana(p)}<small>é hoje</small></span>`;
    return `<span class="oc-prev">${diaSemana(p)}<small style="color:var(--texto-fraco);">em ${dias} dia${dias > 1 ? 's' : ''}</small></span>`;
  }

  // Agendamento: "08:00 às 12:00" etc.
  const janela = (a) => (a.hora_de && a.hora_ate ? `${a.hora_de} às ${a.hora_ate}` : a.hora_de ? `a partir das ${a.hora_de}` : a.hora_ate ? `até as ${a.hora_ate}` : 'qualquer horário');
  function seloAgenda(l) {
    if (['entregue', 'devolvido'].includes(l.situacao_entrega)) return '';
    const a = l.agendamento;
    if (a) return `<br><span class="oc-agenda" title="${esc([a.contato ? `Agendado com ${a.contato}` : '', a.observacao].filter(Boolean).join(' · '))}">📅 ${dia(a.data)} · ${esc(janela(a))}${a.senha ? ` · senha <b>${esc(a.senha)}</b>` : ''}${a.doca ? ` · doca ${esc(a.doca)}` : ''}</span>`;
    return l.exige_agendamento ? '<br><span class="oc-agenda falta">⚠ exige agendamento</span>' : '';
  }

  function desenhar() {
    const d = estado.dados; const c = d.contagens;
    const pctPrazo = c.entregues_30 ? Math.round((c.no_prazo_30 / c.entregues_30) * 100) : null;
    $('ocResumo').innerHTML = `
      <div><b>${c.abertos}</b>em aberto</div>
      <div><b style="color:${c.atrasados ? '#ef4444' : 'inherit'};">${c.atrasados}</b>atrasados</div>
      <div><b>${c.hoje}</b>previsão para hoje</div>
      <div><b style="color:${c.ocorrencia ? '#d97706' : 'inherit'};">${c.ocorrencia}</b>com ocorrência</div>
      <div><b>${c.entregues_hoje}</b>entregues hoje</div>
      <div><b>${pctPrazo == null ? '—' : `${pctPrazo}%`}</b>entregues no prazo (30 dias)</div>`;
    const cont = { abertos: c.abertos, atrasados: c.atrasados, hoje: c.hoje, agendar: c.agendar, agendados: c.agendados, em_rota: c.em_rota, ocorrencia: c.ocorrencia };
    $('ocFiltros').innerHTML = FILTROS.map(([k, t, cls]) => `<button class="oc-filtro ${cls || ''} ${estado.filtro === k ? 'ativo' : ''}" data-oc-filtro="${k}">${t}${cont[k] != null ? `<span class="n">${cont[k]}</span>` : ''}</button>`).join('');
    $('ocPeriodo').classList.toggle('oculto', !['entregues', 'devolvidos', 'todos'].includes(estado.filtro));
    if (!d.linhas.length) {
      $('ocTabela').innerHTML = `<div class="kanban-vazio">${estado.filtro === 'atrasados' ? 'Nenhuma entrega atrasada. 👏' : estado.filtro === 'agendar' ? 'Nenhuma entrega esperando agendamento. Marque "Exige agendamento" no cadastro dos clientes que pedem.' : 'Nenhum CT-e aqui.'}</div>`;
      atualizarLote();
      return;
    }
    const marcavel = (l) => !['entregue', 'devolvido'].includes(l.situacao_entrega);
    $('ocTabela').innerHTML = `<table class="edi-tabela"><thead><tr>
        <th><input type="checkbox" id="ocTodos" title="Marcar todos" /></th><th>CT-e</th><th>NF</th><th>Destinatário</th><th>Emissão</th><th>Previsão</th><th>Situação</th><th></th></tr></thead><tbody>
      ${d.linhas.map((l) => `<tr>
        <td>${marcavel(l) ? `<input type="checkbox" data-oc-marca="${l.id}" />` : ''}</td>
        <td><b>${esc(l.serie)}/${esc(l.numero)}</b>${l.demonstracao ? '<br><small style="color:var(--azul-texto);">demonstração</small>' : ''}</td>
        <td>${esc(l.nfs.join(', ') || '—')}</td>
        <td>${esc(l.destinatario_nome || '—')}<br><small style="color:var(--texto-fraco);">${esc(l.cidade_fim || '')}${l.uf_fim ? `/${esc(l.uf_fim)}` : ''}</small></td>
        <td>${dia(l.autorizado_em)}</td>
        <td>${previsaoHtml(l, d.hoje)}${seloAgenda(l)}</td>
        <td><span class="oc-sit ${esc(l.situacao_entrega)}">${esc(situacoes[l.situacao_entrega] || l.situacao_entrega)}</span>
          ${l.situacao_entrega === 'entregue' ? `<br><small style="color:var(--texto-fraco);">${dataHora(l.data_entrega)}${l.recebedor_nome ? ` · ${esc(l.recebedor_nome)}` : ''}</small>`
    : l.ultima ? `<br><small style="color:var(--texto-fraco);">${esc(l.ultima.descricao)} · ${dataHora(l.ultima.data_hora)}</small>` : ''}</td>
        <td><div class="oc-linha-acoes">
          ${marcavel(l) ? `<button class="primario" data-oc-lancar="${l.id}">+ Ocorrência</button><button data-oc-agendar="${l.id}" title="${l.agendamento ? 'Reagendar a entrega' : 'Agendar a entrega com o destinatário'}" aria-label="${l.agendamento ? 'Reagendar' : 'Agendar'}">📅</button>` : ''}
          <button data-oc-ver="${l.id}">Histórico${l.qtd_ocorrencias ? ` (${l.qtd_ocorrencias})` : ''}</button></div></td></tr>`).join('')}
      </tbody></table>${d.linhas.length >= 1000 ? '<p class="edi-dica">Mostrando os primeiros 1000. Use a busca para achar os outros.</p>' : ''}`;
    $('ocTodos').addEventListener('change', (e) => { document.querySelectorAll('[data-oc-marca]').forEach((x) => { x.checked = e.target.checked; }); atualizarLote(); });
    atualizarLote();
  }

  $('ocFiltros').addEventListener('click', (e) => {
    const b = e.target.closest('[data-oc-filtro]');
    if (!b) return;
    estado.filtro = b.dataset.ocFiltro;
    carregar().catch((err) => mostrarAlerta(err.message, { tipo: 'erro' }));
  });
  $('ocTabela').addEventListener('change', (e) => { if (e.target.matches('[data-oc-marca]')) atualizarLote(); });
  $('ocTabela').addEventListener('click', (e) => {
    const lancarB = e.target.closest('[data-oc-lancar]');
    if (lancarB) { abrirLancamento(Number(lancarB.dataset.ocLancar)); return; }
    const agendarB = e.target.closest('[data-oc-agendar]');
    if (agendarB) { abrirAgendamento(Number(agendarB.dataset.ocAgendar)).catch((err) => mostrarAlerta(err.message, { tipo: 'erro' })); return; }
    const ver = e.target.closest('[data-oc-ver]');
    if (ver) abrirHistorico(Number(ver.dataset.ocVer));
  });

  // ---------------- Lote ----------------
  const marcados = () => [...document.querySelectorAll('[data-oc-marca]:checked')].map((x) => Number(x.dataset.ocMarca));
  function atualizarLote() {
    const n = marcados().length;
    $('ocLote').classList.toggle('oculto', !n);
    $('ocLoteQtd').textContent = `${n} CT-e marcado${n > 1 ? 's' : ''}:`;
    if (!$('ocLoteData').value) $('ocLoteData').value = agoraLocal();
  }
  $('ocLoteTipo').addEventListener('change', () => {
    const item = catalogo.find((c) => c.id === $('ocLoteTipo').value);
    $('ocLoteRecebedor').classList.toggle('oculto', !(item?.tipo === 'entrega'));
    $('ocLotePrevisao').classList.toggle('oculto', !item?.pedePrevisao);
    $('ocLoteJust').classList.toggle('oculto', item?.tipo !== 'problema');
  });
  $('ocLoteAplicar').addEventListener('click', async (e) => {
    const b = e.currentTarget;
    const ids = marcados(); const item = catalogo.find((c) => c.id === $('ocLoteTipo').value);
    if (!item) { mostrarAlerta('Escolha a ocorrência.', { tipo: 'erro' }); return; }
    if (!await confirmar(`Lançar "${item.rotulo}" em ${ids.length} CT-e?`, { textoOk: 'Lançar' })) return;
    b.disabled = true;
    try {
      const r = await api('/lote', { method: 'POST', body: JSON.stringify({ ids, tipo_id: item.id, data_hora: $('ocLoteData').value,
        recebedor_nome: $('ocLoteRecebedor').value, nova_previsao: $('ocLotePrevisao').value, observacao: item.tipo === 'problema' ? $('ocLoteJust').value : '' }) });
      mostrarAlerta(`"${item.rotulo}" lançado em ${r.lancadas} CT-e.`, { tipo: 'sucesso' });
      $('ocLoteRecebedor').value = ''; $('ocLoteData').value = '';
      await carregar();
    } catch (err) { mostrarAlerta(err.message, { tipo: 'erro' }); } finally { b.disabled = false; }
  });

  // ---------------- Modal: lançar e histórico ----------------
  const modal = $('painelOcorrencia');
  const fecharModal = () => modal.classList.add('oculto');
  modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-oc-fechar]')) fecharModal(); });

  function cabecalhoCte(c) {
    return `<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
      <div><h3 style="margin:0;">CT-e ${esc(c.serie)}/${esc(c.numero)} <span class="oc-sit ${esc(c.situacao_entrega)}" style="vertical-align:middle;">${esc(situacoes[c.situacao_entrega] || c.situacao_entrega)}</span></h3>
        <div style="font-size:12.5px; color:var(--texto-fraco); margin-top:4px;">${esc(c.destinatario_nome || '')} · ${esc(c.destino || '')}${c.nfs?.length ? ` · NF ${esc(c.nfs.join(', '))}` : ''}<br>
        ${c.endereco ? `${esc(c.endereco)} · ` : ''}Previsão: <b>${c.previsao_entrega ? diaSemana(c.previsao_entrega) : '—'}</b>${c.previsao_original && c.previsao_original !== c.previsao_entrega ? ` (original ${dia(c.previsao_original)})` : ''}${c.prazo_dias != null ? ` · prazo ${c.prazo_dias} dia(s) útil(eis)` : ''}</div></div>
      <span style="cursor:pointer; font-size:18px;" data-oc-fechar>✕</span></div>`;
  }

  async function abrirLancamento(id) {
    const c = await api(`/${id}`);
    $('ocModalConteudo').innerHTML = `${cabecalhoCte(c)}
      <div class="oc-form" style="margin-top:16px;">
        <div class="campo inteiro"><label for="ocTipo">Ocorrência</label><select id="ocTipo">${opcoesCatalogo()}</select></div>
        <div class="campo"><label for="ocData">Data e hora</label><input type="datetime-local" id="ocData" value="${agoraLocal()}" /></div>
        <div class="campo"><label for="ocCidade">Local (cidade)</label><input type="text" id="ocCidade" placeholder="${esc((c.destino || '').split('/')[0])}" /></div>
        <div class="campo oc-receb oculto"><label for="ocRecebedor">Recebido por</label><input type="text" id="ocRecebedor" maxlength="120" placeholder="Nome de quem recebeu" /></div>
        <div class="campo oc-receb oculto"><label for="ocDoc">Documento (RG/CPF)</label><input type="text" id="ocDoc" maxlength="30" /></div>
        <div class="campo oc-prevcampo oculto"><label for="ocPrevisao">Nova previsão de entrega</label><input type="date" id="ocPrevisao" /></div>
        <div class="campo oc-receb oculto"><label for="ocPlTipo">Paletes (carga paletizada)</label><select id="ocPlTipo"><option value="pbr">PBR (madeira)</option><option value="chep">CHEP</option><option value="plastico">Plástico</option><option value="outro">Outro</option></select></div>
        <div class="campo oc-receb oculto" style="display:grid; grid-template-columns:1fr 1fr; gap:8px;"><div><label for="ocPlSai">Deixados com a carga</label><input type="number" min="0" id="ocPlSai" /></div>
          <div><label for="ocPlVolta">Vazios recebidos</label><input type="number" min="0" id="ocPlVolta" /></div></div>
        <div class="campo oc-falta oculto"><label for="ocFaltam">Volumes que faltaram</label><input type="number" min="1" id="ocFaltam" /></div>
        <div class="campo oc-prob oculto"><label for="ocCulpa">De quem foi a culpa</label><select id="ocCulpa"><option value="">Pelo tipo (pode mudar no tratamento)</option>${Object.entries(CULPAS_OC).map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select></div>
        <div class="campo inteiro"><label for="ocObs" id="ocRotObs">Observação (fica só aqui dentro)</label><textarea id="ocObs" rows="2" maxlength="500"></textarea></div>
        <div class="campo inteiro"><label for="ocFoto">Comprovante (foto do canhoto ou PDF) — opcional</label><input type="file" id="ocFoto" accept="image/*,application/pdf" capture="environment" /></div>
        <div class="campo inteiro oc-prob oculto"><label for="ocFotos">Mais fotos (avaria, embalagem, volumes) — até 10</label><input type="file" id="ocFotos" accept="image/*" multiple /></div>
      </div>
      <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:6px;">
        <button class="btn btn-secundario" data-oc-fechar style="width:auto;">Cancelar</button>
        <button class="btn btn-primario" id="ocSalvar" style="width:auto;">Lançar ocorrência</button></div>`;
    modal.classList.remove('oculto');
    $('ocTipo').addEventListener('change', () => {
      const item = catalogo.find((x) => x.id === $('ocTipo').value);
      document.querySelectorAll('.oc-receb').forEach((x) => x.classList.toggle('oculto', !item?.pedeRecebedor));
      document.querySelector('.oc-prevcampo').classList.toggle('oculto', !item?.pedePrevisao);
      $('ocObs').placeholder = item?.pedeObservacao || item?.tipo === 'problema' ? 'Obrigatório: o que aconteceu e por quê' : '';
      $('ocRotObs').textContent = item?.tipo === 'problema' ? 'Justificativa (o que aconteceu e por quê)' : 'Observação (fica só aqui dentro)';
      document.querySelectorAll('.oc-prob').forEach((x) => x.classList.toggle('oculto', item?.tipo !== 'problema'));
      document.querySelector('.oc-falta').classList.toggle('oculto', !item?.pedeVolumes);
    });
    $('ocSalvar').addEventListener('click', async (e) => {
      const fd = new FormData();
      fd.append('tipo_id', $('ocTipo').value); fd.append('data_hora', $('ocData').value); fd.append('cidade', $('ocCidade').value);
      fd.append('recebedor_nome', $('ocRecebedor').value); fd.append('recebedor_documento', $('ocDoc').value);
      fd.append('nova_previsao', $('ocPrevisao').value); fd.append('observacao', $('ocObs').value);
      if (Number($('ocPlSai').value) > 0 || Number($('ocPlVolta').value) > 0) { fd.append('paletes_tipo', $('ocPlTipo').value); fd.append('paletes_entregues', $('ocPlSai').value || '0'); fd.append('paletes_recebidos', $('ocPlVolta').value || '0'); }
      if ($('ocFoto').files[0]) fd.append('comprovante', $('ocFoto').files[0]);
      [...$('ocFotos').files].slice(0, 10).forEach((f) => fd.append('fotos', f));
      if ($('ocCulpa').value) fd.append('culpa', $('ocCulpa').value);
      if ($('ocFaltam').value) fd.append('volumes_faltantes', $('ocFaltam').value);
      const b = e.currentTarget; b.disabled = true;
      try {
        const r = await api(`/${id}`, { method: 'POST', body: fd });
        fecharModal();
        mostrarAlerta(`"${r.descricao}" lançado no CT-e ${r.numero}.${r.paletes?.vale ? ` Saiu o vale-palete nº ${r.paletes.vale.numero} (${r.paletes.vale.quantidade} palete(s)): imprima em Paletes para o cliente assinar.` : ''}`, { tipo: 'sucesso' });
        await carregar();
      } catch (err) { mostrarAlerta(err.message, { tipo: 'erro' }); b.disabled = false; }
    });
  }

  async function abrirAgendamento(id) {
    const c = await api(`/${id}`);
    const atual = c.agendamentos.find((a) => a.status === 'ativo');
    const regra = c.regra_agendamento || {};
    const ct = c.contato || {};
    $('ocModalConteudo').innerHTML = `${cabecalhoCte(c)}
      <h4 style="margin:16px 0 6px;">📅 ${atual ? 'Reagendar a entrega' : 'Agendar a entrega'}</h4>
      ${regra.exige ? `<div class="cte-aviso" style="margin:6px 0;">${esc(regra.cliente || 'O cliente')} exige agendamento.${regra.instrucoes ? `<br><b>Como agendar:</b> <span style="white-space:pre-wrap;">${esc(regra.instrucoes)}</span>` : ''}</div>` : ''}
      ${ct.telefone || ct.email ? `<p class="edi-dica" style="margin:4px 0;">Contato do destinatário: ${[ct.telefone ? `📞 ${esc(ct.telefone)}` : '', ct.email ? `✉ ${esc(ct.email)}` : ''].filter(Boolean).join(' · ')}</p>` : ''}
      ${atual ? `<div class="cte-aviso ok" style="margin:6px 0;">Agendado hoje para <b>${diaSemana(atual.data)}</b>, ${esc(janela(atual))}${atual.senha ? ` · senha <b>${esc(atual.senha)}</b>` : ''}${atual.doca ? ` · doca ${esc(atual.doca)}` : ''}${atual.contato ? ` · com ${esc(atual.contato)}` : ''}
        · <a href="#" id="agCancelar" style="color:var(--vermelho);">cancelar agendamento</a></div>` : ''}
      <div class="oc-form" style="margin-top:10px;">
        <div class="campo"><label for="agData">Data da entrega</label><input type="date" id="agData" min="${esc(estado.dados?.hoje || '')}" value="${esc(atual?.data || '')}" /></div>
        <div class="campo"><label for="agDe">Janela: das</label><input type="time" id="agDe" value="${esc(atual?.hora_de || '')}" /></div>
        <div class="campo"><label for="agAte">até as</label><input type="time" id="agAte" value="${esc(atual?.hora_ate || '')}" /></div>
        <div class="campo"><label for="agSenha">Senha / protocolo</label><input type="text" id="agSenha" maxlength="60" value="${esc(atual?.senha || '')}" /></div>
        <div class="campo"><label for="agDoca">Doca</label><input type="text" id="agDoca" maxlength="40" value="${esc(atual?.doca || '')}" /></div>
        <div class="campo"><label for="agContato">Agendado com (nome)</label><input type="text" id="agContato" maxlength="120" value="${esc(atual?.contato || '')}" /></div>
        <div class="campo inteiro"><label for="agObs">Observação (para o motorista)</label><input type="text" id="agObs" maxlength="500" value="${esc(atual?.observacao || '')}" placeholder="Ex: levar paleteira; descarga por conta do motorista" /></div>
      </div>
      <p class="edi-dica" style="margin:0;">Ao salvar, entra a ocorrência "Entrega agendada" e a previsão de entrega passa a ser a data marcada. A senha e a doca não vão para o cliente nem para o OCOREN.</p>
      <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:10px;">
        <button class="btn btn-secundario" data-oc-fechar style="width:auto;">Fechar</button>
        <button class="btn btn-primario" id="agSalvar" style="width:auto;">${atual ? 'Reagendar' : 'Agendar entrega'}</button></div>`;
    modal.classList.remove('oculto');
    $('agSalvar').addEventListener('click', async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try {
        const r = await api(`/${id}/agendamento`, { method: 'POST', body: JSON.stringify({ data: $('agData').value, hora_de: $('agDe').value, hora_ate: $('agAte').value,
          senha: $('agSenha').value, doca: $('agDoca').value, contato: $('agContato').value, observacao: $('agObs').value }) });
        fecharModal();
        mostrarAlerta(`Entrega do CT-e ${r.numero} ${r.reagendamento ? 'reagendada' : 'agendada'}.`, { tipo: 'sucesso' });
        await carregar();
      } catch (err) { mostrarAlerta(err.message, { tipo: 'erro' }); b.disabled = false; }
    });
    $('agCancelar')?.addEventListener('click', async (ev) => {
      ev.preventDefault();
      const motivo = await pedirTexto('Por que cancelar o agendamento? A previsão volta a ser a de antes.');
      if (!motivo) return;
      try { await api(`/agendamento/${atual.id}/cancelar`, { method: 'POST', body: JSON.stringify({ motivo }) }); mostrarAlerta('Agendamento cancelado.', { tipo: 'sucesso' }); await carregar(); await abrirAgendamento(id); } catch (err) { mostrarAlerta(err.message, { tipo: 'erro' }); }
    });
  }

  async function abrirHistorico(id) {
    const c = await api(`/${id}`);
    const itens = [...c.ocorrencias.map((o) => `<li style="--cor-ev:${COR_TIPO[o.tipo] || '#8a94a6'};"><b>${esc(o.descricao)}</b>
        <small>${dataHora(o.data_hora)}${o.cidade ? ` · ${esc(o.cidade)}${o.uf ? `/${esc(o.uf)}` : ''}` : ''} · lançado por ${esc(o.usuario_nome || '—')}</small>
        ${o.recebedor_nome ? `<small>Recebido por ${esc(o.recebedor_nome)}${o.recebedor_documento ? ` (${esc(o.recebedor_documento)})` : ''}</small>` : ''}
        ${o.nova_previsao ? `<small>Nova previsão: ${diaSemana(o.nova_previsao)}</small>` : ''}
        ${o.observacao ? `<small style="white-space:pre-wrap;">${esc(o.observacao)}</small>` : ''}
        ${o.tratamento_status ? `<small>Tratamento: <b>${ST_TRAT[o.tratamento_status] || esc(o.tratamento_status)}</b>${o.responsavel_nome ? ` · ${esc(o.responsavel_nome)}` : ' · sem responsável'}${o.culpa ? ` · culpa: ${esc(CULPAS_OC[o.culpa] || o.culpa)}` : ''}${o.volumes_faltantes ? ` · ${o.volumes_faltantes} volume(s) faltando` : ''}${o.solucao_texto ? ` · ${esc(o.solucao_texto)}` : ''}
          · <a href="#" data-oc-tratar="${o.id}">abrir o tratamento${o.qtd_fotos ? ` (${o.qtd_fotos} foto(s))` : ''}</a></small>` : ''}
        <small>${o.origem === 'motorista' ? '📱 pelo app do motorista · ' : ''}${o.romaneio_id ? `romaneio ${o.romaneio_id} · ` : ''}${o.tem_comprovante ? `<a href="/api/ocorrencias/ocorrencia/${o.id}/comprovante?token=${encodeURIComponent(token)}" target="_blank" rel="noopener">📎 Ver comprovante</a> · ` : ''}${o.tem_assinatura ? `<a href="/api/ocorrencias/ocorrencia/${o.id}/comprovante?tipo=assinatura&token=${encodeURIComponent(token)}" target="_blank" rel="noopener">✍ Assinatura</a> · ` : ''}${o.latitude != null ? `<a href="https://www.google.com/maps?q=${o.latitude},${o.longitude}" target="_blank" rel="noopener">📍 Local</a> · ` : ''}
          <a href="#" data-oc-apagar="${o.id}" style="color:var(--vermelho);">apagar</a>${o.enviada_edi_em ? ' · enviada no OCOREN' : ''}</small></li>`),
    `<li style="--cor-ev:#8a94a6;"><b>CT-e emitido</b><small>${dataHora(c.autorizado_em)} · ${esc(c.origem || '')}</small></li>`].join('');
    const STATUS_AG = { ativo: 'vale', substituido: 'reagendado depois', cancelado: 'cancelado' };
    const agendas = c.agendamentos.length ? `<h4 style="margin:14px 0 6px;">📅 Agendamentos</h4><table class="edi-tabela"><tbody>${c.agendamentos.map((a) => `<tr${a.status !== 'ativo' ? ' style="opacity:.6;"' : ''}>
        <td style="white-space:nowrap;"><b>${diaSemana(a.data)}</b><br><small>${esc(janela(a))}</small></td>
        <td>${a.senha ? `senha <b>${esc(a.senha)}</b>` : ''}${a.doca ? ` · doca ${esc(a.doca)}` : ''}${a.contato ? `<br><small>com ${esc(a.contato)}</small>` : ''}${a.observacao ? `<br><small>${esc(a.observacao)}</small>` : ''}</td>
        <td><small>${esc(STATUS_AG[a.status] || a.status)}${a.motivo_cancelamento ? `: ${esc(a.motivo_cancelamento)}` : ''}<br>${esc(a.usuario_nome || '')} · ${dataHora(a.criado_em)}</small></td></tr>`).join('')}</tbody></table>` : '';
    $('ocModalConteudo').innerHTML = `${cabecalhoCte(c)}${agendas}<ul class="oc-tempo">${itens}</ul>
      <div style="display:flex; justify-content:flex-end; gap:10px;">
        ${c.chave ? `<button class="btn btn-secundario" id="ocCopiarLink" style="width:auto;">🔗 Copiar link de rastreio</button>` : ''}
        ${!['entregue', 'devolvido'].includes(c.situacao_entrega) && c.status === 'autorizado' ? `<button class="btn btn-secundario" id="ocAgendar" style="width:auto;">📅 Agendar</button><button class="btn btn-primario" id="ocNova" style="width:auto;">+ Ocorrência</button>` : ''}</div>`;
    modal.classList.remove('oculto');
    $('ocAgendar')?.addEventListener('click', () => abrirAgendamento(id).catch((err) => mostrarAlerta(err.message, { tipo: 'erro' })));
    $('ocNova')?.addEventListener('click', () => abrirLancamento(id));
    $('ocCopiarLink')?.addEventListener('click', () => copiar(`${location.origin}/rastreio.html?chave=${c.chave}`));
    document.querySelectorAll('[data-oc-tratar]').forEach((a) => a.addEventListener('click', (ev) => { ev.preventDefault(); window.abrirTratamentoOcorrencia?.(Number(a.dataset.ocTratar)); }));
    document.querySelectorAll('[data-oc-apagar]').forEach((a) => a.addEventListener('click', async (ev) => {
      ev.preventDefault();
      if (!await confirmar('Apagar esta ocorrência? A situação do CT-e é refeita com as que sobrarem.', { tipo: 'perigo', textoOk: 'Apagar' })) return;
      try { await api(`/ocorrencia/${a.dataset.ocApagar}`, { method: 'DELETE' }); await abrirHistorico(id); carregar(); } catch (err) { mostrarAlerta(err.message, { tipo: 'erro' }); }
    }));
  }

  async function copiar(texto) {
    try { await navigator.clipboard.writeText(texto); mostrarAlerta(`Link copiado:\n${texto}`, { tipo: 'sucesso' }); } catch { mostrarAlerta(texto); }
  }
  // ---------------- Romaneios ----------------
  const apiRom = async (caminho, opcoes = {}) => {
    const r = await apiFetch(`/api/romaneios${caminho}`, { ...opcoes, headers: { 'Content-Type': 'application/json', ...(opcoes.headers || {}) } });
    const corpo = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(corpo.erro || 'Erro ao falar com o servidor.');
    return corpo;
  };
  const STATUS_ROM = { aberto: ['Aguardando saída', 'pendente'], em_rota: ['Em rota', 'em_rota'], fechado: ['Fechado', 'entregue'] };
  // O link vai para o celular do motorista: usa o endereço público da empresa (Configuração do CT-e), se houver.
  let baseApp = location.origin;
  apiRom('/link-app').then((r) => { baseApp = r.base || baseApp; }).catch(() => {});
  const linkMotorista = (codigo) => `${baseApp}/motorista.html${codigo ? `?c=${codigo}` : ''}`;
  document.querySelectorAll('[data-oc-aba]').forEach((a) => a.addEventListener('click', () => {
    document.querySelectorAll('[data-oc-aba]').forEach((x) => x.classList.toggle('ativo', x === a));
    $('ocAbaEntregas').classList.toggle('oculto', a.dataset.ocAba !== 'entregas');
    $('ocAbaRomaneios').classList.toggle('oculto', a.dataset.ocAba !== 'romaneios');
    $('ocAbaTratamento').classList.toggle('oculto', a.dataset.ocAba !== 'tratamento');
    if (a.dataset.ocAba === 'romaneios') carregarRomaneios().catch((e) => mostrarAlerta(e.message, { tipo: 'erro' }));
    else if (a.dataset.ocAba === 'tratamento') window.carregarTratamento?.();
    else carregar().catch(() => {});
  }));

  async function carregarRomaneios() {
    const lista = await apiRom('');
    $('ocRomaneios').innerHTML = lista.length ? `<table class="edi-tabela"><thead><tr><th>Nº</th><th>Data</th><th>Motorista</th><th>Placa</th><th class="n">CT-e</th><th>Andamento</th><th>Situação</th><th></th></tr></thead><tbody>
      ${lista.map((r) => `<tr><td><b>${r.id}</b></td><td>${dia(r.data)}</td><td>${esc(r.motorista_nome)}</td><td>${esc(r.placa || '—')}${r.veiculo ? `<br><small style="color:var(--texto-fraco);">${esc(r.veiculo)}</small>` : ''}</td>
        <td class="n">${r.ctes}${r.coletas ? `<br><small style="color:var(--texto-fraco);">+${r.coletas} coleta(s)</small>` : ''}</td><td>${r.entregues} entregue(s)${r.coletas ? ` · ${r.coletadas}/${r.coletas} coletada(s)` : ''}${r.com_ocorrencia ? ` · <span style="color:#d97706;">${r.com_ocorrencia} com ocorrência</span>` : ''}
          <div style="height:5px; background:var(--bg-elevado); border-radius:3px; margin-top:4px; max-width:160px;"><div style="height:5px; border-radius:3px; background:var(--verde); width:${r.ctes ? Math.round((r.entregues / r.ctes) * 100) : 0}%;"></div></div></td>
        <td><span class="oc-sit ${STATUS_ROM[r.status][1]}">${STATUS_ROM[r.status][0]}</span></td>
        <td><div class="oc-linha-acoes"><button class="primario" data-rom-abrir="${r.id}">Abrir</button></div></td></tr>`).join('')}</tbody></table>`
      : '<div class="kanban-vazio">Nenhum romaneio ainda. Marque os CT-e na aba Entregas e clique em "Montar romaneio".</div>';
  }
  $('ocRomaneios').addEventListener('click', (e) => { const b = e.target.closest('[data-rom-abrir]'); if (b) abrirRomaneio(Number(b.dataset.romAbrir)); });
  $('ocLinkMotorista').addEventListener('click', () => copiar(linkMotorista()));

  function formRomaneio(r = {}) {
    return `<div class="oc-form" style="margin-top:14px;">
      <div class="campo"><label for="rmMotorista">Motorista</label><input type="text" id="rmMotorista" maxlength="120" value="${esc(r.motorista_nome || '')}" /></div>
      <div class="campo"><label for="rmDoc">Documento (CPF/CNH)</label><input type="text" id="rmDoc" maxlength="30" value="${esc(r.motorista_documento || '')}" /></div>
      <div class="campo"><label for="rmFone">Celular do motorista</label><input type="text" id="rmFone" maxlength="30" value="${esc(r.motorista_telefone || '')}" /></div>
      <div class="campo"><label for="rmData">Data</label><input type="date" id="rmData" value="${esc(String(r.data || '').slice(0, 10) || new Date().toISOString().slice(0, 10))}" /></div>
      <div class="campo"><label for="rmPlaca">Placa</label><input type="text" id="rmPlaca" maxlength="8" value="${esc(r.placa || '')}" /></div>
      <div class="campo"><label for="rmVeiculo">Veículo</label><input type="text" id="rmVeiculo" maxlength="60" placeholder="Ex: VUC, 3/4, Truck" value="${esc(r.veiculo || '')}" /></div>
      <div class="campo inteiro"><label>Ajudantes da viagem <small style="color:var(--texto-fraco);">(Cadastros básicos; a diária vira conta a pagar ao fechar o romaneio)</small></label>
        <div id="rmAjudantes" data-selecionados="${esc((r.ajudante_ids || []).join(','))}" style="display:flex; flex-wrap:wrap; gap:4px 14px;"><small style="color:var(--texto-fraco);">Carregando…</small></div></div>
      <div class="campo inteiro"><label for="rmObs">Observação</label><input type="text" id="rmObs" value="${esc(r.observacao || '')}" /></div></div>`;
  }
  // Depois de desenhar o formulário: lista de ajudantes e o conjunto do cavalo (placa).
  async function ligarFormRomaneio() {
    const lista = (t) => apiFetch(`/api/cadastros-basicos/${t}?ativos=1`).then((x) => (x.ok ? x.json() : [])).catch(() => []);
    const [ajs, conjuntos, veics] = await Promise.all([lista('ajudantes'), lista('conjuntos_veiculo'), apiFetch('/api/mdfe/veiculos').then((x) => (x.ok ? x.json() : [])).catch(() => [])]);
    const caixa = $('rmAjudantes'); if (!caixa) return;
    const sel = (caixa.dataset.selecionados || '').split(',').map(Number);
    caixa.innerHTML = ajs.length ? ajs.map((a) => `<label class="ac-opcao"><input type="checkbox" data-rm-ajudante="${a.id}" ${sel.includes(a.id) ? 'checked' : ''} /> ${esc(a.nome)}${Number(a.diaria) ? ` <small style="color:var(--texto-fraco);">(${Number(a.diaria).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })})</small>` : ''}</label>`).join('')
      : '<small style="color:var(--texto-fraco);">Nenhum ajudante cadastrado (Configuração » Cadastros básicos » Ajudantes).</small>';
    $('rmPlaca').addEventListener('change', () => {
      const placa = $('rmPlaca').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const cav = veics.find((v) => v.placa === placa);
      const conj = cav && conjuntos.find((c) => c.cavalo_id === cav.id);
      if (!conj) return;
      const carretas = conj.reboques.map((id) => veics.find((v) => v.id === id)?.placa).filter(Boolean);
      if (!$('rmVeiculo').value.trim()) $('rmVeiculo').value = `${conj.descricao || cav.descricao || 'Conjunto'}${carretas.length ? ` + ${carretas.join(', ')}` : ''}`.slice(0, 60);
    });
  }
  const lerFormRomaneio = () => ({ motorista_nome: $('rmMotorista').value, motorista_documento: $('rmDoc').value, motorista_telefone: $('rmFone').value,
    data: $('rmData').value, placa: $('rmPlaca').value, veiculo: $('rmVeiculo').value, observacao: $('rmObs').value,
    ajudante_ids: [...document.querySelectorAll('[data-rm-ajudante]:checked')].map((x) => Number(x.dataset.rmAjudante)) });

  $('ocRepassar').addEventListener('click', () => {
    if (!window.nexoParceiros) { mostrarAlerta('Sem permissão para parceiros.', { tipo: 'erro' }); return; }
    window.nexoParceiros.repassar(marcados(), () => carregar().catch(() => {})).catch((e) => mostrarAlerta(e.message, { tipo: 'erro' }));
  });
  $('ocMontarRomaneio').addEventListener('click', () => {
    const ids = marcados();
    const linhas = (estado.dados?.linhas || []).filter((l) => ids.includes(l.id));
    $('ocModalConteudo').innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center;"><h3 style="margin:0;">🚚 Novo romaneio — ${ids.length} CT-e</h3><span style="cursor:pointer; font-size:18px;" data-oc-fechar>✕</span></div>
      ${formRomaneio()}
      <p class="edi-dica">Ordem de entrega (sugerida por cidade; mude com as setas):</p>
      <ol id="rmOrdem" class="rm-ordem">${linhas.sort((a, b) => `${a.cidade_fim}`.localeCompare(`${b.cidade_fim}`)).map((l) => `<li data-id="${l.id}"><span>CT-e ${esc(l.numero)} · ${esc(l.destinatario_nome || '')} · ${esc(l.cidade_fim || '')}</span>
        <span><button type="button" data-rm-sobe>▲</button><button type="button" data-rm-desce>▼</button></span></li>`).join('')}</ol>
      <div style="display:flex; justify-content:flex-end; gap:10px;"><button class="btn btn-secundario" data-oc-fechar style="width:auto;">Cancelar</button>
        <button class="btn btn-primario" id="rmCriar" style="width:auto;">Montar romaneio</button></div>`;
    modal.classList.remove('oculto');
    ligarFormRomaneio();
    $('rmOrdem').addEventListener('click', (e) => {
      const li = e.target.closest('li'); if (!li) return;
      if (e.target.matches('[data-rm-sobe]') && li.previousElementSibling) li.parentNode.insertBefore(li, li.previousElementSibling);
      if (e.target.matches('[data-rm-desce]') && li.nextElementSibling) li.parentNode.insertBefore(li.nextElementSibling, li);
    });
    $('rmCriar').addEventListener('click', async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try {
        const ctes = [...document.querySelectorAll('#rmOrdem li')].map((li) => Number(li.dataset.id));
        const r = await apiRom('', { method: 'POST', body: JSON.stringify({ ...lerFormRomaneio(), ctes }) });
        await carregar();
        abrirRomaneio(r.id);
      } catch (err) { mostrarAlerta(err.message, { tipo: 'erro' }); b.disabled = false; }
    });
  });

  async function abrirRomaneio(id) {
    const r = await apiRom(`/${id}`);
    const entregues = r.itens.filter((i) => i.situacao === 'entregue').length;
    $('ocModalConteudo').innerHTML = `<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
        <div><h3 style="margin:0;">🚚 Romaneio ${r.id} <span class="oc-sit ${STATUS_ROM[r.status][1]}" style="vertical-align:middle;">${STATUS_ROM[r.status][0]}</span></h3>
        <div style="font-size:12.5px; color:var(--texto-fraco); margin-top:4px;">${dia(r.data)} · ${esc(r.motorista_nome)}${r.placa ? ` · ${esc(r.placa)}` : ''}${r.veiculo ? ` · ${esc(r.veiculo)}` : ''}${r.itens.length ? ` · ${entregues}/${r.itens.length} entregue(s)` : ''}
        ${r.saiu_em ? ` · saiu ${dataHora(r.saiu_em)}` : ''}</div></div><span style="cursor:pointer; font-size:18px;" data-oc-fechar>✕</span></div>
      ${r.status !== 'fechado' && r.documentos_vencidos?.length ? `<div class="cte-aviso erro" style="margin:12px 0;">📄 Documento vencido: ${r.documentos_vencidos.map((d) => `${esc(d.nome)} de ${esc(d.dono)} (${dia(d.validade)})`).join('; ')}. O MDF-e não transmite até atualizar em Frota › Documentos.</div>` : ''}
      ${r.gnre_pendente?.length ? `<div class="cte-aviso erro" style="margin:12px 0;">🧾 ICMS de outra UF sem GNRE paga: ${r.gnre_pendente.map((g) => `CT-e ${esc(g.serie)}/${esc(g.numero)} (${esc(g.uf)}, ${g.guia === 'a_pagar' ? 'guia a pagar' : 'sem guia'})`).join('; ')}. A guia paga tem que acompanhar a carga: gere e pague em Fiscal » GNRE.</div>` : ''}
      ${r.status !== 'fechado' ? `<div class="cte-aviso" style="margin:12px 0;">📱 App do motorista: <b>${esc(linkMotorista())}</b> · código <b style="font-size:15px; letter-spacing:2px;">${esc(r.codigo_acesso)}</b>
        <a href="#" id="rmCopiarLink">copiar link direto</a> · <a href="#" id="rmNovoCodigo">trocar código</a></div>` : ''}
      ${r.itens.length && r.status === 'aberto' ? (() => {
        const k = r.conferencia; const z = k?.resumo;
        if (!k) return '<div class="cte-aviso" style="margin:8px 0;">🔎 Carga ainda não conferida. Use "Conferir carga" e bipe as etiquetas antes de dar saída.</div>';
        if (k.status === 'aberta') return `<div class="cte-aviso" style="margin:8px 0;">🔎 Conferência da carga em andamento (nº ${k.id}).</div>`;
        const ok = !z.faltam && !(z.sobras || []).length;
        return `<div class="cte-aviso ${ok ? 'ok' : 'erro'}" style="margin:8px 0;">🔎 Carga conferida: ${z.lido}/${z.esperado} volume(s)${z.faltam ? ` · <b>faltaram ${z.faltam}</b>` : ''}${(z.sobras || []).length ? ` · <b>${z.sobras.length} volume(s) de outro romaneio</b>` : ''}${ok ? ' ✓' : ''}</div>`;
      })() : ''}
      ${r.itens.length || !r.coletas?.length ? `<table class="edi-tabela" style="margin-top:8px;"><thead><tr><th>#</th><th>CT-e</th><th>Destinatário</th><th>Cidade</th><th>Situação</th></tr></thead><tbody>
      ${r.itens.map((i, k) => `<tr><td>${k + 1}</td><td>${esc(i.serie)}/${esc(i.numero)}<br><small style="color:var(--texto-fraco);">NF ${esc(i.nfs.join(', '))}</small></td>
        <td>${esc(i.destinatario)}<br><small style="color:var(--texto-fraco);">${esc(i.endereco)}${i.bairro ? ` — ${esc(i.bairro)}` : ''}</small>${seloAgenda({ situacao_entrega: i.situacao, agendamento: i.agendamento, exige_agendamento: i.exige_agendamento })}${i.agendamento && i.agendamento.data !== String(r.data).slice(0, 10) && !['entregue', 'devolvido'].includes(i.situacao) ? ' <small style="color:var(--amarelo);">⚠ agendado para outro dia</small>' : ''}</td><td>${esc(i.cidade)}/${esc(i.uf)}</td>
        <td><span class="oc-sit ${esc(i.situacao)}">${esc(situacoes[i.situacao] || i.situacao)}</span>${i.situacao === 'entregue' && i.recebedor ? `<br><small>${esc(i.recebedor)}</small>` : i.ultima ? `<br><small style="color:var(--texto-fraco);">${esc(i.ultima.descricao)}</small>` : ''}</td></tr>`).join('')}
      </tbody></table>` : ''}
      ${r.coletas?.length ? `<h4 style="margin:14px 0 6px;">📦 Coletas (${r.coletas.filter((c) => c.status === 'coletada').length}/${r.coletas.length} feitas)</h4>
      <table class="edi-tabela"><thead><tr><th>Nº</th><th>Remetente</th><th>Cidade</th><th>Situação</th></tr></thead><tbody>
      ${r.coletas.map((c) => `<tr><td>${c.id}</td><td>${esc(c.remetente_nome)}<br><small style="color:var(--texto-fraco);">${esc([c.logradouro, c.numero].filter(Boolean).join(', '))}${c.bairro ? ` — ${esc(c.bairro)}` : ''}</small></td>
        <td>${esc(c.cidade)}/${esc(c.uf)}</td><td><span class="oc-sit ${{ coletada: 'entregue', nao_coletada: 'ocorrencia', cancelada: 'cancelado', em_coleta: 'em_rota' }[c.status] || 'pendente'}">${esc({ pendente: 'A programar', programada: 'Programada', em_coleta: 'Saiu para coletar', coletada: 'Coletada', nao_coletada: 'Não coletada', cancelada: 'Cancelada' }[c.status])}</span>
        ${c.status === 'coletada' ? `<br><small>${c.volumes_coletados} vol. · ${esc(c.entregue_por || '')}</small>` : c.motivo ? `<br><small style="color:var(--texto-fraco);">${esc(c.motivo)}</small>` : ''}</td></tr>`).join('')}</tbody></table>` : ''}
      ${r.status === 'aberto' ? `<details style="margin-top:12px;"><summary style="cursor:pointer;">Editar motorista / veículo</summary>${formRomaneio(r)}<button class="btn btn-secundario" id="rmSalvar" style="width:auto;">Salvar</button></details>` : ''}
      <div style="display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap; margin-top:16px;">
        ${r.status === 'aberto' ? '<button class="btn btn-secundario" id="rmExcluir" style="width:auto; color:var(--vermelho);">Excluir</button>' : ''}
        <a class="btn btn-secundario" href="/api/romaneios/${r.id}/imprimir?token=${encodeURIComponent(token)}" target="_blank" rel="noopener" style="width:auto; text-decoration:none;">🖨 Imprimir</a>
        ${r.itens.length ? `<a class="btn btn-secundario" href="/api/etiquetas/imprimir?ctes=${r.itens.map((i) => i.cte_id).join(',')}&token=${encodeURIComponent(token)}" target="_blank" rel="noopener" style="width:auto; text-decoration:none;">🏷 Etiquetas</a>` : ''}
        ${r.itens.length && r.status !== 'fechado' && window.nexoConferencia ? '<button class="btn btn-secundario" id="rmConferir" style="width:auto;">🔎 Conferir carga</button>' : ''}
        ${window.nexoMdfe && r.status !== 'fechado' ? '<button class="btn btn-secundario" id="rmMdfe" style="width:auto;">📋 Emitir MDF-e</button>' : ''}
        ${r.status === 'aberto' ? `<button class="btn btn-primario" id="rmSaida" style="width:auto;">▶ Dar saída (${r.itens.length ? 'saiu para entrega' : 'saiu para coletar'})</button>` : ''}
        ${r.status === 'em_rota' ? '<button class="btn btn-primario" id="rmFechar" style="width:auto;">✓ Fechar romaneio (retorno)</button>' : ''}</div>`;
    modal.classList.remove('oculto');
    const recarregar = async () => { await abrirRomaneio(id); carregarRomaneios().catch(() => {}); carregar().catch(() => {}); window.nexoColetas?.recarregar(); };
    $('rmConferir')?.addEventListener('click', () => { fecharModal(); window.nexoConferencia.conferirRomaneio(r.id).catch((err) => mostrarAlerta(err.message, { tipo: 'erro' })); });
    $('rmCopiarLink')?.addEventListener('click', (e) => { e.preventDefault(); copiar(linkMotorista(r.codigo_acesso)); });
    $('rmNovoCodigo')?.addEventListener('click', async (e) => {
      e.preventDefault();
      if (!await confirmar('Trocar o código? O código antigo para de funcionar no celular do motorista.', { textoOk: 'Trocar' })) return;
      try { await apiRom(`/${id}/novo-codigo`, { method: 'POST' }); recarregar(); } catch (err) { mostrarAlerta(err.message, { tipo: 'erro' }); }
    });
    if ($('rmAjudantes')) ligarFormRomaneio();
    $('rmSalvar')?.addEventListener('click', async () => { try { await apiRom(`/${id}`, { method: 'PUT', body: JSON.stringify(lerFormRomaneio()) }); recarregar(); } catch (err) { mostrarAlerta(err.message, { tipo: 'erro' }); } });
    $('rmExcluir')?.addEventListener('click', async () => {
      if (!await confirmar('Excluir este romaneio? Os CT-e voltam a ficar livres.', { tipo: 'perigo', textoOk: 'Excluir' })) return;
      try { await apiRom(`/${id}`, { method: 'DELETE' }); fecharModal(); carregarRomaneios(); } catch (err) { mostrarAlerta(err.message, { tipo: 'erro' }); }
    });
    $('rmSaida')?.addEventListener('click', async (e) => {
      const botao = e.currentTarget;   // depois do await o evento perde o currentTarget
      const nCol = (r.coletas || []).filter((c) => c.status === 'programada').length;
      if (!await confirmar(`Dar saída? ${[r.itens.length ? `Os ${r.itens.length} CT-e ficam como "Saiu para entrega".` : '', nCol ? `${nCol} coleta(s) ficam como "Saiu para coletar".` : ''].filter(Boolean).join(' ')}`, { textoOk: 'Dar saída' })) return;
      botao.disabled = true;
      try { const x = await apiRom(`/${id}/saida`, { method: 'POST' }); mostrarAlerta(`Saída registrada${x.ctes ? `: ${x.ctes} CT-e em "Saiu para entrega"` : ''}.`, { tipo: 'sucesso' }); recarregar(); } catch (err) { mostrarAlerta(err.message, { tipo: 'erro' }); }
    });
    $('rmMdfe')?.addEventListener('click', async (e) => {
      const botao = e.currentTarget; botao.disabled = true;
      try { fecharModal(); await window.nexoMdfe.montarDosCtes({ romaneioId: r.id }); } catch (err) { mostrarAlerta(err.message, { tipo: 'erro' }); botao.disabled = false; }
    });
    $('rmFechar')?.addEventListener('click', async () => {
      const pendentes = r.itens.filter((i) => i.situacao === 'em_rota').length;
      const semBaixa = (r.coletas || []).filter((c) => ['programada', 'em_coleta'].includes(c.status)).length;
      const avisos = [pendentes ? `${pendentes} CT-e ainda estão "saiu para entrega" e vão ficar como "Voltou para a base sem entregar".` : '',
        semBaixa ? `${semBaixa} coleta(s) sem baixa vão ficar como "Não coletada" (dá para reprogramar).` : ''].filter(Boolean).join(' ');
      if (!await confirmar(`Fechar o romaneio?${avisos ? ` ${avisos}` : ''}`, { textoOk: 'Fechar' })) return;
      try {
        const x = await apiRom(`/${id}/fechar`, { method: 'POST', body: '{}' });
        mostrarAlerta(`Romaneio fechado.${x.voltaram ? ` ${x.voltaram} CT-e voltaram para a base.` : ''}${x.coletas_sem_baixa ? ` ${x.coletas_sem_baixa} coleta(s) ficaram como não coletadas.` : ''}${x.diarias_lancadas ? ` ${x.diarias_lancadas} diária(s) de ajudante lançada(s) em Contas a pagar.` : ''}`, { tipo: 'sucesso' });
        recarregar();
      } catch (err) { mostrarAlerta(err.message, { tipo: 'erro' }); }
    });
  }

  // ---------------- Feriados ----------------
  async function abrirFeriados(ano = new Date().getFullYear()) {
    const f = await api(`/feriados?ano=${ano}`);
    const UFS = ['', 'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
    $('ocModalConteudo').innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center;">
        <h3 style="margin:0;">📅 Feriados</h3><span style="cursor:pointer; font-size:18px;" data-oc-fechar>✕</span></div>
      <p class="edi-dica" style="margin-top:6px;">A previsão de entrega pula sábados, domingos, estes feriados nacionais e os que você cadastrar para a UF ou a cidade de destino.</p>
      <div style="display:flex; gap:8px; align-items:center; margin-bottom:8px;">
        <button class="btn btn-secundario" data-oc-ano="${f.ano - 1}" style="width:auto; padding:4px 10px;">‹</button><b>${f.ano}</b>
        <button class="btn btn-secundario" data-oc-ano="${f.ano + 1}" style="width:auto; padding:4px 10px;">›</button></div>
      <table class="edi-tabela"><tbody>${f.nacionais.map((x) => `<tr><td style="white-space:nowrap;">${diaSemana(x.data)}</td><td>${esc(x.descricao)}</td><td><small style="color:var(--texto-fraco);">${esc(x.tipo)}</small></td></tr>`).join('')}</tbody></table>
      <h4 style="margin:18px 0 6px;">Estaduais, municipais e folgas</h4>
      ${f.cadastrados.length ? `<table class="edi-tabela"><tbody>${f.cadastrados.map((x) => `<tr><td style="white-space:nowrap;">${x.anual ? `${x.data.slice(8, 10)}/${x.data.slice(5, 7)} <small>(todo ano)</small>` : dia(x.data) + `/${x.data.slice(0, 4)}`}</td>
          <td>${esc(x.descricao)}</td><td>${esc([x.cidade, x.uf].filter(Boolean).join('/') || 'todo o país')}</td>
          <td><a href="#" data-oc-feriado-apagar="${x.id}" style="color:var(--vermelho);">apagar</a></td></tr>`).join('')}</tbody></table>`
    : '<p class="edi-dica">Nenhum cadastrado.</p>'}
      <div class="oc-form" style="margin-top:12px;">
        <div class="campo"><label for="ofData">Data</label><input type="date" id="ofData" /></div>
        <div class="campo"><label for="ofNome">Nome</label><input type="text" id="ofNome" maxlength="120" placeholder="Ex: Aniversário da cidade" /></div>
        <div class="campo"><label for="ofUf">UF (vazio = todo o país)</label><select id="ofUf">${UFS.map((u) => `<option value="${u}">${u || '—'}</option>`).join('')}</select></div>
        <div class="campo"><label for="ofCidade">Cidade (vazio = a UF toda)</label><input type="text" id="ofCidade" maxlength="120" /></div>
        <label class="ag-check inteiro" style="margin-bottom:10px;"><input type="checkbox" id="ofAnual" checked /> Repete todo ano no mesmo dia</label>
      </div>
      <div style="display:flex; justify-content:flex-end;"><button class="btn btn-primario" id="ofSalvar" style="width:auto;">+ Cadastrar feriado</button></div>`;
    modal.classList.remove('oculto');
    document.querySelectorAll('[data-oc-ano]').forEach((b) => b.addEventListener('click', () => abrirFeriados(Number(b.dataset.ocAno))));
    document.querySelectorAll('[data-oc-feriado-apagar]').forEach((a) => a.addEventListener('click', async (e) => {
      e.preventDefault();
      try { await api(`/feriados/${a.dataset.ocFeriadoApagar}`, { method: 'DELETE' }); abrirFeriados(f.ano); } catch (err) { mostrarAlerta(err.message, { tipo: 'erro' }); }
    }));
    $('ofSalvar').addEventListener('click', async () => {
      try {
        await api('/feriados', { method: 'POST', body: JSON.stringify({ data: $('ofData').value, descricao: $('ofNome').value, uf: $('ofUf').value, cidade: $('ofCidade').value, anual: $('ofAnual').checked }) });
        abrirFeriados(f.ano);
      } catch (err) { mostrarAlerta(err.message, { tipo: 'erro' }); }
    });
  }
  $('ocFeriados').addEventListener('click', () => abrirFeriados().catch((e) => mostrarAlerta(e.message, { tipo: 'erro' })));

  $('ocLinkRastreio').addEventListener('click', () => copiar(`${location.origin}/rastreio.html`));
  // A tela de Coletas abre o romaneio daqui.
  window.nexoRomaneio = {
    abrir: async (id) => { if (!catalogo.length) { const c = await api('/catalogo'); catalogo = c.catalogo; situacoes = c.situacoes; $('ocLoteTipo').innerHTML = opcoesCatalogo(); } return abrirRomaneio(id); },
  };
})();
