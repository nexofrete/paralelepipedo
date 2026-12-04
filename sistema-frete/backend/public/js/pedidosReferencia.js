// =====================================================================
// Pedidos por referência (411, Faturamento): escolher pedidos da planilha "Pedido grupo por referência" e gerar o relatório que
// junta os itens pela referência (Cód. produto), com o total de unidades e de caixas (fechadas + avulsas) e quanto de cada pedido,
// para separar os pedidos juntos. Regras em src/pedidosReferencia.js (/api/pedidos-referencia).
// Usa do dashboard.js: apiFetch, mostrarAlerta, usuario; Excel pela window.exportarExcel.
// =====================================================================
(() => {
  const nav = document.getElementById('navPedRef');
  const cont = document.getElementById('prfConteudo');
  if (!nav || !cont) return;
  nav.classList.remove('oculto');
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const num = (v, c = 0) => (v == null || v === '' ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: c }));
  const dataBr = (v) => (v ? `${String(v).slice(8, 10)}/${String(v).slice(5, 7)}/${String(v).slice(0, 4)}` : '—');
  const erro = (e) => mostrarAlerta(e.message, { tipo: 'erro' });
  const podeEditar = () => usuario?.perfil === 'admin' || !!usuario?.pode_editar_registros;
  const api = async (c, op = {}) => { const r = await apiFetch(`/api/pedidos-referencia${c}`, op); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || 'Erro nos pedidos por referência.'); return j; };
  // "34 cx + 26 un" (sem embalagem: só as unidades).
  const cxTxt = (x) => (x.caixas == null ? `${num(x.avulsas, 3)} un` : `${x.caixas ? `${num(x.caixas)} cx` : ''}${x.caixas && x.avulsas ? ' + ' : ''}${x.avulsas ? `${num(x.avulsas, 3)} un` : ''}` || '0');

  const filtro = { de: '', ate: '', busca: '', operacao: '', faturados: '' };
  const marcados = new Set();
  let dados = null; let rel = null; let ordem = 'codigo'; let buscaRef = '';

  async function carregar() {
    dados = await api(`/pedidos?${new URLSearchParams(filtro)}`);
    if (!filtro.de) filtro.de = dados.de;
    if (!filtro.ate) filtro.ate = dados.ate;
    if (rel) desenharRelatorio(); else desenhar();
  }
  nav.addEventListener('click', () => { rel = null; carregar().catch(erro); });

  function desenhar() {
    const d = dados; const l = d.leitura;
    const sel = d.pedidos.filter((p) => marcados.has(String(p.pedido)));
    const linhas = d.pedidos.map((p) => `<tr class="${marcados.has(String(p.pedido)) ? 'prf-sel' : ''}" data-prf-linha="${esc(p.pedido)}">
        <td><input type="checkbox" data-prf-marca="${esc(p.pedido)}" ${marcados.has(String(p.pedido)) ? 'checked' : ''}></td>
        <td><b>${esc(p.pedido)}</b></td><td>${dataBr(p.data)}</td>
        <td class="prf-cli" title="${esc(`${p.cliente || ''}${p.cliente_codigo ? ` (${p.cliente_codigo})` : ''}`)}">${esc(p.cliente || '—')}${p.nome_curto ? `<br><small class="mxa-curto">${esc(p.nome_curto)}</small>` : ''}</td>
        <td>${esc(p.uf || '')}</td><td class="prf-op" title="${esc(p.operacao || '')}">${esc(p.operacao || '—')}</td>
        <td class="n">${num(p.itens)}</td><td class="n">${num(p.unidades, 3)}</td><td class="n">${num(p.caixas, 1)}</td>
        <td>${p.faturado ? `<span class="ant-st nf">NF ${esc(p.nf)}</span>` : p.status_wms ? `<span class="ant-st">${esc(p.status_wms)}</span>` : '<small style="color:var(--texto-fraco);">—</small>'}</td></tr>`).join('');
    cont.innerHTML = `
      <div class="mxa-topo ant-topo">
        <input id="prfBusca" class="cte-entrada" placeholder="🔎 Pedido, cliente ou UF" value="${esc(filtro.busca)}">
        <label class="ant-per">De <input type="date" id="prfDe" class="cte-entrada" value="${esc(filtro.de)}"></label>
        <label class="ant-per">até <input type="date" id="prfAte" class="cte-entrada" value="${esc(filtro.ate)}"></label>
        <select id="prfOp" class="cte-entrada prf-sel-op"><option value="">Todas as operações</option>${d.operacoes.map((o) => `<option ${o === filtro.operacao ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>
        <label class="ant-per"><input type="checkbox" id="prfFat" ${filtro.faturados ? 'checked' : ''}> mostrar os já faturados</label>
        <span style="flex:1"></span>
        ${podeEditar() ? '<button class="btn btn-secundario" id="prfCarregar" title="Planilha do ERP Pedido grupo por referência (.xls, .xlsx ou .csv)">📥 Carregar planilha</button><input type="file" id="prfArq" accept=".xlsx,.xls,.csv" class="oculto">' : ''}
      </div>
      <div class="painel mxa-lista">
        <div class="ant-leitura ${l ? '' : 'ruim'}">${l ? `Última planilha: <b>${esc(l.arquivo)}</b> (${dataBr(l.em.slice(0, 10))} ${new Date(l.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}): ${num(l.pedidos)} pedidos, ${num(l.itens)} itens. Também entra sozinha pela Pasta das planilhas e pelo Carregar planilhas da tela Pedidos.`
          : 'Carregue a planilha do ERP <b>Pedido grupo por referência</b> (uma linha por pedido e produto, com Nr. pedido, Cód. produto, Qt. pedida e Qt. embalagem): pelo botão Carregar planilha, pela Pasta das planilhas ou pelo Carregar planilhas da tela Pedidos.'}</div>
        <div class="mxa-acoes"><button class="mxa-btn" id="prfTodos">Marcar todos da lista</button><button class="mxa-btn" id="prfLimpar">Desmarcar</button>
          <button class="btn btn-primario mx-btn" id="prfGerar" ${marcados.size ? '' : 'disabled'}>📦 Gerar relatório por referência (${marcados.size} pedido${marcados.size === 1 ? '' : 's'}${sel.length ? ` · ${num(sel.reduce((t, p) => t + p.caixas, 0), 1)} cx` : ''})</button>
          <span class="mxa-dica" style="margin:0;">${num(d.pedidos.length)} pedido(s) na lista${filtro.faturados ? '' : ' (sem os já faturados)'}.</span></div>
        <div class="nf-rolagem" style="max-height:calc(100vh - 360px);"><table class="tabela pd-compacta mxa-tab prf-tab"><thead><tr><th></th><th>Pedido</th><th>Emissão</th><th>Cliente</th><th>UF</th><th>Operação</th>
          <th>Itens</th><th>Unidades</th><th>Caixas</th><th>Situação</th></tr></thead>
          <tbody>${linhas || `<tr><td colspan="10" class="mx-vazio">Nenhum pedido ${l ? 'com esses filtros' : 'carregado'}.</td></tr>`}</tbody></table></div>
      </div>`;
    ligar();
  }

  function ligar() {
    let t = null;
    const recarregar = () => carregar().catch(erro);
    $('prfBusca').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { filtro.busca = e.target.value.trim(); carregar().then(() => { const b = $('prfBusca'); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }).catch(erro); }, 400); });
    $('prfDe').addEventListener('change', (e) => { filtro.de = e.target.value; recarregar(); });
    $('prfAte').addEventListener('change', (e) => { filtro.ate = e.target.value; recarregar(); });
    $('prfOp').addEventListener('change', (e) => { filtro.operacao = e.target.value; recarregar(); });
    $('prfFat').addEventListener('change', (e) => { filtro.faturados = e.target.checked ? '1' : ''; recarregar(); });
    // Clicar na linha marca/desmarca o pedido.
    cont.querySelectorAll('[data-prf-linha]').forEach((tr) => tr.addEventListener('click', (e) => {
      const n = tr.dataset.prfLinha; if (e.target.closest('input[type=checkbox]')) { if (e.target.checked) marcados.add(n); else marcados.delete(n); } else if (marcados.has(n)) marcados.delete(n); else marcados.add(n);
      desenhar();
    }));
    $('prfTodos').addEventListener('click', () => { dados.pedidos.forEach((p) => marcados.add(String(p.pedido))); desenhar(); });
    $('prfLimpar').addEventListener('click', () => { marcados.clear(); desenhar(); });
    $('prfGerar').addEventListener('click', async () => {
      try { rel = await api('/relatorio', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pedidos: [...marcados] }) }); buscaRef = ''; desenharRelatorio(); } catch (err) { erro(err); }
    });
    $('prfCarregar')?.addEventListener('click', () => $('prfArq').click());
    $('prfArq')?.addEventListener('change', async (e) => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      const b = $('prfCarregar'); b.disabled = true; b.textContent = 'Lendo a planilha...';
      try {
        const fd = new FormData(); fd.append('arquivo', f);
        const j = await api('/planilha', { method: 'POST', body: fd });
        await carregar();
        mostrarAlerta(`Planilha carregada: ${num(j.pedidos)} pedido(s), ${num(j.itens)} item(ns).`, { tipo: 'sucesso' });
      } catch (err) { erro(err); b.disabled = false; b.textContent = '📥 Carregar planilha'; }
    });
  }

  // ---- Relatório por referência
  const ORDENS = { codigo: 'Referência (A-Z)', caixas: 'Mais caixas primeiro', produto: 'Produto (A-Z)' };
  function refsOrdenadas() {
    const b = buscaRef.toLowerCase();
    const ls = rel.referencias.filter((r) => !b || `${r.codigo} ${r.produto || ''}`.toLowerCase().includes(b));
    if (ordem === 'caixas') ls.sort((a, c) => (c.caixas_fracao ?? 0) - (a.caixas_fracao ?? 0) || a.codigo.localeCompare(c.codigo));
    else if (ordem === 'produto') ls.sort((a, c) => String(a.produto || '').localeCompare(String(c.produto || '')));
    else ls.sort((a, c) => a.codigo.localeCompare(c.codigo, 'pt-BR', { numeric: true }));
    return ls;
  }
  const pedidosTxt = (r) => r.pedidos.map((p) => `${p.pedido}: ${cxTxt(p)}`).join(' · ');
  function desenharRelatorio() {
    const t = rel.totais; const ls = refsOrdenadas();
    cont.innerHTML = `
      <div class="mxa-topo ant-topo">
        <button class="btn btn-secundario" id="prfVoltar">← Voltar aos pedidos</button>
        <input id="prfBuscaRef" class="cte-entrada" placeholder="🔎 Referência ou produto" value="${esc(buscaRef)}">
        <select id="prfOrdem" class="cte-entrada" style="width:auto;">${Object.entries(ORDENS).map(([k, v]) => `<option value="${k}" ${k === ordem ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <span style="flex:1"></span>
        <button class="btn btn-secundario" id="prfExcel">📊 Excel</button>
        <button class="btn btn-primario" id="prfImprimir">🖨 Imprimir / PDF</button>
      </div>
      <div class="mxa-abas prf-cards">
        <div class="mxa-aba"><span>Pedidos</span><b>${num(rel.pedidos.length)}</b><small>${esc(rel.pedidos.slice(0, 8).join(', '))}${rel.pedidos.length > 8 ? '…' : ''}</small></div>
        <div class="mxa-aba"><span>Referências</span><b>${num(t.referencias)}</b><small>${num(t.com_avulsas)} com unidades avulsas</small></div>
        <div class="mxa-aba"><span>Caixas fechadas</span><b>${num(t.caixas)}</b><small>somadas por referência</small></div>
        <div class="mxa-aba"><span>Unidades</span><b>${num(t.unidades, 3)}</b><small>&nbsp;</small></div>
      </div>
      ${rel.sem_itens.length ? `<div class="ant-leitura ruim">⚠ Sem itens na planilha carregada: ${esc(rel.sem_itens.join(', '))}.</div>` : ''}
      <div class="painel mxa-lista">
        <div class="mxa-dica">Cada referência com a soma das unidades dos pedidos escolhidos e as caixas: <b>caixas fechadas</b> (unidades ÷ embalagem) e as <b>unidades avulsas</b> que sobram. Em Pedidos, quanto vai para cada um.</div>
        <div class="nf-rolagem" style="max-height:calc(100vh - 380px);"><table class="tabela pd-compacta mxa-tab prf-tab"><thead><tr><th>Referência</th><th>Produto</th><th>Emb.</th><th>Unidades</th><th>Caixas</th><th>Avulsas (un)</th><th>Pedidos</th></tr></thead>
          <tbody>${ls.map((r) => `<tr><td><b>${esc(r.codigo)}</b></td><td class="prf-prod" title="${esc(r.produto || '')}">${esc(r.produto || '—')}</td><td class="n">${num(r.embalagem, 3)}</td>
            <td class="n">${num(r.unidades, 3)}</td><td class="n prf-cx">${r.caixas == null ? '—' : num(r.caixas)}</td><td class="n">${r.avulsas ? num(r.avulsas, 3) : ''}</td>
            <td class="prf-peds">${r.pedidos.map((p) => `<span class="prf-ped" title="${esc(p.cliente || '')}">${esc(p.pedido)}: ${cxTxt(p)}</span>`).join(' ')}</td></tr>`).join('')
            || '<tr><td colspan="7" class="mx-vazio">Nenhuma referência.</td></tr>'}</tbody></table></div>
      </div>`;
    $('prfVoltar').addEventListener('click', () => { rel = null; desenhar(); });
    let tm = null;
    $('prfBuscaRef').addEventListener('input', (e) => { clearTimeout(tm); tm = setTimeout(() => { buscaRef = e.target.value.trim(); desenharRelatorio(); const b = $('prfBuscaRef'); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }, 300); });
    $('prfOrdem').addEventListener('change', (e) => { ordem = e.target.value; desenharRelatorio(); });
    $('prfExcel').addEventListener('click', () => {
      if (typeof window.exportarExcel !== 'function') { mostrarAlerta('Exportação indisponível.', { tipo: 'erro' }); return; }
      const refs = refsOrdenadas();
      const porRef = { nome: 'Por referência', colunas: ['Referência', 'Produto', 'Embalagem', 'Unidades', 'Caixas fechadas', 'Unidades avulsas', 'Pedidos'],
        linhas: refs.map((r) => [r.codigo, r.produto || '', r.embalagem, r.unidades, r.caixas, r.avulsas, pedidosTxt(r)]) };
      const det = { nome: 'Referência x pedido', colunas: ['Referência', 'Produto', 'Embalagem', 'Pedido', 'Cliente', 'Unidades', 'Caixas fechadas', 'Unidades avulsas'],
        linhas: refs.flatMap((r) => r.pedidos.map((p) => [r.codigo, r.produto || '', r.embalagem, p.pedido, p.cliente || '', p.qtd, p.caixas, p.avulsas])) };
      window.exportarExcel(`Pedidos por referência ${new Date().toLocaleDateString('pt-BR').replace(/\//g, '-')}`, [porRef, det]).catch(erro);
    });
    $('prfImprimir').addEventListener('click', imprimir);
  }

  // Folha para a separação: A4 deitada, uma linha por referência com a caixinha para marcar o que já foi separado.
  function imprimir() {
    const t = rel.totais; const ls = refsOrdenadas();
    const w = window.open('', '_blank');
    if (!w) { mostrarAlerta('O navegador bloqueou a janela de impressão. Libere os pop-ups para este endereço.', { tipo: 'erro' }); return; }
    const agora = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Pedidos por referência</title><style>
      @page { size: A4 landscape; margin: 10mm; }
      body { font-family: Arial, Helvetica, sans-serif; font-size: 11px; color: #111; margin: 0; }
      h1 { font-size: 16px; margin: 0 0 4px; } .sub { color: #444; margin-bottom: 8px; }
      table { width: 100%; border-collapse: collapse; } th, td { border: 1px solid #999; padding: 3px 5px; vertical-align: top; }
      th { background: #e5e7eb; text-align: left; } td.n { text-align: right; white-space: nowrap; } td.cx { font-weight: bold; font-size: 12px; }
      td.ok { width: 18px; } .box { display: inline-block; width: 12px; height: 12px; border: 1.5px solid #111; }
      tr { page-break-inside: avoid; } thead { display: table-header-group; }
      .tot { margin: 6px 0 8px; font-size: 12px; } .tot b { margin-right: 14px; }
    </style></head><body>
      <h1>Pedidos por referência — separação</h1>
      <div class="sub">${esc(agora)} · ${esc(usuario?.nome || '')} · Pedidos (${rel.pedidos.length}): ${esc(rel.pedidos.join(', '))}</div>
      <div class="tot"><b>${num(t.referencias)} referências</b><b>${num(t.caixas)} caixas fechadas</b><b>${num(t.unidades, 3)} unidades</b>${t.com_avulsas ? `<b>${num(t.com_avulsas)} com avulsas</b>` : ''}</div>
      <table><thead><tr><th>✓</th><th>Referência</th><th>Produto</th><th>Emb.</th><th>Unidades</th><th>Caixas</th><th>Avulsas</th><th>Pedidos</th></tr></thead><tbody>
      ${ls.map((r) => `<tr><td class="ok"><span class="box"></span></td><td><b>${esc(r.codigo)}</b></td><td>${esc(r.produto || '')}</td><td class="n">${num(r.embalagem, 3)}</td><td class="n">${num(r.unidades, 3)}</td>
        <td class="n cx">${r.caixas == null ? '—' : num(r.caixas)}</td><td class="n">${r.avulsas ? num(r.avulsas, 3) : ''}</td><td>${esc(pedidosTxt(r))}</td></tr>`).join('')}
      </tbody></table><script>window.onload = () => setTimeout(() => window.print(), 300);<\/script></body></html>`);
    w.document.close();
  }
})();
