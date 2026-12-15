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

  const COBR = { a_cobrar: 'A cobrar', enviado: 'Enviado ao financeiro', pago: 'Pago', a_prazo: 'A prazo', nao_cobrar: 'Não cobrar' };
  const CHIPS = [['a_cobrar', 'A cobrar'], ['enviado', 'Enviado ao financeiro'], ['pago', 'Pago'], ['a_prazo', 'A prazo (outros prazos)'], ['nao_cobrar', 'Não cobrar'], ['faturados', 'Já faturados'], ['cancelados', 'Cancelados no ERP'], ['', 'Todos']];
  // O que se cobra antes: o valor antecipado informado (parte da nota, nos pedidos a prazo) ou o total do pedido.
  const parcial = (p) => p.valor_cobrar != null && p.valor_cobrar !== p.total_pedido;
  const aCobrar = (p) => p.valor_cobrar ?? p.total_pedido;
  const numBr = (t) => { const s = String(t || '').replace(/[^\d,.-]/g, ''); if (!s) return null; const n = Number(s.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s); return Number.isFinite(n) ? n : NaN; };
  const filtro = { cobranca: 'a_cobrar', busca: '', de: '', ate: '' };
  const marcados = new Set();
  let dados = null;

  // Cada carga ganha um número: a resposta de uma busca antiga (que chega depois da nova) é descartada.
  let seqCarga = 0; let tmBusca = null;
  async function carregar() {
    const n = ++seqCarga;
    const d = await api(`?${new URLSearchParams(filtro)}`);
    if (n !== seqCarga) return;
    dados = d;
    if (!filtro.de) filtro.de = dados.de;
    if (!filtro.ate) filtro.ate = dados.ate;
    [...marcados].forEach((p) => { if (!dados.pedidos.some((x) => String(x.pedido) === p)) marcados.delete(p); });
    desenhar();
  }
  nav.addEventListener('click', () => carregar().catch(erro));

  // ---- E-mail para o financeiro: assunto, corpo formatado (HTML com estilos na linha, para colar no Outlook/Gmail) e texto simples.
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(`nexofreteAnt.${k}`); localStorage.setItem(`nexofreteAnt.${k}`, v); } catch (e) { /* sem armazenamento */ } return null; };
  // No e-mail vai só o nome completo do cliente (razão social, NM_CLIENTE da planilha), sem o nome curto/fantasia, para não confundir o financeiro.
  const nomeCli = (p) => p.cliente || p.nome_curto || '—';
  const vend = (p) => (p.vendedor || p.vendedor_codigo ? `${p.vendedor || ''}${p.vendedor_codigo ? ` (${p.vendedor_codigo})` : ''}` : '—');
  const totalDe = (ps) => ps.reduce((t, p) => t + (aCobrar(p) || 0), 0);
  const assunto = (ps) => (ps.length === 1 ? `Cobrança antecipada - Pedido ${ps[0].pedido} - ${ps[0].cliente || ps[0].nome_curto || ''}${aCobrar(ps[0]) != null ? ` - ${rs(aCobrar(ps[0]))}` : ''}`
    : `Cobrança antecipada - ${ps.length} pedidos - ${rs(totalDe(ps))}`);
  const saudacao = (ps) => (ps.length === 1 ? (parcial(ps[0]) ? `Segue o pedido com parte do pagamento antecipado (${rs(ps[0].valor_cobrar)}) para cobrança do cliente.` : 'Segue o pedido com pagamento antecipado para cobrança do cliente.')
    : `Seguem os ${ps.length} pedidos com pagamento antecipado para cobrança dos clientes.`);
  const PEDIDO_FIM = 'Por favor, enviem ao cliente os dados para pagamento e nos avisem assim que o pagamento for confirmado, para liberarmos o faturamento.';
  const assinatura = () => (usuario?.nome ? `Atenciosamente,\n${usuario.nome}` : 'Atenciosamente,');

  // Campos opcionais do e-mail: só entram os que a planilha trouxe (sem linhas "—"; com vários pedidos, a coluna some se ninguém tiver).
  const SEM_TOTAL = 'não veio na planilha do ERP';
  const OPC = [
    { rot: 'Vendedor', tem: (p) => p.vendedor || p.vendedor_codigo, v: (p) => esc(vend(p)) },
    { rot: 'Total dos produtos', curto: 'Produtos', n: true, tem: (p) => p.total_produtos != null, v: (p) => rs(p.total_produtos) },
    { rot: 'IPI', n: true, tem: (p) => p.vl_ipi != null, v: (p) => rs(p.vl_ipi) },
    { rot: 'ST', n: true, tem: (p) => p.vl_st != null, v: (p) => rs(p.vl_st) },
    { rot: 'ST interna', n: true, tem: (p) => !!p.vl_st_interna, v: (p) => rs(p.vl_st_interna) },
  ];
  const totalTxt = (p) => (p.total_pedido == null ? SEM_TOTAL : rs(p.total_pedido));
  const condicao = (p) => `${p.prazo || (p.cobranca === 'a_prazo' ? '—' : 'ANTECIPADO')}${p.tabela_preco ? ` (tabela de preço ${p.tabela_preco})` : ''}`;
  const semTotal = (ps) => ps.filter((p) => p.total_pedido == null).length;

  function emailHtml(ps) {
    const F = 'font-family:Calibri,Arial,Helvetica,sans-serif;font-size:14px;color:#1f2937;';
    const th = 'background:#1e3a8a;color:#ffffff;font-weight:bold;padding:6px 7px;border:1px solid #1e3a8a;text-align:left;font-size:13px;white-space:nowrap;';
    const td = `padding:${ps.length > 1 ? '5px 7px' : '6px 10px'};border:1px solid #cbd5e1;font-size:13px;vertical-align:top;`;
    const tdn = `${td}text-align:right;white-space:nowrap;`;
    const e = esc;
    let tabela;
    if (ps.length === 1) {
      const p = ps[0];
      const lin = (k, v, forte) => `<tr><td style="${td}background:#f1f5f9;font-weight:bold;width:190px;">${k}</td><td style="${td}${forte ? 'font-weight:bold;font-size:15px;color:#1e3a8a;' : ''}">${v}</td></tr>`;
      tabela = `<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;${F}">
        ${lin('Pedido', `<b>${e(p.pedido)}</b>`)}${lin('Data do pedido', dataBr(p.data_pedido))}${lin('Cliente', e(nomeCli(p)))}${p.cnpj ? lin('CNPJ', cnpjFmt(p.cnpj)) : ''}
        ${OPC.filter((c) => c.rot === 'Vendedor' && c.tem(p)).map((c) => lin(c.rot, c.v(p))).join('')}${lin('Condição de pagamento', e(condicao(p)))}
        ${OPC.filter((c) => c.n && c.tem(p)).map((c) => lin(c.rot, c.v(p))).join('')}
        ${lin('TOTAL DO PEDIDO', p.total_pedido == null ? `<span style="color:#b45309;font-weight:normal;font-size:13px;">${SEM_TOTAL}</span>` : rs(p.total_pedido), !parcial(p))}
        ${parcial(p) ? lin('VALOR A COBRAR ANTECIPADO', rs(p.valor_cobrar), true) : ''}${p.obs ? lin('Observação', e(p.obs)) : ''}</table>`;
    } else {
      const cols = OPC.filter((c) => ps.some((p) => c.tem(p)));
      const temObs = ps.some((p) => p.obs); const temCnpj = ps.some((p) => p.cnpj); const temParc = ps.some(parcial);
      const nCols = 3 + (temCnpj ? 1 : 0) + cols.length + (temParc ? 1 : 0);
      const st = semTotal(ps);
      tabela = `<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;${F}">
        <tr><th style="${th}">Pedido</th><th style="${th}">Data</th><th style="${th}">Cliente</th>${temCnpj ? `<th style="${th}">CNPJ</th>` : ''}${cols.map((c) => `<th style="${th}${c.n ? 'text-align:right;' : ''}">${c.curto || c.rot}</th>`).join('')}
          <th style="${th}text-align:right;">Total do pedido</th>${temParc ? `<th style="${th}text-align:right;">A cobrar antecipado</th>` : ''}${temObs ? `<th style="${th}">Observação</th>` : ''}</tr>
        ${ps.map((p, i) => `<tr style="${i % 2 ? 'background:#f8fafc;' : ''}"><td style="${td}"><b>${e(p.pedido)}</b></td><td style="${td}white-space:nowrap;">${dataBr(p.data_pedido)}</td><td style="${td}">${e(nomeCli(p))}</td>
          ${temCnpj ? `<td style="${td}white-space:nowrap;">${p.cnpj ? cnpjFmt(p.cnpj) : ''}</td>` : ''}${cols.map((c) => `<td style="${c.n ? tdn : td}">${c.tem(p) ? c.v(p) : ''}</td>`).join('')}
          <td style="${tdn}${temParc ? '' : 'font-weight:bold;'}">${p.total_pedido == null ? `<span style="color:#b45309;font-weight:normal;">${SEM_TOTAL}</span>` : rs(p.total_pedido)}</td>${temParc ? `<td style="${tdn}font-weight:bold;">${rs(aCobrar(p))}</td>` : ''}${temObs ? `<td style="${td}">${e(p.obs || '')}</td>` : ''}</tr>`).join('')}
        <tr><td colspan="${nCols}" style="${td}background:#e0e7ff;font-weight:bold;text-align:right;">${temParc ? 'TOTAL A COBRAR' : 'TOTAL GERAL'} (${ps.length} pedidos${st ? `; ${st} sem valor` : ''})</td><td style="${tdn}background:#e0e7ff;font-weight:bold;font-size:15px;color:#1e3a8a;">${rs(totalDe(ps))}</td>${temObs ? `<td style="${td}background:#e0e7ff;"></td>` : ''}</tr></table>`;
    }
    return `<div style="${F}"><p style="margin:0 0 10px;">Olá, equipe do financeiro,</p><p style="margin:0 0 12px;">${e(saudacao(ps))}</p>${tabela}
      <p style="margin:14px 0 10px;">${e(PEDIDO_FIM)}</p><p style="margin:0;">${e(assinatura()).replace('\n', '<br>')}</p></div>`;
  }
  function emailTexto(ps) {
    const um = (p) => [`Pedido: ${p.pedido} - ${dataBr(p.data_pedido)}`, `Cliente: ${nomeCli(p)}`, p.cnpj ? `CNPJ: ${cnpjFmt(p.cnpj)}` : null,
      p.vendedor || p.vendedor_codigo ? `Vendedor: ${vend(p)}` : null, `Condição de pagamento: ${condicao(p)}`,
      ...OPC.filter((c) => c.n && c.tem(p)).map((c) => `${c.rot}: ${c.v(p)}`), `TOTAL DO PEDIDO: ${totalTxt(p)}`, parcial(p) ? `VALOR A COBRAR ANTECIPADO: ${rs(p.valor_cobrar)}` : null, p.obs ? `Observação: ${p.obs}` : null].filter(Boolean).join('\n');
    const st = semTotal(ps);
    return `Olá, equipe do financeiro,\n\n${saudacao(ps)}\n\n${ps.map(um).join('\n\n----------\n\n')}${ps.length > 1 ? `\n\n${ps.some(parcial) ? 'TOTAL A COBRAR' : 'TOTAL GERAL'} (${ps.length} pedidos${st ? `; ${st} sem valor` : ''}): ${rs(totalDe(ps))}` : ''}\n\n${PEDIDO_FIM}\n\n${assinatura()}`;
  }
  // Copia formatado (HTML) e, para quem não aceita, o texto simples. Funciona também sem HTTPS (servidor na rede local).
  async function copiarFormatado(html, texto) {
    if (navigator.clipboard?.write && window.isSecureContext && window.ClipboardItem) {
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([texto], { type: 'text/plain' }) })]);
      return;
    }
    const ao = (e) => { e.clipboardData.setData('text/html', html); e.clipboardData.setData('text/plain', texto); e.preventDefault(); };
    const a = document.createElement('textarea'); a.value = texto; a.style.position = 'fixed'; a.style.opacity = '0';
    document.body.appendChild(a); a.focus(); a.select();
    document.addEventListener('copy', ao);
    let ok = false; try { ok = document.execCommand('copy'); } finally { document.removeEventListener('copy', ao); a.remove(); }
    if (!ok) throw new Error('O navegador não deixou copiar.');
  }
  async function copiarSimples(t) {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(t); return; }
    const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0';
    document.body.appendChild(a); a.focus(); a.select(); const ok = document.execCommand('copy'); a.remove();
    if (!ok) throw new Error('O navegador não deixou copiar.');
  }
  const avisar = (b, txt = '✓ Copiado') => { if (!b) return; const t = b.textContent; b.textContent = txt; b.classList.add('ant-ok'); setTimeout(() => { b.textContent = t; b.classList.remove('ant-ok'); }, 2500); };
  // Registra que foi para o financeiro (os "A cobrar" passam a "Enviado ao financeiro").
  let registrados = false; let recarregarAoFechar = false;
  async function registrar(ps) {
    if (registrados || !podeEditar()) return;
    registrados = true;
    await enviar('POST', '/copiado', { pedidos: ps.map((p) => p.pedido) });
  }

  // Janela do e-mail: Para (guardado neste navegador), assunto e a prévia; copiar o e-mail formatado, o assunto, ou abrir o programa de e-mail.
  function copiar(ps) {
    if (!ps.length) return;
    registrados = false;
    let m = $('modalAntEmail');
    if (!m) {
      m = document.createElement('div'); m.className = 'modal-overlay'; m.id = 'modalAntEmail';
      m.innerHTML = '<div class="painel modal-card" style="width:100%; max-width:1180px; max-height:94vh; overflow-y:auto; padding:20px 24px;" id="antEmailCard"></div>';
      document.body.appendChild(m);
      m.addEventListener('click', (e) => {
        if (e.target === m || e.target.closest('[data-ant-fechar]')) { m.classList.add('oculto'); if (registrados || recarregarAoFechar) { recarregarAoFechar = false; carregar().catch(erro); } }
      });
    }
    m.classList.remove('oculto');
    const html = emailHtml(ps); const texto = emailTexto(ps); const ass = assunto(ps);
    $('antEmailCard').innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center;"><h3 style="margin:0;">✉ E-mail para o financeiro</h3><span style="cursor:pointer; font-size:18px;" data-ant-fechar>✕</span></div>
      <p class="mxa-dica" style="margin:6px 0 12px;">Clique em <b>Copiar e-mail</b> e cole (Ctrl+V) no corpo do e-mail: vai com a tabela e as cores. Ou use <b>Abrir no e-mail</b>: abre o programa de e-mail com o destinatário e o assunto e o corpo já fica copiado, é só colar.</p>
      <div class="ant-email-campos">
        <label>Para <input id="antPara" class="cte-entrada" placeholder="e-mail do financeiro (fica guardado)" value="${esc(ls('para') || '')}"></label>
        <label>Assunto <span style="display:flex; gap:6px;"><input id="antAssunto" class="cte-entrada" value="${esc(ass)}"><button class="mxa-btn" id="antCopAssunto">Copiar assunto</button></span></label>
      </div>
      ${ps.length === 1 && podeEditar() ? `<div class="ant-valor"><label>Valor a cobrar antecipado <input id="antValor" class="cte-entrada" inputmode="decimal" placeholder="${esc(ps[0].total_pedido != null ? `o total: ${rs(ps[0].total_pedido)}` : 'valor')}" value="${ps[0].valor_cobrar != null ? esc(Number(ps[0].valor_cobrar).toLocaleString('pt-BR', { minimumFractionDigits: 2 })) : ''}"></label>
        <small>Pedido a prazo com parte da nota cobrada antes (${esc(ps[0].prazo || 'sem prazo na planilha')}): informe só a parte antecipada. Vazio = o total do pedido. Fica guardado no pedido.</small></div>` : ''}
      <div class="ant-email-previa">${html}</div>
      <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:14px; flex-wrap:wrap;">
        <button class="btn btn-secundario" id="antCopTexto" title="Sem formatação (para WhatsApp)">Copiar como texto</button>
        <button class="btn btn-secundario" id="antAbrirEmail">✉ Abrir no e-mail</button>
        <button class="btn btn-primario" id="antCopEmail">📋 Copiar e-mail</button>
      </div>`;
    $('antPara').addEventListener('change', (e) => ls('para', e.target.value.trim()));
    $('antValor')?.addEventListener('change', async (e) => {
      const p = ps[0]; const v = numBr(e.target.value);
      if (Number.isNaN(v) || (v != null && v <= 0)) { erro(new Error('Valor inválido. Use, por exemplo, 1.500,00.')); return; }
      try { await enviar('PUT', `/${encodeURIComponent(p.pedido)}`, { valor_cobrar: v }); p.valor_cobrar = v; registrados = false; copiar(ps); recarregarAoFechar = true; } catch (err) { erro(err); }
    });
    $('antCopAssunto').addEventListener('click', (e) => copiarSimples($('antAssunto').value).then(() => avisar(e.currentTarget)).catch(erro));
    $('antCopEmail').addEventListener('click', (e) => { const b = e.currentTarget; copiarFormatado(html, texto).then(() => { avisar(b, '✓ E-mail copiado: cole com Ctrl+V'); return registrar(ps); }).catch(erro); });
    $('antCopTexto').addEventListener('click', (e) => { const b = e.currentTarget; copiarSimples(`${$('antAssunto').value}\n\n${texto}`).then(() => { avisar(b); return registrar(ps); }).catch(erro); });
    $('antAbrirEmail').addEventListener('click', async (e) => {
      const b = e.currentTarget;
      try {
        await copiarFormatado(html, texto);
        const para = $('antPara').value.trim(); ls('para', para);
        window.location.href = `mailto:${encodeURIComponent(para).replace(/%40/g, '@').replace(/%2C/gi, ',')}?subject=${encodeURIComponent($('antAssunto').value)}`;
        avisar(b, '✓ Cole o corpo com Ctrl+V'); await registrar(ps);
      } catch (err) { erro(err); }
    });
  }

  // O que a última planilha do ERP trouxe: avisa quando ela não tem a coluna do prazo (aí nenhum antecipado entra).
  function leituraAviso() {
    const com = dados.leitura?.com; const sem = dados.leitura?.sem;
    const quando = (x) => `${dataBr(x.em.slice(0, 10))} ${new Date(x.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
    if (com) {
      return `<div class="ant-leitura">Última planilha com a coluna do prazo: <b>${esc(com.arquivo)}</b> (${quando(com)}): ${num(com.linhas)} linhas, coluna <b>${esc(com.coluna)}</b>, <b>${num(com.antecipados)}</b> antecipado(s).${com.prazos?.length ? ` Prazos na planilha: ${com.prazos.map(([p, n]) => `${esc(p)} (${num(n)})`).join(' · ')}.` : ''}`
        + `${com.faltam?.length ? `<br><span class="ant-falta">⚠ A planilha não tem: <b>${com.faltam.map(esc).join(', ')}</b>. Esses campos ficam fora do e-mail. Inclua as colunas na consulta do ERP${com.faltam.includes('Total do pedido') ? ' (sem o total, o e-mail usa o valor da Timeline, quando houver)' : ''}.</span>` : ''}`
        + `${com.colunas?.length ? ` <details class="ant-cols"><summary>Ver as ${num(com.colunas.length)} colunas da planilha</summary>${com.colunas.map(esc).join(' · ')}</details>` : ''}`
        + `${sem && sem.em > com.em ? ` <br>A Timeline lida depois (<b>${esc(sem.arquivo)}</b>, ${quando(sem)}) não tem a coluna PRAZO: os pedidos novos dela só entram aqui quando a planilha com o prazo for carregada de novo.` : ''}</div>`;
    }
    const l = sem; if (!l) return '<div class="ant-leitura ruim">Ainda não chegou nenhuma planilha do ERP com a coluna PRAZO (a condição de pagamento). Inclua essa coluna na consulta da Timeline de pedidos no ERP, ou carregue aqui a planilha dos antecipados.</div>';
    return `<div class="ant-leitura ruim">⚠ A última planilha do ERP lida (<b>${esc(l.arquivo)}</b>, ${quando(l)}, ${num(l.linhas)} linhas) <b>não tem a coluna PRAZO</b> (a condição de pagamento), então o sistema não sabe quais pedidos são antecipados. Inclua a coluna PRAZO na consulta da Timeline de pedidos no ERP (a mesma do relatório de antecipados), ou carregue aqui a planilha dos antecipados.</div>`;
  }

  // Procurou um número de pedido que não está na lista: diz por quê.
  function naoAchou() {
    const n = dados.nao_achou; if (!n) return '';
    const com = dados.leitura?.com;
    let msg;
    if (n.na_planilha && n.prazo && !/ANTEC/i.test(n.prazo)) msg = `O pedido <b>${esc(n.pedido)}</b>${n.cliente ? ` (${esc(n.cliente)})` : ''} está na planilha do ERP com o prazo <b>${esc(n.prazo)}</b>: não é antecipado.`;
    else if (n.na_planilha) msg = `O pedido <b>${esc(n.pedido)}</b>${n.cliente ? ` (${esc(n.cliente)})` : ''} está na planilha do ERP <b>sem o PRAZO preenchido</b>; confira a condição de pagamento dele no ERP.`;
    else if (n.no_sistema) msg = `O pedido <b>${esc(n.pedido)}</b>${n.cliente ? ` (${esc(n.cliente)})` : ''} está no sistema${n.nf ? ` (NF ${esc(n.nf)})` : ''}, mas não estava na última planilha com o PRAZO${com ? ` (${esc(com.arquivo)}, ${dataBr(com.em.slice(0, 10))})` : ''}; ele entra aqui quando vier numa planilha com o prazo ANTECIPADO.`;
    else msg = `O pedido <b>${esc(n.pedido)}</b> ainda não chegou ao sistema${com ? ` (última planilha com o PRAZO lida em ${dataBr(com.em.slice(0, 10))} ${new Date(com.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })})` : ''}. Se ele é novo, aparece depois da próxima atualização da Timeline.`;
    return `<tr><td colspan="10" class="mx-vazio" style="text-align:left;">🔎 ${msg}</td></tr>`;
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
        <td><button class="mxa-btn ant-copiar" data-ant-copiar="${esc(p.pedido)}" title="Monta o e-mail de cobrança para o financeiro">✉ E-mail</button><div class="ant-obs"><a href="#" data-ant-obs="${esc(p.pedido)}" title="${esc(p.obs || 'Escrever uma observação (vai junto no texto copiado)')}">${p.obs ? `📝 ${esc(p.obs.length > 24 ? `${p.obs.slice(0, 24)}…` : p.obs)}` : '<span style="color:var(--texto-fraco);">📝 obs.</span>'}</a></div></td>
        <td><b>${esc(p.pedido)}</b><br><small>${dataBr(p.data_pedido)}</small></td>
        <td class="ant-cli" title="${esc(p.cliente || '')}">${esc(p.cliente || '—')}${p.nome_curto && !String(p.cliente || '').toUpperCase().includes(String(p.nome_curto).toUpperCase()) ? `<br><small class="mxa-curto">${esc(p.nome_curto)}</small>` : ''}</td>
        <td style="white-space:nowrap;">${cnpjFmt(p.cnpj)}</td><td title="${esc(p.vendedor_codigo ? `Código do vendedor: ${p.vendedor_codigo}` : '')}">${esc(p.vendedor || '—')}</td>
        <td class="n">${rs(p.total_produtos)}</td><td class="n ant-imp" title="${esc(`IPI ${rs(p.vl_ipi || 0)} · ST ${rs(p.vl_st || 0)} · ST interna ${rs(p.vl_st_interna || 0)}`)}">${impostos(p)}</td><td class="n"><b>${rs(p.total_pedido)}</b>${parcial(p) ? `<br><small class="ant-parc" title="Valor a cobrar antecipado (parte da nota)">antecipado ${rs(p.valor_cobrar)}</small>` : ''}${p.prazo && !/ANTEC/i.test(p.prazo) ? `<br><small class="ant-prazo">${esc(p.prazo)}</small>` : ''}</td>
        <td>${cobSel(p)}<br>${situacao(p)}${p.copiado_em ? ` <small class="ant-copiou" title="${esc(`Copiado por ${p.copiado_por || ''} em ${dh(p.copiado_em)}`)}">📋 ${dh(p.copiado_em)}</small>` : ''}</td>
        </tr>`).join('');
    const totSel = d.pedidos.filter((p) => marcados.has(String(p.pedido))).reduce((t, p) => t + (aCobrar(p) || 0), 0);
    // O campo da busca é mantido (o mesmo elemento) ao redesenhar: o que se digita enquanto a lista carrega não se perde e o
    // cursor fica onde estava.
    const buscaViva = $('antBusca'); const comFoco = buscaViva && document.activeElement === buscaViva;
    const selIni = buscaViva?.selectionStart; const selFim = buscaViva?.selectionEnd;
    cont.innerHTML = `
      <div class="mxa-topo ant-topo">
        <input id="antBusca" class="cte-entrada" placeholder="🔎 Pedido, cliente, CNPJ ou vendedor" value="${esc(filtro.busca)}">
        <label class="ant-per">De <input type="date" id="antDe" class="cte-entrada" value="${esc(filtro.de)}"></label>
        <label class="ant-per">até <input type="date" id="antAte" class="cte-entrada" value="${esc(filtro.ate)}"></label>
        <span style="flex:1"></span>
        ${pode ? '<button class="btn btn-secundario" id="antCarregar" title="Planilha do ERP com a coluna PRAZO (a dos antecipados traz todos os pedidos; a Timeline, só os ANTECIPADO)">📥 Carregar planilha</button><input type="file" id="antArq" accept=".xlsx,.xls,.csv" class="oculto">' : ''}
        <button class="btn btn-secundario" id="antExcel">📊 Excel</button>
      </div>
      <div class="mxa-abas ant-chips">${CHIPS.map(([k, n]) => { const x = k === 'cancelados' ? { pedidos: r.cancelados } : k ? r[k] : { pedidos: r.todos ?? d.pedidos.length };
        return `<button class="mxa-aba ${filtro.cobranca === k ? 'ativa' : ''}" data-ant-chip="${k}"><span>${n}</span><b>${num(x?.pedidos)}</b><small>${x?.total != null ? rs(x.total) : '&nbsp;'}</small></button>`; }).join('')}</div>
      <div class="painel mxa-lista">
        <div class="mxa-dica">Pedidos da planilha dos antecipados do ERP: os com prazo ANTECIPADO ficam em "A cobrar" e os de outros prazos em "A prazo" (para os que têm parte da nota cobrada antes: no "✉ E-mail", informe o valor antecipado). "✉ E-mail" monta o e-mail de cobrança para o financeiro e passa o pedido para "Enviado ao financeiro"; quando o cliente pagar, marque "Pago".</div>
        ${leituraAviso()}
        <div class="mxa-acoes"><button class="mxa-btn" id="antTodos">Marcar todos</button><button class="mxa-btn" id="antLimpar">Desmarcar</button>
          <button class="btn btn-primario mx-btn" id="antCopiarSel" ${marcados.size ? '' : 'disabled'}>✉ E-mail dos selecionados (${marcados.size}${marcados.size ? ` · ${rs(totSel)}` : ''})</button>
          ${pode ? `<button class="mxa-btn" id="antPagoSel" ${marcados.size ? '' : 'disabled'}>✓ Marcar selecionados como pagos</button>` : ''}<span id="antMsg" class="mxa-dica" style="margin:0;"></span></div>
        <div class="nf-rolagem" style="max-height:calc(100vh - 330px);"><table class="tabela pd-compacta mxa-tab ant-tab"><thead><tr><th></th><th></th><th>Pedido</th><th>Cliente</th><th>CNPJ</th><th>Vendedor</th>
          <th>Produtos</th><th>IPI / ST</th><th>Total pedido</th><th>Cobrança / situação</th></tr></thead>
          <tbody>${linhas || naoAchou() || `<tr><td colspan="10" class="mx-vazio">Nenhum pedido antecipado ${filtro.cobranca ? `em "${esc(CHIPS.find((c) => c[0] === filtro.cobranca)[1])}"` : ''} no período. Carregue a planilha do ERP com a coluna PRAZO.</td></tr>`}</tbody></table></div>
      </div>`;
    if (buscaViva) {
      $('antBusca').replaceWith(buscaViva);
      if (comFoco) { buscaViva.focus(); try { buscaViva.setSelectionRange(selIni, selFim); } catch (e) { /* tipo sem seleção */ } }
    }
    ligar();
  }

  function ligar() {
    const d = dados; const acha = (n) => d.pedidos.find((p) => String(p.pedido) === String(n));
    const bb = $('antBusca');
    if (!bb.dataset.ligado) {
      bb.dataset.ligado = '1';
      const buscar = () => { clearTimeout(tmBusca); const v = bb.value.trim(); if (v === filtro.busca) return; filtro.busca = v; carregar().catch(erro); };
      bb.addEventListener('input', () => { clearTimeout(tmBusca); tmBusca = setTimeout(buscar, 450); });
      bb.addEventListener('keydown', (e) => { if (e.key === 'Enter') buscar(); if (e.key === 'Escape' && bb.value) { bb.value = ''; buscar(); } });
    }
    $('antDe').addEventListener('change', (e) => { filtro.de = e.target.value; carregar().catch(erro); });
    $('antAte').addEventListener('change', (e) => { filtro.ate = e.target.value; carregar().catch(erro); });
    cont.querySelectorAll('[data-ant-chip]').forEach((b) => b.addEventListener('click', () => { filtro.cobranca = b.dataset.antChip; marcados.clear(); carregar().catch(erro); }));
    cont.querySelectorAll('[data-ant-marca]').forEach((c) => c.addEventListener('change', () => { if (c.checked) marcados.add(c.dataset.antMarca); else marcados.delete(c.dataset.antMarca); desenhar(); }));
    $('antTodos').addEventListener('click', () => { d.pedidos.forEach((p) => marcados.add(String(p.pedido))); desenhar(); });
    $('antLimpar').addEventListener('click', () => { marcados.clear(); desenhar(); });
    cont.querySelectorAll('[data-ant-copiar]').forEach((b) => b.addEventListener('click', () => copiar([acha(b.dataset.antCopiar)])));
    $('antCopiarSel').addEventListener('click', (e) => copiar(d.pedidos.filter((p) => marcados.has(String(p.pedido)))));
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
        $('antMsg').textContent = j.antecipados || j.a_prazo ? `✓ ${num(j.antecipados)} pedido(s) antecipado(s)${j.a_prazo ? ` e ${num(j.a_prazo)} a prazo` : ''} na planilha, ${num(j.novos)} novo(s).` : 'Nenhum pedido com PRAZO antecipado na planilha.';
      } catch (err) { msg.textContent = ''; erro(err); }
    });
    $('antExcel').addEventListener('click', () => {
      if (typeof window.exportarExcel !== 'function') { mostrarAlerta('Exportação indisponível.', { tipo: 'erro' }); return; }
      const colunas = ['Pedido', 'Data', 'Cliente', 'Nome curto', 'CNPJ', 'Vendedor', 'Cód. vendedor', 'Tabela de preço', 'Prazo', 'Total produtos', 'IPI', 'ST', 'ST interna', 'Total pedido', 'Valor a cobrar antecipado', 'Situação', 'Cobrança', 'Obs.'];
      const linhas = d.pedidos.map((p) => [p.pedido, dataBr(p.data_pedido), p.cliente || '', p.nome_curto || '', cnpjFmt(p.cnpj), p.vendedor || '', p.vendedor_codigo || '', p.tabela_preco || '', p.prazo || '',
        p.total_produtos, p.vl_ipi, p.vl_st, p.vl_st_interna, p.total_pedido, aCobrar(p), p.cancelado ? 'Cancelado no ERP' : p.nf ? `NF ${p.nf}` : p.status_wms || '', COBR[p.cobranca] || p.cobranca, p.obs || '']);
      window.exportarExcel(`Antecipados ${filtro.de} a ${filtro.ate}`, [{ nome: 'Antecipados', colunas, linhas }]).catch(erro);
    });
  }
})();
