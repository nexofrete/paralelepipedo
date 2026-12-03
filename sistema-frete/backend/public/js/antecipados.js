// =====================================================================
// Antecipados (409, Faturamento): pedidos com pagamento ANTECIPADO (coluna PRAZO da planilha do ERP) para passar ao
// financeiro cobrar do cliente. Lista com a situação da cobrança (A cobrar, Enviado, Pago, Não cobrar), "Copiar" monta o
// texto de cada pedido (ou dos selecionados) para colar no e-mail/WhatsApp do financeiro e marca como Enviado.
// Regras em src/antecipados.js (/api/antecipados). Usa do dashboard.js: apiFetch, mostrarAlerta, pedirTexto, usuario.
// =====================================================================
(() => {
  const nav = document.getElementById('navAntecipados');
  const cont = document.getElementById('antConteudo');
  if (!nav || !cont) return;
  nav.classList.remove('oculto');
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const rs = (v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
  const num = (v) => Number(v || 0).toLocaleString('pt-BR');
  const dataBr = (v) => (v ? `${String(v).slice(8, 10)}/${String(v).slice(5, 7)}/${String(v).slice(0, 4)}` : '—');
  const dh = (v) => (v ? `${String(v).slice(8, 10)}/${String(v).slice(5, 7)} ${String(v).slice(11, 16)}` : '');
  const cnpjFmt = (c) => { const d = String(c || '').replace(/\D/g, ''); if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5'); if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4'); return d || '—'; };
  const erro = (e) => mostrarAlerta(e.message, { tipo: 'erro' });
  const podeEditar = () => usuario?.perfil === 'admin' || !!usuario?.pode_editar_registros;
  const api = async (c, op = {}) => { const r = await apiFetch(`/api/antecipados${c}`, op); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || 'Erro nos antecipados.'); return j; };
  const enviar = (met, c, b) => api(c, { method: met, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });

  const COBR = { a_cobrar: 'A cobrar', enviado: 'Enviado ao financeiro', pago: 'Pago', nao_cobrar: 'Não cobrar' };
  const CHIPS = [['a_cobrar', 'A cobrar'], ['enviado', 'Enviado ao financeiro'], ['pago', 'Pago'], ['nao_cobrar', 'Não cobrar'], ['cancelados', 'Cancelados no ERP'], ['', 'Todos']];
  const filtro = { cobranca: 'a_cobrar', busca: '', de: '', ate: '' };
  const marcados = new Set();
  let dados = null;

  async function carregar() {
    dados = await api(`?${new URLSearchParams(filtro)}`);
    if (!filtro.de) filtro.de = dados.de;
    if (!filtro.ate) filtro.ate = dados.ate;
    [...marcados].forEach((p) => { if (!dados.pedidos.some((x) => String(x.pedido) === p)) marcados.delete(p); });
    desenhar();
  }
  nav.addEventListener('click', () => carregar().catch(erro));

  // O texto que vai para o financeiro (um pedido).
  function textoPedido(p) {
    const cli = `${p.cliente || '—'}${p.nome_curto && !String(p.cliente || '').toUpperCase().includes(String(p.nome_curto).toUpperCase()) ? ` (${p.nome_curto})` : ''}`;
    return [
      `Pedido: ${p.pedido} — ${dataBr(p.data_pedido)}`,
      `Cliente: ${cli}`,
      `CNPJ: ${cnpjFmt(p.cnpj)}`,
      p.vendedor || p.vendedor_codigo ? `Vendedor: ${p.vendedor || ''}${p.vendedor_codigo ? ` (${p.vendedor_codigo})` : ''}` : null,
      `Condição de pagamento: ${p.prazo || 'ANTECIPADO'}${p.tabela_preco ? ` · Tabela de preço: ${p.tabela_preco}` : ''}`,
      `Total dos produtos: ${rs(p.total_produtos)}`,
      `IPI: ${rs(p.vl_ipi || 0)} | ST: ${rs(p.vl_st || 0)} | ST interna: ${rs(p.vl_st_interna || 0)}`,
      `TOTAL DO PEDIDO: ${rs(p.total_pedido)}`,
      p.obs ? `Obs.: ${p.obs}` : null,
    ].filter(Boolean).join('\n');
  }
  function textoVarios(ps) {
    if (ps.length === 1) return `COBRANÇA ANTECIPADA\n${textoPedido(ps[0])}`;
    const total = ps.reduce((t, p) => t + (p.total_pedido || 0), 0);
    return `COBRANÇA ANTECIPADA — ${ps.length} pedidos\n\n${ps.map(textoPedido).join('\n\n--------------------\n\n')}\n\n====================\nTOTAL GERAL: ${rs(total)} (${ps.length} pedidos)`;
  }
  async function copiarTexto(t) {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(t); return; }
    const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0';
    document.body.appendChild(a); a.focus(); a.select(); const ok = document.execCommand('copy'); a.remove();
    if (!ok) throw new Error('O navegador não deixou copiar.');
  }
  // Copia, mostra no botão e registra (os "A cobrar" passam a "Enviado ao financeiro").
  async function copiar(ps, botao) {
    if (!ps.length) return;
    await copiarTexto(textoVarios(ps));
    if (botao) { const t = botao.textContent; botao.textContent = '✓ Copiado'; botao.classList.add('ant-ok'); setTimeout(() => { botao.textContent = t; botao.classList.remove('ant-ok'); }, 2500); }
    if (podeEditar()) { await enviar('POST', '/copiado', { pedidos: ps.map((p) => p.pedido) }); setTimeout(() => carregar().catch(erro), 900); }
  }

  function desenhar() {
    const d = dados; const r = d.resumo;
    const pode = podeEditar();
    const situacao = (p) => {
      if (p.cancelado) return '<span class="ant-st canc">Cancelado no ERP</span>';
      if (p.nf) return `<span class="ant-st nf" title="Já tem nota fiscal">NF ${esc(p.nf)}</span>`;
      return p.status_wms ? `<span class="ant-st">${esc(p.status_wms)}</span>` : '<small style="color:var(--texto-fraco);">fora do WMS</small>';
    };
    const cobSel = (p) => (pode ? `<select class="ant-cob ${p.cobranca}" data-ant-cob="${esc(p.pedido)}" title="${esc(p.cobranca_por ? `${COBR[p.cobranca]} — ${p.cobranca_por} ${dh(p.cobranca_em)}` : '')}">${Object.entries(COBR).map(([k, v]) => `<option value="${k}" ${k === p.cobranca ? 'selected' : ''}>${k === 'enviado' ? 'Enviado' : v}</option>`).join('')}</select>`
      : `<span class="ant-cob ${p.cobranca}">${COBR[p.cobranca]}</span>`);
    // IPI e ST numa coluna só (os que têm valor); o detalhe no título.
    const impostos = (p) => [['IPI', p.vl_ipi], ['ST', p.vl_st], ['ST int.', p.vl_st_interna]].filter(([, v]) => v).map(([n, v]) => `<small>${n}</small> ${rs(v)}`).join('<br>') || '—';
    const linhas = d.pedidos.map((p) => `<tr class="${p.cancelado ? 'ant-canc' : ''}">
        <td><input type="checkbox" data-ant-marca="${esc(p.pedido)}" ${marcados.has(String(p.pedido)) ? 'checked' : ''}></td>
        <td><button class="mxa-btn ant-copiar" data-ant-copiar="${esc(p.pedido)}" title="Copia os dados do pedido para colar para o financeiro">📋 Copiar</button><div class="ant-obs"><a href="#" data-ant-obs="${esc(p.pedido)}" title="${esc(p.obs || 'Escrever uma observação (vai junto no texto copiado)')}">${p.obs ? `📝 ${esc(p.obs.length > 24 ? `${p.obs.slice(0, 24)}…` : p.obs)}` : '<span style="color:var(--texto-fraco);">📝 obs.</span>'}</a></div></td>
        <td><b>${esc(p.pedido)}</b><br><small>${dataBr(p.data_pedido)}</small></td>
        <td class="ant-cli" title="${esc(p.cliente || '')}">${esc(p.cliente || '—')}${p.nome_curto && !String(p.cliente || '').toUpperCase().includes(String(p.nome_curto).toUpperCase()) ? `<br><small class="mxa-curto">${esc(p.nome_curto)}</small>` : ''}</td>
        <td style="white-space:nowrap;">${cnpjFmt(p.cnpj)}</td><td title="${esc(p.vendedor_codigo ? `Código do vendedor: ${p.vendedor_codigo}` : '')}">${esc(p.vendedor || '—')}</td>
        <td class="n">${rs(p.total_produtos)}</td><td class="n ant-imp" title="${esc(`IPI ${rs(p.vl_ipi || 0)} · ST ${rs(p.vl_st || 0)} · ST interna ${rs(p.vl_st_interna || 0)}`)}">${impostos(p)}</td><td class="n"><b>${rs(p.total_pedido)}</b></td>
        <td>${cobSel(p)}<br>${situacao(p)}${p.copiado_em ? ` <small class="ant-copiou" title="${esc(`Copiado por ${p.copiado_por || ''} em ${dh(p.copiado_em)}`)}">📋 ${dh(p.copiado_em)}</small>` : ''}</td>
        </tr>`).join('');
    const totSel = d.pedidos.filter((p) => marcados.has(String(p.pedido))).reduce((t, p) => t + (p.total_pedido || 0), 0);
    cont.innerHTML = `
      <div class="mxa-topo ant-topo">
        <input id="antBusca" class="cte-entrada" placeholder="🔎 Pedido, cliente, CNPJ ou vendedor" value="${esc(filtro.busca)}">
        <label class="ant-per">De <input type="date" id="antDe" class="cte-entrada" value="${esc(filtro.de)}"></label>
        <label class="ant-per">até <input type="date" id="antAte" class="cte-entrada" value="${esc(filtro.ate)}"></label>
        <span style="flex:1"></span>
        ${pode ? '<button class="btn btn-secundario" id="antCarregar" title="Planilha do ERP com a coluna PRAZO (só os ANTECIPADO entram)">📥 Carregar planilha</button><input type="file" id="antArq" accept=".xlsx,.xls,.csv" class="oculto">' : ''}
        <button class="btn btn-secundario" id="antExcel">📊 Excel</button>
      </div>
      <div class="mxa-abas ant-chips">${CHIPS.map(([k, n]) => { const x = k === 'cancelados' ? { pedidos: r.cancelados } : k ? r[k] : { pedidos: d.pedidos.length };
        return `<button class="mxa-aba ${filtro.cobranca === k ? 'ativa' : ''}" data-ant-chip="${k}"><span>${n}</span><b>${num(x?.pedidos)}</b><small>${x?.total != null ? rs(x.total) : '&nbsp;'}</small></button>`; }).join('')}</div>
      <div class="painel mxa-lista">
        <div class="mxa-dica">Pedidos com prazo ANTECIPADO (planilha do ERP). "📋 Copiar" copia os dados para colar no e-mail ou WhatsApp do financeiro e passa o pedido de "A cobrar" para "Enviado ao financeiro"; quando o cliente pagar, marque "Pago".</div>
        <div class="mxa-acoes"><button class="mxa-btn" id="antTodos">Marcar todos</button><button class="mxa-btn" id="antLimpar">Desmarcar</button>
          <button class="btn btn-primario mx-btn" id="antCopiarSel" ${marcados.size ? '' : 'disabled'}>📋 Copiar os selecionados (${marcados.size}${marcados.size ? ` · ${rs(totSel)}` : ''})</button>
          ${pode ? `<button class="mxa-btn" id="antPagoSel" ${marcados.size ? '' : 'disabled'}>✓ Marcar selecionados como pagos</button>` : ''}<span id="antMsg" class="mxa-dica" style="margin:0;"></span></div>
        <div class="nf-rolagem" style="max-height:calc(100vh - 330px);"><table class="tabela pd-compacta mxa-tab ant-tab"><thead><tr><th></th><th></th><th>Pedido</th><th>Cliente</th><th>CNPJ</th><th>Vendedor</th>
          <th>Produtos</th><th>IPI / ST</th><th>Total pedido</th><th>Cobrança / situação</th></tr></thead>
          <tbody>${linhas || `<tr><td colspan="10" class="mx-vazio">Nenhum pedido antecipado ${filtro.cobranca ? `em "${esc(CHIPS.find((c) => c[0] === filtro.cobranca)[1])}"` : ''} no período. Carregue a planilha do ERP com a coluna PRAZO.</td></tr>`}</tbody></table></div>
      </div>`;
    ligar();
  }

  function ligar() {
    const d = dados; const acha = (n) => d.pedidos.find((p) => String(p.pedido) === String(n));
    let t = null;
    $('antBusca').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { filtro.busca = e.target.value.trim(); carregar().then(() => { const b = $('antBusca'); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }).catch(erro); }, 400); });
    $('antDe').addEventListener('change', (e) => { filtro.de = e.target.value; carregar().catch(erro); });
    $('antAte').addEventListener('change', (e) => { filtro.ate = e.target.value; carregar().catch(erro); });
    cont.querySelectorAll('[data-ant-chip]').forEach((b) => b.addEventListener('click', () => { filtro.cobranca = b.dataset.antChip; marcados.clear(); carregar().catch(erro); }));
    cont.querySelectorAll('[data-ant-marca]').forEach((c) => c.addEventListener('change', () => { if (c.checked) marcados.add(c.dataset.antMarca); else marcados.delete(c.dataset.antMarca); desenhar(); }));
    $('antTodos').addEventListener('click', () => { d.pedidos.forEach((p) => marcados.add(String(p.pedido))); desenhar(); });
    $('antLimpar').addEventListener('click', () => { marcados.clear(); desenhar(); });
    cont.querySelectorAll('[data-ant-copiar]').forEach((b) => b.addEventListener('click', () => copiar([acha(b.dataset.antCopiar)], b).catch(erro)));
    $('antCopiarSel').addEventListener('click', (e) => copiar(d.pedidos.filter((p) => marcados.has(String(p.pedido))), e.currentTarget).catch(erro));
    $('antPagoSel')?.addEventListener('click', async () => {
      const ps = [...marcados]; if (!ps.length) return;
      if (!(await confirmar(`Marcar ${ps.length} pedido(s) como pagos?`))) return;
      for (const p of ps) await enviar('PUT', `/${encodeURIComponent(p)}`, { cobranca: 'pago' });
      marcados.clear(); await carregar();
    });
    cont.querySelectorAll('[data-ant-cob]').forEach((s) => s.addEventListener('change', () => enviar('PUT', `/${encodeURIComponent(s.dataset.antCob)}`, { cobranca: s.value }).then(carregar).catch(erro)));
    cont.querySelectorAll('[data-ant-obs]').forEach((a) => a.addEventListener('click', async (e) => {
      e.preventDefault(); if (!podeEditar()) return;
      const p = acha(a.dataset.antObs);
      const v = await pedirTexto(`Observação do pedido ${p.pedido} (vai junto no texto copiado para o financeiro):`, { valor: p.obs || '' });
      if (v == null) return;
      await enviar('PUT', `/${encodeURIComponent(p.pedido)}`, { obs: v }); await carregar();
    }));
    $('antCarregar')?.addEventListener('click', () => $('antArq').click());
    $('antArq')?.addEventListener('change', async (e) => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      const msg = $('antMsg'); msg.textContent = 'Lendo a planilha...';
      try {
        const fd = new FormData(); fd.append('arquivo', f);
        const j = await api('/planilha', { method: 'POST', body: fd });
        await carregar();
        $('antMsg').textContent = j.antecipados ? `✓ ${num(j.antecipados)} pedido(s) antecipado(s) na planilha, ${num(j.novos)} novo(s).` : 'Nenhum pedido com PRAZO antecipado na planilha.';
      } catch (err) { msg.textContent = ''; erro(err); }
    });
    $('antExcel').addEventListener('click', () => {
      if (typeof window.exportarExcel !== 'function') { mostrarAlerta('Exportação indisponível.', { tipo: 'erro' }); return; }
      const colunas = ['Pedido', 'Data', 'Cliente', 'Nome curto', 'CNPJ', 'Vendedor', 'Cód. vendedor', 'Tabela de preço', 'Prazo', 'Total produtos', 'IPI', 'ST', 'ST interna', 'Total pedido', 'Situação', 'Cobrança', 'Obs.'];
      const linhas = d.pedidos.map((p) => [p.pedido, dataBr(p.data_pedido), p.cliente || '', p.nome_curto || '', cnpjFmt(p.cnpj), p.vendedor || '', p.vendedor_codigo || '', p.tabela_preco || '', p.prazo || '',
        p.total_produtos, p.vl_ipi, p.vl_st, p.vl_st_interna, p.total_pedido, p.cancelado ? 'Cancelado no ERP' : p.nf ? `NF ${p.nf}` : p.status_wms || '', COBR[p.cobranca] || p.cobranca, p.obs || '']);
      window.exportarExcel(`Antecipados ${filtro.de} a ${filtro.ate}`, [{ nome: 'Antecipados', colunas, linhas }]).catch(erro);
    });
  }
})();
