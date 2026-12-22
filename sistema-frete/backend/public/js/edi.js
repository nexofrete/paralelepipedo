// =====================================================================
// EDI PROCEDA 3.1: NOTFIS, CONEMB, OCOREN e DOCCOB, dos dois lados
// (embarcador e transportadora). Usa do dashboard.js: usuario, apiFetch,
// mostrarAlerta, confirmar, cfAbrir/cfCarregarCtes/cfMarcarColados.
// =====================================================================
(() => {
  const ehAdmin = usuario?.perfil === 'admin';
  const ladoEmbarcador = ehAdmin || !!(usuario?.pode_ver_auditoria || usuario?.pode_editar_registros || usuario?.pode_enviar_xml);
  const ladoTransportadora = ehAdmin || !!usuario?.pode_emitir_cte;
  const podeGravarEntrega = ehAdmin || !!usuario?.pode_editar_registros;
  const podeFinanceiro = ehAdmin || !!usuario?.pode_ver_financeiro;
  const nav = document.getElementById('navEdi');
  if (!nav || (!ladoEmbarcador && !ladoTransportadora)) return;
  nav.classList.remove('oculto');

  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const moeda = (v) => (v == null || v === '' ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
  const dataBr = (v) => (v ? new Date(`${String(v).slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR') : '—');
  const hojeIso = (dias = 0) => { const d = new Date(); d.setDate(d.getDate() + dias); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const api = async (caminho, opcoes = {}) => {
    const r = await apiFetch(`/api/edi${caminho}`, { ...opcoes, headers: { 'Content-Type': 'application/json', ...(opcoes.headers || {}) } });
    const corpo = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(corpo.erro || 'Erro ao falar com o servidor.');
    return corpo;
  };
  const baixar = (nome, texto) => {
    const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=us-ascii' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: nome });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const lerArquivo = (input) => new Promise((resolve, reject) => {
    if (input._virtual) { const v = input._virtual; input._virtual = null; resolve(v); return; }
    const f = input.files[0];
    if (!f) { reject(new Error('Escolha o arquivo.')); return; }
    const leitor = new FileReader();
    leitor.onload = () => resolve({ nome: f.name, texto: leitor.result });
    leitor.onerror = () => reject(new Error('Não consegui ler o arquivo.'));
    leitor.readAsText(f, 'ISO-8859-1');   // os arquivos PROCEDA costumam vir em ANSI
  });
  const comBotao = async (botao, fn) => {
    const texto = botao.textContent; botao.disabled = true; botao.textContent = 'Aguarde...';
    try { await fn(); } catch (err) { mostrarAlerta(err.message, { tipo: 'erro' }); } finally { botao.disabled = false; botao.textContent = texto; }
  };

  // ---------------- Abas ----------------
  if (!ladoEmbarcador) $('ediAbaEmbarcador').classList.add('oculto');
  if (!ladoTransportadora) { $('ediAbaTransportadora').classList.add('oculto'); $('ediAbaParceiro').classList.add('oculto'); }
  const abrirAba = (lado) => {
    document.querySelectorAll('[data-edi-aba]').forEach((a) => a.classList.toggle('ativo', a.dataset.ediAba === lado));
    $('edi-aba-embarcador').classList.toggle('oculto', lado !== 'embarcador');
    $('edi-aba-transportadora').classList.toggle('oculto', lado !== 'transportadora');
    $('edi-aba-parceiro').classList.toggle('oculto', lado !== 'parceiro');
    $('edi-aba-recebidos').classList.toggle('oculto', lado !== 'recebidos');
    if (lado === 'embarcador') carregarTransportadoras(); else if (lado === 'transportadora') carregarClientes(); else if (lado === 'recebidos') carregarRecebidos().catch((e) => mostrarAlerta(e.message, { tipo: 'erro' }));
  };
  document.querySelectorAll('[data-edi-aba]').forEach((a) => a.addEventListener('click', () => abrirAba(a.dataset.ediAba)));
  let iniciado = false;
  nav.addEventListener('click', () => {
    if (iniciado) return;
    iniciado = true;
    $('ediNfDe').value = hojeIso(-7); $('ediNfAte').value = hojeIso();
    $('ediCtDe').value = hojeIso(-30); $('ediCtAte').value = hojeIso();
    abrirAba(ladoEmbarcador ? 'embarcador' : 'transportadora');
    contarRecebidos();
  });

  // =================================================================
  // Recebidos automaticamente (e-mail, SFTP/FTP)
  // =================================================================
  const ST_REC = { aplicado: ['entregue', 'Aplicado'], aguardando: ['agendada', 'Aguardando conferência'], conferido: ['entregue', 'Conferido'], erro: ['ocorrencia', 'Erro'], ignorado: ['em_transito', 'Ignorado'] };
  const LADO_REC = { parceiro: ['parceiro', 'Dos parceiros', 'ediArquivoParceiro'], embarcador: ['embarcador', 'Com a transportadora', 'ediArquivoEmb'], cliente: ['transportadora', 'Do cliente (NOTFIS)', 'ediArquivoNotfis'] };
  const podeLado = (lado) => { const aba = $(({ parceiro: 'ediAbaParceiro', embarcador: 'ediAbaEmbarcador', cliente: 'ediAbaTransportadora' })[lado]); return aba && !aba.classList.contains('oculto'); };
  async function contarRecebidos() {
    try {
      const r = await api('/recebidos?status=aguardando');
      const n = r.contagem.aguardando + r.contagem.erros;
      $('ediBadgeRecebidos').textContent = n; $('ediBadgeRecebidos').classList.toggle('oculto', !n);
    } catch { /* sem permissão */ }
  }
  async function carregarRecebidos() {
    const q = new URLSearchParams({ status: $('ediRecFiltro').value, busca: $('ediRecBusca').value.trim() });
    const r = await api(`/recebidos?${q}`);
    $('ediBadgeRecebidos').textContent = r.contagem.aguardando + r.contagem.erros;
    $('ediBadgeRecebidos').classList.toggle('oculto', !(r.contagem.aguardando + r.contagem.erros));
    const quando = (v) => (v ? new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
    $('ediRecLista').innerHTML = r.arquivos.length ? `<div class="painel edi-painel"><div class="edi-rolagem"><table class="edi-tabela"><thead><tr><th>Recebido</th><th>Arquivo</th><th>De quem</th><th>Situação</th><th></th></tr></thead><tbody>
      ${r.arquivos.map((a) => `<tr><td>${quando(a.criado_em)}<br><small style="color:var(--texto-fraco);">${esc(a.origem === 'email' ? '✉️ e-mail' : a.origem.toUpperCase())}${a.de ? ` · ${esc(a.de)}` : ''}</small></td>
        <td><b>${esc(a.tipo)}</b> · ${esc(LADO_REC[a.lado]?.[1] || a.lado)}<br><small style="color:var(--texto-fraco);">${esc(a.nome_arquivo || '')}${a.documento ? ` · ${esc(a.documento)}` : ''}</small></td>
        <td>${esc(a.parceiro_nome || a.nome_emissor || '—')}${a.cnpj_emissor ? `<br><small style="color:var(--texto-fraco);">${esc(Doc.formatar(a.cnpj_emissor))}</small>` : ''}</td>
        <td><span class="oc-sit ${(ST_REC[a.status] || ST_REC.erro)[0]}">${(ST_REC[a.status] || [0, a.status])[1]}</span><br><small style="color:var(--texto-fraco); white-space:normal;">${esc(a.mensagem || '')}</small>
          ${a.tratado_por && a.status !== 'aguardando' ? `<br><small style="color:var(--texto-fraco);">${esc(a.tratado_por)} · ${quando(a.tratado_em)}</small>` : ''}</td>
        <td style="min-width:150px;"><div style="display:flex; flex-wrap:wrap; gap:4px; justify-content:flex-end;">
          ${a.tipo !== 'OCOREN' && podeLado(a.lado) ? `<button class="btn btn-primario" data-rec-conferir="${a.id}" style="width:auto; padding:4px 10px;">Conferir</button>` : ''}
          ${a.status === 'aguardando' ? `<button class="btn btn-secundario" data-rec-marcar="${a.id}" data-st="conferido" style="width:auto; padding:4px 10px;">✓ Conferido</button>
            <button class="btn btn-secundario" data-rec-marcar="${a.id}" data-st="ignorado" style="width:auto; padding:4px 10px;" title="Não precisa conferir">Ignorar</button>` : ''}
          ${a.tipo === 'OCOREN' && a.status === 'erro' ? `<button class="btn btn-secundario" data-rec-reprocessar="${a.id}" style="width:auto; padding:4px 10px;">Aplicar de novo</button>` : ''}
          <button class="btn btn-secundario" data-rec-baixar="${a.id}" style="width:auto; padding:4px 10px;" title="Baixar o arquivo">⬇</button></div></td></tr>`).join('')}
      </tbody></table></div></div>` : '<div class="painel edi-painel" style="color:var(--texto-fraco);">Nenhum arquivo aqui.</div>';
    $('ediRecLista').querySelectorAll('[data-rec-conferir]').forEach((b) => b.addEventListener('click', () => comBotao(b, async () => {
      const a = await api(`/recebidos/${b.dataset.recConferir}`);
      const [aba, , input] = LADO_REC[a.lado];
      abrirAba(aba);
      $(input)._virtual = { nome: a.nome_arquivo || `${a.tipo}.txt`, texto: a.texto };
      $(input).dispatchEvent(new Event('change'));
      mostrarAlerta('Arquivo aberto para conferir. Depois de conferir, volte em "Recebidos automaticamente" e marque como conferido.', { tipo: 'aviso' });
    })));
    $('ediRecLista').querySelectorAll('[data-rec-marcar]').forEach((b) => b.addEventListener('click', () => comBotao(b, async () => {
      await api(`/recebidos/${b.dataset.recMarcar}/marcar`, { method: 'POST', body: JSON.stringify({ status: b.dataset.st }) });
      await carregarRecebidos();
    })));
    $('ediRecLista').querySelectorAll('[data-rec-reprocessar]').forEach((b) => b.addEventListener('click', () => comBotao(b, async () => {
      const x = await api(`/recebidos/${b.dataset.recReprocessar}/reprocessar`, { method: 'POST' });
      mostrarAlerta(x.mensagem, { tipo: 'sucesso' }); await carregarRecebidos();
    })));
    $('ediRecLista').querySelectorAll('[data-rec-baixar]').forEach((b) => b.addEventListener('click', () => comBotao(b, async () => {
      const a = await api(`/recebidos/${b.dataset.recBaixar}`);
      baixar(a.nome_arquivo || `${a.tipo}.txt`, a.texto);
    })));
  }
  $('ediRecFiltro').addEventListener('change', () => carregarRecebidos().catch((e) => mostrarAlerta(e.message, { tipo: 'erro' })));
  let tRec = null;
  $('ediRecBusca').addEventListener('input', () => { clearTimeout(tRec); tRec = setTimeout(() => carregarRecebidos().catch(() => {}), 400); });

  // =================================================================
  // Embarcador
  // =================================================================
  async function carregarTransportadoras() {
    try {
      const lista = await api('/embarcador/transportadoras');
      $('ediNfTransp').innerHTML = lista.length
        ? `<option value="">Selecione...</option>${lista.map((t) => `<option value="${esc(t.nome)}">${esc(t.nome)} (${t.notas} nota${t.notas > 1 ? 's' : ''})</option>`).join('')}`
        : '<option value="">Nenhuma nota com XML nos últimos 120 dias</option>';
    } catch (err) { $('ediNfTransp').innerHTML = `<option value="">${esc(err.message)}</option>`; }
  }

  $('ediGerarNotfis').addEventListener('click', (e) => comBotao(e.currentTarget, async () => {
    const r = await api('/embarcador/notfis', { method: 'POST', body: JSON.stringify({
      transportadora: $('ediNfTransp').value, de: $('ediNfDe').value, ate: $('ediNfAte').value, semCte: $('ediNfSemCte').checked }) });
    baixar(r.nome, r.texto);
    $('ediNotfisResultado').innerHTML = `<div class="cte-aviso ok">✓ <b>${esc(r.nome)}</b> — ${r.notas} nota(s). Envie esse arquivo para a transportadora (e-mail, FTP ou portal dela).</div>`
      + (r.avisos.length ? `<div class="cte-aviso">${r.avisos.map(esc).join('<br>')}</div>` : '');
  }));

  let ultimaLeitura = null;
  $('ediArquivoEmb').addEventListener('change', async (e) => {
    const alvo = $('ediResultadoEmb');
    try {
      const { nome, texto } = await lerArquivo(e.target);
      alvo.innerHTML = '<div class="painel edi-painel">Lendo o arquivo...</div>';
      ultimaLeitura = await api('/embarcador/ler', { method: 'POST', body: JSON.stringify({ texto }) });
      ultimaLeitura.arquivo = nome;
      ({ CONEMB: mostrarConemb, OCOREN: mostrarOcoren, DOCCOB: mostrarDoccob })[ultimaLeitura.tipo](ultimaLeitura);
    } catch (err) {
      alvo.innerHTML = `<div class="cte-aviso erro">${esc(err.message)}</div>`;
    } finally { e.target.value = ''; }
  });

  const cabecalhoLeitura = (r, titulo) => `<h3 style="margin:0 0 4px;">${titulo}</h3>
    <p class="edi-dica">${esc(r.arquivo)} · ${esc(r.transportadora?.razao || r.transportadora?.nomeCadastro || '')} ${r.transportadora?.cnpj ? `(${esc(Doc.formatar(r.transportadora.cnpj))})` : ''} · gerado em ${dataBr(r.cabecalho?.data)}</p>
    ${r.avisos?.length ? `<div class="cte-aviso">${r.avisos.slice(0, 5).map(esc).join('<br>')}${r.avisos.length > 5 ? `<br>… e mais ${r.avisos.length - 5}` : ''}</div>` : ''}`;

  const SITUACAO_CONEMB = {
    cte_ja_recebido: ['✓ CT-e (XML) já no sistema', 'var(--verde)'],
    aguardando_xml_cte: ['Aguardando o XML do CT-e', 'var(--amarelo)'],
    nota_nao_encontrada: ['NF não encontrada', 'var(--vermelho)'],
  };
  function mostrarConemb(r) {
    const comTabela = r.linhas.filter((l) => l.diferenca != null);
    const aMais = comTabela.filter((l) => l.diferenca > 0.009);
    const total = r.linhas.reduce((s, l) => s + (l.valorFrete || 0), 0);
    $('ediResultadoEmb').innerHTML = `<div class="painel edi-painel">${cabecalhoLeitura(r, '📄 CONEMB — conhecimentos da transportadora')}
      <div class="edi-resumo">
        <div><b>${r.linhas.length}</b>CT-e no arquivo</div><div><b>${moeda(total)}</b>valor total</div>
        <div><b>${r.linhas.filter((l) => l.situacao === 'aguardando_xml_cte').length}</b>sem o XML do CT-e ainda</div>
        <div><b style="color:${aMais.length ? 'var(--vermelho)' : 'inherit'};">${aMais.length}</b>acima da tabela (${moeda(aMais.reduce((s, l) => s + l.diferenca, 0))})</div>
        <div><b>${r.linhas.filter((l) => !l.frete).length}</b>NF não encontrada</div>
      </div>
      <div class="edi-rolagem"><table class="edi-tabela"><thead><tr><th>CT-e</th><th>Emissão</th><th>NF</th><th>Cliente</th><th class="n">Valor CONEMB</th><th class="n">Tabela</th><th class="n">Diferença</th><th>Situação</th></tr></thead><tbody>
      ${r.linhas.map((l) => {
    const [txt, cor] = SITUACAO_CONEMB[l.situacao];
    return `<tr><td><b>${esc(l.numero)}</b>${l.serie ? `<small style="color:var(--texto-fraco);"> /${esc(l.serie)}</small>` : ''}${l.tipo && l.tipo !== 'Normal' ? `<br><small>${esc(l.tipo)}</small>` : ''}</td>
          <td>${dataBr(l.emissao)}</td><td>${esc(l.notas.slice(0, 3).join(', '))}${l.notas.length > 3 ? ` +${l.notas.length - 3}` : ''}</td>
          <td>${l.frete ? `${esc(l.frete.cliente || '—')}<br><small style="color:var(--texto-fraco);">${esc(l.frete.cidade || '')}${l.frete.uf ? `/${esc(l.frete.uf)}` : ''}</small>` : '—'}</td>
          <td class="n">${moeda(l.valorFrete)}</td><td class="n">${moeda(l.valorTabela)}</td>
          <td class="n" style="color:${l.diferenca > 0.009 ? 'var(--vermelho)' : l.diferenca < -0.009 ? 'var(--verde)' : 'inherit'};">${l.diferenca == null ? '—' : `${l.diferenca > 0 ? '+' : ''}${moeda(l.diferenca)}`}</td>
          <td style="color:${cor};">${txt}</td></tr>`;
  }).join('')}</tbody></table></div>
      <p class="edi-dica" style="margin-top:10px;">O CONEMB só confere: o frete entra na Auditoria quando chega o XML do CT-e (Enviar XML ou caixa de e-mail).</p></div>`;
  }

  function mostrarOcoren(r) {
    const gravar = r.linhas.filter((l) => l.acao === 'gravar_entrega');
    $('ediResultadoEmb').innerHTML = `<div class="painel edi-painel">${cabecalhoLeitura(r, '🚚 OCOREN — ocorrências na entrega')}
      <div class="edi-resumo">
        <div><b>${r.linhas.length}</b>ocorrências</div><div><b>${r.linhas.filter((l) => l.entregue).length}</b>entregas</div>
        <div><b>${gravar.length}</b>entregas novas para gravar</div><div><b>${r.linhas.filter((l) => !l.frete).length}</b>NF não encontrada</div>
      </div>
      <div class="edi-rolagem"><table class="edi-tabela"><thead><tr><th>NF</th><th>Cliente</th><th>Ocorrência</th><th>Quando</th><th>Entrega no Nexofrete</th></tr></thead><tbody>
      ${r.linhas.map((l) => `<tr>
        <td><b>${esc(l.numero)}</b></td>
        <td>${l.frete ? `${esc(l.frete.cliente || '—')}<br><small style="color:var(--texto-fraco);">${esc(l.frete.cidade || '')}${l.frete.uf ? `/${esc(l.frete.uf)}` : ''}</small>` : '<span style="color:var(--vermelho);">NF não encontrada</span>'}</td>
        <td><span style="color:${l.entregue ? 'var(--verde)' : 'inherit'};">${String(l.codigo).padStart(2, '0')} — ${esc(l.descricao)}</span>${l.observacao ? `<br><small>${esc(l.observacao)}</small>` : ''}${l.texto && l.texto.toUpperCase() !== l.descricao.toUpperCase() ? `<br><small style="color:var(--texto-fraco);">${esc(l.texto)}</small>` : ''}</td>
        <td style="white-space:nowrap;">${dataBr(l.data)}${l.hora && l.hora !== '00:00' ? ` ${esc(l.hora)}` : ''}</td>
        <td>${l.frete?.data_entrega ? `${dataBr(l.frete.data_entrega)}` : l.acao === 'gravar_entrega' ? '<span style="color:var(--azul-texto);">vai gravar</span>' : '—'}</td></tr>`).join('')}
      </tbody></table></div>
      ${gravar.length ? (podeGravarEntrega
    ? `<div class="edi-acoes"><button class="btn btn-primario" id="ediGravarEntregas" style="width:auto;">✓ Gravar ${gravar.length} data(s) de entrega</button>
         <span class="edi-dica" style="margin:0;">Só nas notas que ainda não têm data. A origem fica registrada como "EDI".</span></div>`
    : '<p class="edi-dica" style="margin-top:10px;">Para gravar as entregas é preciso a permissão de editar registros.</p>') : ''}</div>`;
    $('ediGravarEntregas')?.addEventListener('click', (e) => comBotao(e.currentTarget, async () => {
      const x = await api('/embarcador/ocoren/aplicar', { method: 'POST', body: JSON.stringify({ itens: gravar.map((l) => ({ id: l.frete.id, data: l.data })) }) });
      mostrarAlerta(`${x.gravadas} data(s) de entrega gravada(s).`, { tipo: 'sucesso' });
      gravar.forEach((l) => { l.frete.data_entrega = l.data; l.acao = null; });
      mostrarOcoren(r);
    }));
  }

  function mostrarDoccob(r) {
    $('ediResultadoEmb').innerHTML = `<div class="painel edi-painel">${cabecalhoLeitura(r, '💰 DOCCOB — fatura da transportadora')}
      ${r.faturas.map((f, i) => {
    const fora = f.ctes.filter((c) => !c.noSistema); const faturados = f.ctes.filter((c) => c.jaFaturado);
    const somaSistema = f.ctes.reduce((s, c) => s + (Number(c.valorSistema) || 0), 0);
    return `<div class="edi-resumo" style="margin-top:10px;">
          <div><b>${esc(f.numero)}</b>fatura${f.serie ? ` série ${esc(f.serie)}` : ''}</div><div><b>${dataBr(f.vencimento)}</b>vencimento</div>
          <div><b>${moeda(f.valor)}</b>valor da fatura</div><div><b>${f.ctes.length}</b>CT-e</div>
          <div><b style="color:${fora.length ? 'var(--vermelho)' : 'inherit'};">${fora.length}</b>CT-e que não estão no Nexofrete</div>
          <div><b style="color:${faturados.length ? 'var(--vermelho)' : 'inherit'};">${faturados.length}</b>já em outra fatura</div>
          <div><b>${moeda(somaSistema)}</b>soma dos CT-e no sistema</div>
        </div>
        ${f.banco ? `<p class="edi-dica">Pagamento: ${esc(f.banco)}</p>` : ''}
        ${fora.length ? `<div class="cte-aviso">CT-e fora do Nexofrete (falta o XML): ${fora.slice(0, 30).map((c) => esc(c.numero)).join(', ')}${fora.length > 30 ? '…' : ''}</div>` : ''}
        <div class="edi-acoes"><button class="btn btn-primario" data-edi-conferir="${i}" style="width:auto;">🧾 Conferir esta fatura</button></div>`;
  }).join('<hr style="border:none; border-top:1px solid var(--borda); margin:16px 0;">')}</div>`;
    document.querySelectorAll('[data-edi-conferir]').forEach((b) => b.addEventListener('click', () => conferirFatura(r, r.faturas[Number(b.dataset.ediConferir)])));
  }

  // Abre a Conferência de Fatura já com número, vencimento, valor, transportadora e os CT-e.
  async function conferirFatura(r, f) {
    if (typeof cfAbrir !== 'function') { mostrarAlerta('A conferência de fatura não está disponível para o seu usuário.', { tipo: 'erro' }); return; }
    await cfAbrir();
    const sel = $('cfTransportadora');
    const alvo = String(r.transportadora.nomeCadastro || r.transportadora.razao || '').toUpperCase();
    const opcao = [...sel.options].find((o) => o.value && (o.value.toUpperCase() === alvo || alvo.startsWith(o.value.toUpperCase()) || o.value.toUpperCase().startsWith(alvo.slice(0, 12))));
    if (opcao) { sel.value = opcao.value; await cfCarregarCtes(); }
    $('cfNumero').value = f.numero;
    if ($('cfEmissao')) $('cfEmissao').value = f.emissao || '';
    $('cfVencimento').value = f.vencimento || '';
    $('cfValor').value = Number(f.valor || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
    $('cfColarCtes').value = f.ctes.map((c) => c.numero).join('\n');
    if (typeof cfMarcarColados === 'function') cfMarcarColados();
    if (typeof cfAtualizarResumo === 'function') cfAtualizarResumo();
    if (!opcao) mostrarAlerta(`Escolha a transportadora "${r.transportadora.razao || Doc.formatar(r.transportadora.cnpj)}" na conferência — não achei pelo nome.`, { tipo: 'aviso' });
  }

  // =================================================================
  // Transportadora
  // =================================================================
  async function carregarClientes() {
    if (!ladoTransportadora) return;
    try {
      const lista = await api('/transportadora/tomadores');
      $('ediCliente').innerHTML = lista.length
        ? `<option value="">Selecione...</option>${lista.map((t) => `<option value="${esc(t.cnpj)}" data-nome="${esc(t.nome)}">${esc(t.nome)} — ${esc(Doc.formatar(t.cnpj))} (${t.ctes} CT-e)</option>`).join('')}`
        : '<option value="">Nenhum CT-e autorizado nos últimos 180 dias</option>';
    } catch (err) { $('ediCliente').innerHTML = `<option value="">${esc(err.message)}</option>`; }
  }

  let notfisLido = null;
  $('ediArquivoNotfis').addEventListener('change', async (e) => {
    const alvo = $('ediResultadoTransp');
    try {
      const { nome, texto } = await lerArquivo(e.target);
      notfisLido = await api('/transportadora/notfis/ler', { method: 'POST', body: JSON.stringify({ texto }) });
      const dests = notfisLido.embarcadores.flatMap((em) => em.destinatarios.map((d) => ({ ...d, embarcador: em.razao || em.cnpj })));
      const notas = dests.flatMap((d) => d.notas);
      const semChave = notas.filter((n) => !n.chave).length;
      alvo.innerHTML = `<div class="painel edi-painel"><h3 style="margin:0 0 4px;">📄 NOTFIS — ${esc(nome)}</h3>
        <p class="edi-dica">${esc(notfisLido.remetente)} · ${dataBr(notfisLido.data)} · ${esc(notfisLido.documento)}</p>
        <div class="edi-resumo"><div><b>${dests.length}</b>destinatários (= CT-e)</div><div><b>${notas.length}</b>notas</div>
          <div><b>${moeda(notas.reduce((s, n) => s + (n.valor || 0), 0))}</b>valor das notas</div>
          <div><b>${notas.reduce((s, n) => s + (n.peso || 0), 0).toLocaleString('pt-BR')} kg</b>peso</div>
          <div><b style="color:${semChave ? 'var(--vermelho)' : 'inherit'};">${semChave}</b>notas sem a chave da NF-e</div></div>
        ${semChave ? '<div class="cte-aviso">O layout 3.1 não traz a chave da NF-e. Sem ela o CT-e não transmite: importe o XML das notas (Enviar XML) antes, ou cole a chave no rascunho.</div>' : ''}
        <div class="edi-rolagem"><table class="edi-tabela"><thead><tr><th>Destinatário</th><th>Cidade</th><th>NF</th><th class="n">Volumes</th><th class="n">Peso (kg)</th><th class="n">Valor</th><th>Frete</th><th>Chave NF-e</th></tr></thead><tbody>
        ${dests.map((d) => d.notas.map((n, k) => `<tr>${k === 0 ? `<td rowspan="${d.notas.length}"><b>${esc(d.razao)}</b><br><small style="color:var(--texto-fraco);">${esc(Doc.formatar(d.cnpj))}</small></td><td rowspan="${d.notas.length}">${esc(d.cidade)}/${esc(d.uf)}</td>` : ''}
          <td>${esc(n.numero)}${n.serie ? `/${esc(n.serie)}` : ''}</td><td class="n">${esc(n.volumes)}</td><td class="n">${Number(n.peso || 0).toLocaleString('pt-BR')}</td><td class="n">${moeda(n.valor)}</td>
          <td>${n.condicaoFrete === 'F' ? 'FOB' : 'CIF'}</td><td>${n.chave ? `<span style="color:var(--verde);" title="${esc(n.chave)}">✓ ${esc(n.chaveOrigem)}</span>` : '<span style="color:var(--vermelho);">falta</span>'}</td></tr>`).join('')).join('')}
        </tbody></table></div>
        <div class="edi-acoes"><button class="btn btn-primario" id="ediCriarRascunhos" style="width:auto;">+ Criar ${dests.length} rascunho(s) de CT-e</button>
          <span class="edi-dica" style="margin:0;">Depois é só abrir em Emissão de CT-e, conferir o valor do frete e transmitir.</span></div></div>`;
      $('ediCriarRascunhos').addEventListener('click', (ev) => { const botao = ev.currentTarget; return comBotao(botao, async () => {
        const r = await api('/transportadora/notfis/rascunhos', { method: 'POST', body: JSON.stringify({ notfis: notfisLido }) });
        const faltando = r.criados.filter((c) => c.semChave.length).length;
        mostrarAlerta(`${r.criados.length} rascunho(s) de CT-e criado(s) em Emissão de CT-e.${faltando ? `\n${faltando} deles ainda precisam da chave da NF-e.` : ''}`, { tipo: 'sucesso' });
        setTimeout(() => { botao.disabled = true; }, 0);   // não deixa criar de novo os mesmos rascunhos
      }); });
    } catch (err) {
      alvo.innerHTML = `<div class="cte-aviso erro">${esc(err.message)}</div>`;
    } finally { e.target.value = ''; }
  });

  const OCORRENCIAS = [[1, 'Entrega realizada normalmente'], [2, 'Entrega fora da data programada'], [91, 'Entrega programada'], [98, 'Chegada na cidade ou filial'],
    [19, 'Reentrega solicitada pelo cliente'], [21, 'Estabelecimento fechado'], [6, 'Endereço não localizado'], [46, 'Responsável pelo recebimento ausente'],
    [25, 'Mercadoria devolvida ao cliente de origem'], [9, 'Mercadoria em desacordo com o pedido'], [14, 'Mercadoria sinistrada'], [79, 'Avaria parcial'],
    [78, 'Avaria total'], [81, 'Extravio parcial'], [27, 'Roubo de carga'], [29, 'Cliente retira na transportadora'], [99, 'Outros tipos de ocorrência']];
  let ctesCliente = [];
  $('ediCarregarCtes').addEventListener('click', (e) => comBotao(e.currentTarget, async () => {
    if (!$('ediCliente').value) throw new Error('Escolha o cliente.');
    ctesCliente = await api(`/transportadora/ctes?tomador=${encodeURIComponent($('ediCliente').value)}&de=${$('ediCtDe').value}&ate=${$('ediCtAte').value}`);
    desenharCtes();
  }));
  const nomeCliente = () => $('ediCliente').selectedOptions[0]?.dataset.nome || '';
  const marcados = () => [...document.querySelectorAll('[data-edi-cte]:checked')].map((c) => Number(c.dataset.ediCte));

  function desenharCtes() {
    const alvo = $('ediResultadoTransp');
    if (!ctesCliente.length) { alvo.innerHTML = '<div class="cte-aviso">Nenhum CT-e autorizado desse cliente no período.</div>'; return; }
    alvo.innerHTML = `<div class="painel edi-painel"><h3 style="margin:0 0 10px;">CT-e de ${esc(nomeCliente())}</h3>
      <div class="edi-rolagem"><table class="edi-tabela"><thead><tr><th><input type="checkbox" id="ediTodos" checked title="Marcar todos" /></th><th>CT-e</th><th>Emissão</th><th>Destinatário</th><th>NF</th><th class="n">Valor</th><th>Ocorrência (para o OCOREN)</th><th>Data</th><th>Hora</th></tr></thead><tbody>
      ${ctesCliente.map((c) => `<tr>
        <td><input type="checkbox" data-edi-cte="${c.id}" checked /></td>
        <td><b>${esc(c.serie)}/${esc(c.numero)}</b>${c.demonstracao ? '<br><small style="color:var(--azul-texto);">demonstração</small>' : ''}</td>
        <td>${dataBr(c.emissao)}</td><td>${esc(c.destinatario)}<br><small style="color:var(--texto-fraco);">${esc(c.cidade)}/${esc(c.uf)}</small></td>
        <td>${c.notas.map((n) => esc(n.numero)).join(', ') || '—'}</td><td class="n">${moeda(c.valor)}</td>
        <td><select data-edi-oco="${c.id}"><option value="">—</option>${OCORRENCIAS.map(([v, t]) => `<option value="${v}">${String(v).padStart(2, '0')} ${esc(t)}</option>`).join('')}</select></td>
        <td><input type="date" data-edi-oco-data="${c.id}" value="${hojeIso()}" /></td><td><input type="time" data-edi-oco-hora="${c.id}" /></td></tr>`).join('')}
      </tbody></table></div>
      <div class="edi-acoes">
        <button class="btn btn-primario" id="ediGerarConemb" style="width:auto;">⬇ CONEMB (CT-e marcados)</button>
        <button class="btn btn-secundario" id="ediGerarOcoren" style="width:auto;">⬇ OCOREN (linhas com ocorrência)</button>
        <button class="btn btn-secundario" id="ediOcorenLancadas" style="width:auto;" title="O que foi lançado em Ocorrências de entrega e ainda não foi enviado">⬇ OCOREN das ocorrências lançadas</button>
      </div>
      <div class="edi-acoes" style="border-top:1px solid var(--borda); padding-top:14px;">
        <div class="campo"><label for="ediFatNumero">Nº da fatura</label><input type="text" id="ediFatNumero" maxlength="10" style="width:120px;" /></div>
        <div class="campo"><label for="ediFatVenc">Vencimento</label><input type="date" id="ediFatVenc" value="${hojeIso(15)}" /></div>
        <div class="campo"><label for="ediFatBanco">Banco</label><input type="text" id="ediFatBanco" maxlength="35" placeholder="Ex: Banco do Brasil" style="width:160px;" /></div>
        <div class="campo"><label for="ediFatAg">Agência</label><input type="text" id="ediFatAg" maxlength="6" style="width:80px;" /></div>
        <div class="campo"><label for="ediFatConta">Conta</label><input type="text" id="ediFatConta" maxlength="13" style="width:120px;" /></div>
        <button class="btn btn-primario" id="ediGerarDoccob" style="width:auto;">⬇ DOCCOB (fatura dos CT-e marcados)</button>
      </div></div>`;
    $('ediTodos').addEventListener('change', (e) => document.querySelectorAll('[data-edi-cte]').forEach((c) => { c.checked = e.target.checked; }));
    const periodo = () => ({ tomador: $('ediCliente').value, nome: nomeCliente(), de: $('ediCtDe').value, ate: $('ediCtAte').value });
    $('ediGerarConemb').addEventListener('click', (e) => comBotao(e.currentTarget, async () => {
      const ids = marcados(); if (!ids.length) throw new Error('Marque pelo menos um CT-e.');
      const r = await api('/transportadora/conemb', { method: 'POST', body: JSON.stringify({ ...periodo(), ids }) });
      baixar(r.nome, r.texto); mostrarAlerta(`CONEMB gerado com ${r.ctes} CT-e: ${r.nome}`, { tipo: 'sucesso' });
    }));
    $('ediGerarDoccob').addEventListener('click', (e) => comBotao(e.currentTarget, async () => {
      const ids = marcados(); if (!ids.length) throw new Error('Marque os CT-e da fatura.');
      const [agencia, agenciaDv] = $('ediFatAg').value.split('-'); const [conta, contaDv] = $('ediFatConta').value.split('-');
      const r = await api('/transportadora/doccob', { method: 'POST', body: JSON.stringify({ ...periodo(), ids,
        fatura: { numero: $('ediFatNumero').value.trim(), vencimento: $('ediFatVenc').value, banco: $('ediFatBanco').value, agencia, agenciaDv, conta, contaDv } }) });
      baixar(r.nome, r.texto); mostrarAlerta(`DOCCOB gerado: ${r.ctes} CT-e, ${moeda(r.valor)}.`, { tipo: 'sucesso' });
    }));
    $('ediOcorenLancadas').addEventListener('click', (e) => comBotao(e.currentTarget, async () => {
      const r = await api('/transportadora/ocoren-lancadas', { method: 'POST', body: JSON.stringify(periodo()) });
      baixar(r.nome, r.texto);
      mostrarAlerta(`OCOREN gerado com ${r.lancadas} ocorrência(s) lançada(s) (${r.ocorrencias} nota(s)). Elas ficam marcadas como enviadas.`, { tipo: 'sucesso' });
    }));
    $('ediGerarOcoren').addEventListener('click', (e) => comBotao(e.currentTarget, async () => {
      const ocorrencias = [];
      ctesCliente.forEach((c) => {
        const codigo = document.querySelector(`[data-edi-oco="${c.id}"]`).value;
        if (!codigo) return;
        const dataOco = document.querySelector(`[data-edi-oco-data="${c.id}"]`).value; const hora = document.querySelector(`[data-edi-oco-hora="${c.id}"]`).value;
        c.notas.forEach((n) => ocorrencias.push({ cnpjEmissorNf: c.cnpjEmissorNf, serie: n.serie, numero: n.numero, codigo, data: dataOco, hora }));
      });
      if (!ocorrencias.length) throw new Error('Escolha a ocorrência em pelo menos uma linha.');
      const r = await api('/transportadora/ocoren', { method: 'POST', body: JSON.stringify({ nome: nomeCliente(), ocorrencias }) });
      baixar(r.nome, r.texto); mostrarAlerta(`OCOREN gerado com ${r.ocorrencias} ocorrência(s).`, { tipo: 'sucesso' });
    }));
  }

  // =================================================================
  // Parceiros (redespacho): OCOREN, CONEMB e DOCCOB que o parceiro manda
  // =================================================================
  let leituraParceiro = null;
  const ACAO_OCO = { lancar: ['Lançar', 'var(--azul)'], ja_feita: ['Já lançada', 'var(--texto-fraco)'], sem_cte: ['Nota não é nossa', 'var(--vermelho)'], sem_data: ['Sem data', 'var(--vermelho)'] };
  const ACAO_CON = { confere: ['✓ Confere', 'var(--verde)'], ajustar: ['Valor diferente', 'var(--amarelo)'], sem_custo: ['Sem custo de redespacho', 'var(--amarelo)'], acertado: ['Já acertado', 'var(--texto-fraco)'], sem_cte: ['Nota não é nossa', 'var(--vermelho)'] };
  const cteTxt = (c) => (c ? `<b>${esc(c.serie)}/${esc(c.numero)}</b><br><small style="color:var(--texto-fraco);">${esc(c.destinatario || '')} · ${esc(c.destino)}${c.repassado ? '' : ' · não repassado'}</small>` : '—');
  const parceiroTxt = (r) => (r.parceiro ? `<b>${esc(r.parceiro.fantasia || r.parceiro.nome)}</b>` : `<span style="color:var(--vermelho);">${esc(r.transportadora?.razao || '')} não está em Parceiros e redespacho</span>`);
  $('ediArquivoParceiro').addEventListener('change', async (e) => {
    const alvo = $('ediResultadoParceiro');
    try {
      const { nome, texto } = await lerArquivo(e.target);
      alvo.innerHTML = '<div class="painel edi-painel">Lendo o arquivo...</div>';
      leituraParceiro = await api('/transportadora/parceiro/ler', { method: 'POST', body: JSON.stringify({ texto }) });
      leituraParceiro.arquivo = nome;
      ({ OCOREN: mostrarOcorenParceiro, CONEMB: mostrarConembParceiro, DOCCOB: mostrarDoccobParceiro })[leituraParceiro.tipo](leituraParceiro);
    } catch (err) { alvo.innerHTML = `<div class="cte-aviso erro">${esc(err.message)}</div>`; } finally { e.target.value = ''; }
  });
  const cabParceiro = (r, titulo) => `${cabecalhoLeitura(r, titulo)}<p style="margin:0 0 10px;">Parceiro: ${parceiroTxt(r)}</p>`;

  function mostrarOcorenParceiro(r) {
    const n = r.linhas.filter((l) => l.acao === 'lancar').length;
    $('ediResultadoParceiro').innerHTML = `<div class="painel edi-painel">${cabParceiro(r, '📍 OCOREN — ocorrências do parceiro')}
      <div class="edi-rolagem"><table class="edi-tabela"><thead><tr><th><input type="checkbox" id="epTodos" checked /></th><th>NF</th><th>Ocorrência do parceiro</th><th>Quando</th><th>Nosso CT-e</th><th>Vira</th><th>Situação</th></tr></thead><tbody>
      ${r.linhas.map((l, i) => `<tr><td>${l.acao === 'lancar' ? `<input type="checkbox" data-ep-oco="${i}" checked />` : ''}</td><td>${esc(l.nf)}</td>
        <td>${esc(l.codigo)} — ${esc(l.descricao)}${l.texto ? `<br><small style="color:var(--texto-fraco);">${esc(l.texto)}</small>` : ''}</td><td>${l.data_hora ? `${dataBr(l.data_hora)} ${esc(l.data_hora.slice(11, 16))}` : '—'}</td>
        <td>${cteTxt(l.cte)}${l.outros_ctes ? `<br><small style="color:var(--amarelo);">+${l.outros_ctes} CT-e com esta nota</small>` : ''}</td><td>${esc(l.tipo_nome)}</td>
        <td><span style="color:${ACAO_OCO[l.acao][1]}; font-weight:600;">${ACAO_OCO[l.acao][0]}</span>${l.motivo && l.acao !== 'lancar' ? `<br><small>${esc(l.motivo)}</small>` : ''}</td></tr>`).join('')}</tbody></table></div>
      ${n ? `<div style="display:flex; justify-content:flex-end; margin-top:10px;"><button class="btn btn-primario" id="epLancarOco" style="width:auto;">📍 Lançar as ocorrências marcadas</button></div>` : '<p class="edi-dica">Nada novo para lançar.</p>'}</div>`;
    $('epTodos')?.addEventListener('change', (ev) => document.querySelectorAll('[data-ep-oco]').forEach((x) => { x.checked = ev.target.checked; }));
    $('epLancarOco')?.addEventListener('click', (ev) => comBotao(ev.currentTarget, async () => {
      const itens = [...document.querySelectorAll('[data-ep-oco]:checked')].map((x) => r.linhas[Number(x.dataset.epOco)])
        .map((l) => ({ cte_id: l.cte.id, tipo_id: l.tipo_id, data_hora: l.data_hora, texto: l.texto, nf: l.nf }));
      if (!itens.length) throw new Error('Marque as ocorrências.');
      const res = await api('/transportadora/parceiro/ocoren', { method: 'POST', body: JSON.stringify({ parceiro_nome: r.parceiro?.fantasia || r.parceiro?.nome || r.transportadora?.razao || '', itens }) });
      mostrarAlerta(`${res.lancadas} ocorrência(s) lançada(s) nos CT-e${res.puladas ? `; ${res.puladas} já estava(m) lá` : ''}. O cliente é avisado como numa baixa pelo app.`, { tipo: 'sucesso' });
      $('ediResultadoParceiro').innerHTML = '';
    }));
  }

  function mostrarConembParceiro(r) {
    const ajustar = r.linhas.filter((l) => l.acao === 'ajustar');
    $('ediResultadoParceiro').innerHTML = `<div class="painel edi-painel">${cabParceiro(r, '📄 CONEMB — CT-e do parceiro')}
      <div class="edi-rolagem"><table class="edi-tabela"><thead><tr><th>CT-e do parceiro</th><th>Notas</th><th>Nosso CT-e</th><th class="n">Valor do parceiro</th><th class="n">Custo previsto</th><th class="n">Diferença</th><th>Situação</th></tr></thead><tbody>
      ${r.linhas.map((l) => `<tr><td><b>${esc(l.serie)}/${esc(l.numero)}</b><br><small style="color:var(--texto-fraco);">${dataBr(l.emissao)}</small></td><td><small>${esc(l.notas.join(', '))}</small></td><td>${cteTxt(l.cte)}</td>
        <td class="n">${moeda(l.valor)}</td><td class="n">${l.custo ? moeda(l.custo.valor) : '—'}</td><td class="n">${l.diferenca ? `<b style="color:${l.diferenca > 0 ? 'var(--vermelho)' : 'var(--verde)'};">${moeda(l.diferenca)}</b>` : '—'}</td>
        <td><span style="color:${ACAO_CON[l.acao][1]}; font-weight:600;">${ACAO_CON[l.acao][0]}</span></td></tr>`).join('')}</tbody></table></div>
      ${ajustar.length && r.parceiro ? `<div style="display:flex; justify-content:flex-end; align-items:center; gap:10px; margin-top:10px;"><small>${ajustar.length} custo(s) diferente(s) do valor do parceiro</small><button class="btn btn-primario" id="epAjustar" style="width:auto;">Usar o valor do parceiro no custo</button></div>` : ''}</div>`;
    $('epAjustar')?.addEventListener('click', (ev) => comBotao(ev.currentTarget, async () => {
      const res = await api('/transportadora/parceiro/conemb', { method: 'POST', body: JSON.stringify({ parceiro_id: r.parceiro.id,
        itens: ajustar.map((l) => ({ lancamento_id: l.custo.id, valor: l.valor, cte_parceiro: `${l.serie}/${l.numero}` })) }) });
      mostrarAlerta(`${res.ajustados} custo(s) ajustado(s) na conta-corrente do parceiro.`, { tipo: 'sucesso' });
      $('ediResultadoParceiro').innerHTML = '';
    }));
  }

  function mostrarDoccobParceiro(r) {
    $('ediResultadoParceiro').innerHTML = `<div class="painel edi-painel">${cabParceiro(r, '💰 DOCCOB — fatura do parceiro')}
      ${r.faturas.map((f, i) => `<div class="painel" style="padding:12px 14px; margin-bottom:10px;">
        <div style="display:flex; justify-content:space-between; gap:10px; flex-wrap:wrap; align-items:center;"><div><b>Fatura ${esc(f.numero)}</b> · ${moeda(f.valor)} · vence ${dataBr(f.vencimento)}${f.banco ? `<br><small style="color:var(--texto-fraco);">${esc(f.banco)}</small>` : ''}</div>
          <div style="text-align:right;">Previsto na conta-corrente: <b>${moeda(f.previsto)}</b>${f.diferenca ? `<br><small style="color:${f.diferenca > 0 ? 'var(--vermelho)' : 'var(--verde)'}; font-weight:600;">diferença ${moeda(f.diferenca)}</small>` : '<br><small style="color:var(--verde);">✓ confere</small>'}</div></div>
        <table class="edi-tabela" style="margin-top:8px;"><thead><tr><th>CT-e do parceiro</th><th>Notas</th><th>Nosso CT-e</th><th class="n">Cobrado</th><th class="n">Previsto</th></tr></thead><tbody>
        ${f.ctes.map((c) => `<tr><td>${esc(c.serie)}/${esc(c.numero)}</td><td><small>${esc(c.notas.join(', '))}</small></td><td>${cteTxt(c.cte)}</td><td class="n">${moeda(c.valor)}</td>
          <td class="n">${c.custo ? `${moeda(c.custo.valor)}${c.custo.status !== 'aberto' ? '<br><small>já acertado</small>' : ''}` : '<small style="color:var(--amarelo);">sem custo</small>'}</td></tr>`).join('')}</tbody></table>
        <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:8px; align-items:center;">
          ${f.ja_registrada ? '<span style="color:var(--texto-fraco); font-weight:600;">Fatura já registrada</span>'
    : !r.parceiro ? '<small>Cadastre o parceiro para registrar a fatura.</small>'
      : podeFinanceiro ? `<button class="btn btn-primario" data-ep-fatura="${i}" style="width:auto;">💰 Registrar a fatura (acerto + conta a pagar)</button>` : '<small>Registrar a fatura: pede o financeiro.</small>'}</div></div>`).join('')}
      <p class="edi-dica">Registrar: os custos em aberto dos CT-e da fatura fecham num acerto do parceiro; a diferença entre a fatura e o previsto vira um ajuste; a fatura vira conta a pagar (Frete de terceiro) com o banco do arquivo e o PIX do parceiro.</p></div>`;
    document.querySelectorAll('[data-ep-fatura]').forEach((b) => b.addEventListener('click', () => comBotao(b, async () => {
      const f = r.faturas[Number(b.dataset.epFatura)];
      if (f.diferenca && !await confirmar(`A fatura ${f.numero} (${moeda(f.valor)}) difere do previsto (${moeda(f.previsto)}) em ${moeda(f.diferenca)}. Registrar assim mesmo? A diferença vira um ajuste na conta do parceiro.`, { textoOk: 'Registrar' })) return;
      const res = await api('/transportadora/parceiro/doccob', { method: 'POST', body: JSON.stringify({ parceiro_id: r.parceiro.id,
        fatura: { numero: f.numero, emissao: f.emissao, vencimento: f.vencimento, valor: f.valor, banco: f.banco }, lancamento_ids: f.ctes.filter((c) => c.custo?.status === 'aberto').map((c) => c.custo.id) }) });
      mostrarAlerta(`Fatura registrada: ${res.ctes} CT-e no acerto${res.diferenca ? `, ajuste de ${moeda(res.diferenca)}` : ''}; conta a pagar #${res.conta_pagar_id}.`, { tipo: 'sucesso' });
      f.ja_registrada = true; mostrarDoccobParceiro(r);
    })));
  }
})();
