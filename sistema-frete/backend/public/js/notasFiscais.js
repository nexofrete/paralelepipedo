// =====================================================================
// Notas e fretes » 🧾 Notas fiscais: consulta das NF-e com filtros (número,
// chave, emitente, destinatário, série, cidade/UF, período de emissão ou
// saída, situação), os dados completos de cada nota, o XML (um ou .zip),
// o DANFE e o Excel. Usa do dashboard.js: apiFetch, mostrarAlerta, token;
// do indicadores.js: exportarExcel; do linkSeguro.js: LinkSeguro.
// =====================================================================
(() => {
  const nav = document.querySelector('.nav-item[data-pagina="notas-fiscais"]');
  const cont = document.getElementById('nfConteudo');
  if (!nav || !cont) return;
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const moeda = (v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
  const kg = (v) => (v == null ? '—' : `${Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 })} kg`);
  const dia = (v) => (v ? String(v instanceof Date ? v.toISOString() : v).slice(0, 10).split('-').reverse().join('/') : '—');
  const dataHora = (v) => (v ? new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
  const doc = (v) => { const d = String(v || '').replace(/\D/g, ''); return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : d; };
  const SIT = { autorizada: ['entregue', 'Autorizada'], cancelada: ['devolvido', 'Cancelada'], denegada: ['ocorrencia', 'Denegada'] };
  // De onde veio o endereço de entrega (src/enderecoEntrega.js).
  const ORIGEM = { redespacho: 'Redespacho', xml_entrega: 'Local de entrega (XML)', dados_adicionais: 'Dados adicionais', destinatario: 'Destinatário', manual: 'Corrigido à mão' };
  const json = (v) => { if (typeof v !== 'string') return v || null; try { return JSON.parse(v); } catch { return null; } };
  const endTexto = (e) => (e ? [[e.logradouro, e.numero, e.complemento].filter(Boolean).join(', '), e.bairro, e.cidade || e.uf ? `${e.cidade || ''}/${e.uf || ''}` : '',
    e.cep ? `CEP ${String(e.cep).replace(/^(\d{5})(\d{3})$/, '$1-$2')}` : ''].filter(Boolean).join(' — ') : '');
  const podeEnviarXml = () => usuario?.perfil === 'admin' || !!usuario?.pode_enviar_xml;
  // Enviar o XML da nota que falta direto da linha "Falta a nota" (o mesmo do Enviar XML: /api/upload/nfe ou /zip).
  async function enviarXmls(arquivos) {
    // Mostra a resposta do sistema para cada arquivo (importada, já estava no sistema e o que foi completado, erro).
    const linhas = []; let novas = 0; let jaTinha = 0; let erros = 0;
    let fora = 0;
    const anotar = (nome, texto, tipo) => { linhas.push(`${nome}: ${texto}`); if (tipo === 'ok') novas++; else if (tipo === 'ja') jaTinha++; else if (tipo === 'fora') fora++; else erros++; };
    const tipoDe = (status, ok, texto, pulado) => (status === 409 || /já (estava|está) no sistema|já foi importad/i.test(texto || '') ? 'ja'
      : pulado || /não foi importada|não importada|não gera frete|nada a importar/i.test(texto || '') ? 'fora' : ok ? 'ok' : 'erro');
    for (const arq of arquivos) {
      const fd = new FormData(); fd.append('arquivo', arq, arq.name);
      const zip = /\.zip$/i.test(arq.name);
      try {
        const r = await apiFetch(`/api/upload/${zip ? 'zip' : 'nfe'}`, { method: 'POST', body: fd });
        const j = await r.json().catch(() => ({}));
        if (zip && r.ok) { (j.resultados || []).forEach((x) => anotar(x.nome, x.mensagem || '', tipoDe(null, x.ok, x.mensagem))); continue; }
        const texto = j.mensagem || j.erro || (r.ok ? 'importada' : 'erro ao importar');
        anotar(arq.name, texto, tipoDe(r.status, r.ok, texto, j.pulado));
      } catch { anotar(arq.name, 'falha de conexão', 'erro'); }
    }
    const titulo = [novas ? `${novas} importada(s)` : '', fora ? `${fora} sem frete (não importada${fora > 1 ? 's' : ''})` : '', jaTinha ? `${jaTinha} já estava(m) no sistema` : '', erros ? `${erros} com erro` : ''].filter(Boolean).join(' · ');
    mostrarAlerta(linhas.join('\n\n'), { tipo: erros ? 'erro' : novas ? 'sucesso' : 'aviso', titulo });
    avisoSubstituidas(true).catch(() => {});
    window.dispatchEvent(new Event('nexofrete:notas-alteradas'));
    carregar(paginaAtual).catch(() => {});
  }
  const podeCorrigir = () => usuario?.perfil === 'admin' || !!usuario?.pode_editar_registros;
  let dados = null; let montado = false;
  const marcadas = new Set();   // notas marcadas para imprimir o DANFE em lote
  const link = (caminho) => `${caminho}${caminho.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;

  function montar() {
    montado = true;
    // Botões que vieram da antiga "Todos os registros", conforme a permissão.
    const adm = usuario?.perfil === 'admin';
    document.getElementById('nfNovoRegistro')?.classList.toggle('oculto', !(adm || usuario?.pode_editar_registros));
    document.getElementById('nfExcluir')?.classList.toggle('oculto', !(adm || usuario?.pode_excluir_registros));
    const sel = (id, opcoes) => `<select id="${id}" class="cte-entrada">${opcoes}</select>`;
    cont.innerHTML = `<div class="painel nf-filtros">
        <div class="nf-linha-filtros">
          <label class="nf-f nf-f-busca"><span>Buscar</span><input id="nfBusca" class="cte-entrada" placeholder="NF, chave, CT-e, pedido, cliente ou transportadora" /></label>
          <label class="nf-f"><span>Transportadora</span><input id="nfTransp" class="cte-entrada" placeholder="Todas" /></label>
          <label class="nf-f"><span>Entrega</span>${sel('nfEntrega', '<option value="">Todas</option><option value="entregue">✓ Entregues</option><option value="pendente">Não entregues</option><option value="atrasada">⚠ Atrasadas</option>')}</label>
          <label class="nf-f"><span>Situação da NF-e</span>${sel('nfSit', '<option value="">Todas</option><option value="autorizada">Autorizada</option><option value="cancelada">Cancelada</option><option value="denegada">Denegada</option><option value="sem_cte">Sem CT-e</option>')}</label>
        </div>
        <div class="nf-linha-filtros">
          <div class="nf-f nf-f-periodo"><span>Período</span>${Periodo.html('nf')}</div>
          <label class="nf-f"><span>Período pela</span>${sel('nfData', '<option value="emissao">Emissão</option><option value="saida">Saída</option>')}</label>
          <label class="nf-f"><span>Ordem</span>${sel('nfOrdem', '<option value="numero">Sequência (número)</option><option value="numero_desc">Sequência, maior primeiro</option><option value="recentes">Mais recentes primeiro</option>')}</label>
        </div>
        <details id="nfMaisFiltros" class="nf-mais"><summary>Mais filtros <small>(emitente, destinatário, série, cidade, UF, operação, endereço de entrega)</small></summary>
          <div class="nf-linha-filtros">
            <label class="nf-f"><span>Emitente (nome ou CNPJ)</span><input id="nfEmit" class="cte-entrada" /></label>
            <label class="nf-f"><span>Destinatário (nome ou CNPJ)</span><input id="nfDest" class="cte-entrada" /></label>
            <label class="nf-f nf-f-curto"><span>Série</span><input id="nfSerie" class="cte-entrada" maxlength="3" /></label>
            <label class="nf-f"><span>Cidade</span><input id="nfCidade" class="cte-entrada" /></label>
            <label class="nf-f nf-f-curto"><span>UF</span><input id="nfUf" class="cte-entrada" maxlength="2" /></label>
            <label class="nf-f"><span>Operação (pelo CFOP)</span>${sel('nfOper', '<option value="">Todas</option><option value="faturamento">Venda e bonificação</option><option value="venda">Só venda</option><option value="bonificacao">Só bonificação</option><option value="outra">Outras (remessa, transferência, devolução...)</option><option value="sem_xml">Sem XML (sem CFOP)</option>')}</label>
            <label class="nf-f"><span>Endereço de entrega</span>${sel('nfEnd', '<option value="">Todos</option><option value="conferir">⚠ A conferir</option><option value="redespacho">Com redespacho</option><option value="local">Local de entrega diferente</option><option value="manual">Corrigidos à mão</option>')}</label>
          </div></details>
      </div>
      <div id="nfSubstituidas" class="nf-substituidas oculto"></div>
      <div id="nfResumo" class="nf-resumo"></div>
      <div id="nfPaginas" class="nf-paginas oculto"></div>
      <div class="painel nf-rolagem-painel"><div id="nfTabela" class="nf-rolagem"></div></div>`;
    let tPer = null;   // a data muda a cada número digitado: espera terminar
    Periodo.ligar({ select: $('nfPer'), de: $('nfDe'), ate: $('nfAte'), chave: 'notas-fiscais', padrao: '30d', opcoes: ['7d', '30d', 'mes', 'mes_passado', '3m', 'ano', '12m', 'tudo', 'custom'], aoMudar: () => { clearTimeout(tPer); tPer = setTimeout(() => carregar(), 600); } });
    let t = null;
    ['nfBusca', 'nfEmit', 'nfDest', 'nfSerie', 'nfCidade', 'nfUf', 'nfTransp'].forEach((id) => $(id).addEventListener('input', () => { clearTimeout(t); t = setTimeout(carregar, 400); }));
    try { const o = localStorage.getItem('notas.ordem'); if (o && [...$('nfOrdem').options].some((x) => x.value === o)) $('nfOrdem').value = o; } catch { /* sem armazenamento */ }
    $('nfOrdem').addEventListener('change', () => { try { localStorage.setItem('notas.ordem', $('nfOrdem').value); } catch { /* sem armazenamento */ } });
    ['nfData', 'nfSit', 'nfEnd', 'nfOrdem', 'nfEntrega', 'nfOper'].forEach((id) => $(id).addEventListener('change', carregar));
    // Ações que vieram da antiga "Todos os registros".
    $('nfNovoRegistro')?.addEventListener('click', () => document.getElementById('btnNovoRegistro')?.click());
    $('nfExcluir')?.addEventListener('click', excluirMarcadas);
    $('nfTelaCheia')?.addEventListener('click', () => { const ativo = document.querySelector('.app-shell').classList.toggle('tela-cheia'); $('nfTelaCheia').textContent = ativo ? '✕ Sair da tela cheia' : '⛶ Tela cheia'; });
    // Dois cliques na linha: abre o documento.
    $('nfPaginas').addEventListener('click', (e) => {
      const b = e.target.closest('[data-nf-pag]'); if (!b || b.disabled) return;
      carregar(Number(b.dataset.nfPag)).then(() => { const t = $('nfTabela'); if (t) t.scrollTop = 0; }).catch((err) => mostrarAlerta(err.message, { tipo: 'erro' }));
    });
    $('nfTabela').addEventListener('dblclick', (e) => {
      if (e.target.closest('input, button, a')) return;
      const tr = e.target.closest('tr[data-nf-id]'); if (tr) detalhe(Number(tr.dataset.nfId));
    });
    const escolherXmls = () => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = '.xml,.zip'; inp.multiple = true;
      inp.addEventListener('change', () => { if (inp.files?.length) enviarXmls([...inp.files]); });
      inp.click();
    };
    $('nfSubstituidas').addEventListener('click', (e) => { if (e.target.closest('[data-nf-enviar-xml]')) escolherXmls(); });
    $('nfTabela').addEventListener('click', (e) => {
      if (e.target.closest('[data-nf-enviar-xml]')) {
        escolherXmls();
        return;
      }
      const b = e.target.closest('[data-nf-ver]'); if (b) { detalhe(Number(b.dataset.nfVer)); return; }
      const c = e.target.closest('[data-nf-chave]');
      if (c) {
        const v = c.dataset.nfChave; const ok = () => mostrarAlerta('Chave da NF-e copiada.', { tipo: 'sucesso' });
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(v).then(ok).catch(() => mostrarAlerta(v)); else mostrarAlerta(v);
      }
    });
    $('nfTabela').addEventListener('change', (e) => {
      const c = e.target.closest('[data-nf-marca]');
      if (c) { if (c.checked) marcadas.add(Number(c.dataset.nfMarca)); else marcadas.delete(Number(c.dataset.nfMarca)); botaoDanfes(); return; }
      if (e.target.id === 'nfMarcaTodas') {
        dados.notas.forEach((n) => { if (e.target.checked) marcadas.add(n.id); else marcadas.delete(n.id); });
        $('nfTabela').querySelectorAll('[data-nf-marca]').forEach((x) => { x.checked = e.target.checked; });
        botaoDanfes();
      }
    });
  }
  const filtros = () => new URLSearchParams({ busca: $('nfBusca').value.trim(), emitente: $('nfEmit').value.trim(), destinatario: $('nfDest').value.trim(), serie: $('nfSerie').value.trim(),
    cidade: $('nfCidade').value.trim(), uf: $('nfUf').value.trim(), data: $('nfData').value, de: $('nfDe').value, ate: $('nfAte').value, situacao: $('nfSit').value, endereco: $('nfEnd').value, ordem: $('nfOrdem').value, entrega: $('nfEntrega').value, transportadora: $('nfTransp').value.trim(), operacao: $('nfOper').value });
  // Aviso das notas que sumiram por outra nota do mesmo pedido (até a 1.73.0): lista e botão para enviar os XML de novo.
  let substituidasEm = 0;
  async function avisoSubstituidas(forcar) {
    const el = $('nfSubstituidas'); if (!el) return;
    if (!forcar && Date.now() - substituidasEm < 120000) return;
    substituidasEm = Date.now();
    const r = await apiFetch('/api/notas/substituidas').catch(() => null);
    const lista = r && r.ok ? await r.json().catch(() => []) : [];
    if (!lista.length) { el.classList.add('oculto'); el.innerHTML = ''; return; }
    const item = (x) => `<li><b>NF ${esc(x.nf_sumiu)}</b> — no lugar dela ficou a NF ${esc(x.nf_atual || x.nf_no_lugar)}${x.numero_pedido ? ` (pedido ${esc(x.numero_pedido)})` : ''}${x.numero_cte ? `; o CT-e ${esc(x.numero_cte)} ficou nesse registro: confira de qual das duas notas ele é` : ''}.</li>`;
    el.innerHTML = `<div class="nf-substituidas-topo"><div><b>⚠ ${lista.length} nota${lista.length > 1 ? 's sumiram' : ' sumiu'} da lista por um erro já corrigido:</b> quando o mesmo pedido tinha mais de uma nota (refaturamento por troca de tabela de preço, pedido dividido), a nota importada depois era gravada por cima da anterior. Envie de novo o XML ${lista.length > 1 ? 'dessas notas' : 'dessa nota'} (a pasta inteira também serve: as que já estão no sistema são puladas).</div>
      ${podeEnviarXml() ? '<button type="button" class="btn btn-secundario" data-nf-enviar-xml style="width:auto; padding:5px 11px; font-size:12.5px;">⬆ Enviar os XML</button>' : ''}</div>
      <ul>${lista.slice(0, 30).map(item).join('')}</ul>${lista.length > 30 ? `<div>… e mais ${lista.length - 30}: ${lista.slice(30).map((x) => esc(x.nf_sumiu)).join(', ')}.</div>` : ''}`;
    el.classList.remove('oculto');
  }

  // Página da lista (1000 notas por página). Mudou o filtro: volta para a página padrão (na sequência, a última = as
  // mais novas). Só a resposta do pedido mais recente vale (uma resposta antiga não sobrescreve a lista).
  let paginaAtual = null; let pedidoLista = 0;
  async function carregar(pagina) {
    paginaAtual = Number.isInteger(pagina) ? pagina : null;
    avisoSubstituidas().catch(() => {});
    const meu = ++pedidoLista;
    const q = filtros(); if (paginaAtual) q.set('pagina', String(paginaAtual));
    const r = await apiFetch(`/api/notas?${q}`);
    const j = await r.json().catch(() => ({}));
    if (meu !== pedidoLista) return;
    if (!r.ok) { $('nfTabela').innerHTML = `<div style="color:var(--vermelho);">${esc(j.erro || 'Erro.')}</div>`; return; }
    dados = j;
    paginaAtual = j.pagina || null;
    const pg = $('nfPaginas');
    if (pg) {
      pg.classList.toggle('oculto', !(j.paginas > 1));
      if (j.paginas > 1) {
        const de = (j.pagina - 1) * j.por_pagina + 1; const ate = Math.min(j.pagina * j.por_pagina, j.totais.notas);
        const b = (rot, p, tit) => `<button type="button" class="btn btn-secundario" data-nf-pag="${p}" ${p < 1 || p > j.paginas || p === j.pagina ? 'disabled' : ''} title="${tit}">${rot}</button>`;
        pg.innerHTML = `<span>Notas <b>${de.toLocaleString('pt-BR')}</b> a <b>${ate.toLocaleString('pt-BR')}</b> de <b>${j.totais.notas.toLocaleString('pt-BR')}</b>${j.ordem === 'numero' ? ' <small>(na sequência, a lista abre nas mais novas)</small>' : ''}</span>
          <span class="nf-pag-bt">${b('« Primeira', 1, 'Primeira página')}${b('‹ Anterior', j.pagina - 1, 'Página anterior')}<span class="nf-pag-n">Página ${j.pagina} de ${j.paginas}</span>${b('Próxima ›', j.pagina + 1, 'Próxima página')}${b('Última »', j.paginas, 'Última página')}</span>`;
      }
    }
    const t = j.totais;
    $('nfResumo').innerHTML = `<div>Notas<b>${Number(t.notas).toLocaleString('pt-BR')}</b><span>${j.paginas > 1 ? `nesta página: ${((j.pagina - 1) * j.por_pagina + 1).toLocaleString('pt-BR')} a ${Math.min(j.pagina * j.por_pagina, t.notas).toLocaleString('pt-BR')}` : 'no filtro'}</span></div><div>Valor das notas<b>${moeda(t.valor)}</b><span>produtos ${moeda(t.produtos)}</span></div>
      <div>Peso<b>${Number(t.peso || 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kg</b><span>${Number(t.volumes || 0).toLocaleString('pt-BR')} volume(s)</span></div><div>Canceladas<b style="color:${t.canceladas ? 'var(--vermelho)' : 'inherit'};">${t.canceladas}</b><span>denegadas: ${t.denegadas}</span></div>
      <div style="cursor:pointer;" id="nfResumoConferir" title="Mostrar só as notas com endereço a conferir">Endereço a conferir<b style="color:${t.conferir_endereco ? '#d97706' : 'inherit'};">${t.conferir_endereco || 0}</b><span>lido do texto sem certeza</span></div>`;
    $('nfResumo').insertAdjacentHTML('afterbegin', `<div style="cursor:pointer;" data-nf-filtro-entrega="entregue" title="Mostrar só as entregues">Entregues<b style="color:var(--verde);">${t.entregues || 0}</b><span>com data de entrega</span></div>
      <div style="cursor:pointer;" data-nf-filtro-entrega="pendente" title="Mostrar só as não entregues">Não entregues<b>${t.nao_entregues || 0}</b><span>sem data de entrega</span></div>
      <div style="cursor:pointer;" data-nf-filtro-entrega="atrasada" title="Mostrar só as atrasadas">Atrasadas<b style="color:${t.atrasadas ? 'var(--vermelho)' : 'inherit'};">${t.atrasadas || 0}</b><span>passou da previsão</span></div>`);
    $('nfResumo').querySelectorAll('[data-nf-filtro-entrega]').forEach((el) => el.addEventListener('click', () => { $('nfEntrega').value = el.dataset.nfFiltroEntrega; carregar(); }));
    if (j.faltando) {
      $('nfResumo').insertAdjacentHTML('beforeend', `<div title="${esc(j.faltando.faixas.slice(0, 15).map((f) => `${f.emitente || ''} série ${f.serie || '—'}: ${f.de === f.ate ? f.de : `${f.de} a ${f.ate}`}`).join('\n'))}">Faltando na sequência<b style="color:${j.faltando.total ? '#d97706' : 'var(--verde)'};">${j.faltando.total}</b><span>${j.faltando.total ? 'números pulados (veja na lista)' : 'sem números pulados'}</span></div>`);
    }
    $('nfResumoConferir')?.addEventListener('click', () => { $('nfEnd').value = 'conferir'; $('nfMaisFiltros').open = true; carregar(); });
    $('nfTabela').innerHTML = j.notas.length ? `<table style="width:100%;"><thead><tr><th style="width:24px;"><input type="checkbox" id="nfMarcaTodas" title="Marcar todas (para imprimir o DANFE)" /></th><th>NF / série</th><th>Emissão</th><th>Saída</th><th>Emitente</th><th>Destinatário</th><th>Destino</th><th>Transportadora / CT-e</th><th>Entrega</th><th style="text-align:right;">Produtos</th><th style="text-align:right;">Total</th><th style="text-align:right;">Peso bruto</th><th style="text-align:right;">Vol.</th><th>Situação</th><th></th></tr></thead><tbody>
      ${j.notas.map((n) => `${linhaFaltando(n, j)}<tr data-nf-id="${n.id}" class="nf-linha" title="Dois cliques para ver o documento"><td><input type="checkbox" data-nf-marca="${n.id}" ${marcadas.has(n.id) ? 'checked' : ''} /></td><td><b>${esc(n.numero_nf)}</b>${n.nf_serie ? ` <small style="color:var(--texto-fraco);">série ${esc(n.nf_serie)}</small>` : ''}${n.numero_cte ? `<br><small style="color:var(--texto-fraco);">CT-e ${esc(n.numero_cte)}</small>` : ''}${n.chave_nfe ? `<br><button type="button" class="ep-chave-cte" data-nf-chave="${esc(n.chave_nfe)}" title="Chave de acesso: ${esc(String(n.chave_nfe).replace(/(\d{4})(?=\d)/g, '$1 '))} — clique para copiar">🔑 ${esc(String(n.chave_nfe).slice(0, 4))}…${esc(String(n.chave_nfe).slice(-8).replace(/(\d{4})(?=\d)/, '$1 '))} <span class="ep-chave-copiar">copiar</span></button>` : ''}</td>
        <td>${dia(n.data_emissao_nf)}</td><td>${n.data_saida ? dataHora(n.data_saida) : '—'}</td><td>${esc(n.emitente_nome || '—')}<br><small style="color:var(--texto-fraco);">${doc(n.emitente_cnpj)}</small></td>
        <td>${esc(n.cliente || '—')}<br><small style="color:var(--texto-fraco);">${doc(n.cliente_documento)}</small></td><td>${celulaEntrega(n)}</td><td>${celulaTransp(n)}</td><td>${celulaSituacaoEntrega(n)}</td>
        <td style="text-align:right;">${moeda(n.valor_produtos)}</td><td style="text-align:right;">${moeda(n.valor_faturado)}</td><td style="text-align:right;">${kg(n.peso_bruto ?? n.peso_kg)}</td><td style="text-align:right;">${n.qtd_volumes ?? '—'}</td>
        <td><span class="oc-sit ${SIT[n.situacao][0]}">${SIT[n.situacao][1]}</span></td>
        <td style="white-space:nowrap;"><button class="btn btn-secundario" data-nf-ver="${n.id}" style="width:auto; padding:4px 9px; font-size:11.5px;">Abrir</button>
          ${n.tem_xml ? `<a class="btn btn-secundario" href="${link(`/api/notas/${n.id}/danfe`)}" target="_blank" rel="noopener" style="width:auto; padding:4px 9px; font-size:11.5px;" title="Gerar o DANFE desta nota (imprimir ou salvar em PDF)">📄 DANFE</a>` : ''}</td></tr>`).join('')}</tbody></table>`
      : '<div style="padding:20px; text-align:center; color:var(--texto-fraco);">Nenhuma nota com esses filtros.</div>';
    botaoDanfes();
  }
  // Na ordem da sequência: antes da nota, uma linha avisando os números pulados (mesmo emitente e série).
  function linhaFaltando(n, j) {
    const fx = j.faltando?.faixas || []; const sf = j.faltando?.sem_frete || [];
    if (!fx.length && !sf.length) return '';
    const num = Number(String(n.numero_nf || '').replace(/\D/g, ''));
    const serie = (v) => String(v || '').replace(/^0+(?=\d)/, '') || null;
    const cnpj = (v) => String(v || '').replace(/\D/g, '');
    const doGrupo = (x) => cnpj(x.emitente_cnpj) === cnpj(n.emitente_cnpj) && serie(x.serie) === serie(n.nf_serie) && (j.ordem === 'numero' ? x.proxima === num : x.anterior === num);
    const itens = [...fx.filter(doGrupo).map((f) => ({ n: f.de, html: `<tr class="nf-faltando"><td colspan="15">⚠ ${f.qtd === 1 ? `Falta a nota <b>${f.de}</b>` : `Faltam <b>${f.qtd}</b> notas: <b>${f.de}</b> a <b>${f.ate}</b>`} na sequência (série ${esc(f.serie || '—')}) — ${f.qtd === 1 ? 'não entrou no sistema ou foi inutilizada' : 'não entraram no sistema ou foram inutilizadas'}.${podeEnviarXml() ? ` <button type="button" class="nf-faltando-enviar" data-nf-enviar-xml title="Escolha o XML (ou um .zip com os XML) da nota que falta: ele é importado aqui mesmo, como no Enviar XML">⬆ Enviar o XML</button>` : ''}</td></tr>` })),
      ...sf.filter(doGrupo).map((x) => ({ n: x.numero, html: `<tr class="nf-sem-frete"><td colspan="15">ℹ NF <b>${x.numero}</b> (série ${esc(x.serie || '—')}) não entra como frete: ${esc(x.motivo || x.natureza || 'pulada na importação')}.</td></tr>` }))];
    itens.sort((a, b) => (j.ordem === 'numero' ? a.n - b.n : b.n - a.n));
    return itens.map((i) => i.html).join('');
  }
  // Coluna Entrega: para onde a transportadora leva (redespacho ou local de entrega) e de onde veio.
  function celulaEntrega(n) {
    const r = json(n.redespacho_endereco); const e = json(n.entrega_endereco);
    const alvo = r || e;
    const cid = alvo?.cidade ? `${alvo.cidade}/${alvo.uf || ''}` : `${n.cidade || ''}/${n.uf || ''}`;
    const origem = n.endereco_origem || alvo?.origem;
    const aviso = n.endereco_conferir ? ` <span title="Conferir: ${esc(n.endereco_conferir_motivo || 'leitura sem certeza')}" style="color:#d97706; cursor:help;">⚠</span>` : '';
    return `${esc(cid)}${aviso}${origem && origem !== 'destinatario' ? `<br><small style="color:var(--texto-fraco);">${esc(ORIGEM[origem] || origem)}${r?.nome ? `: ${esc(r.nome)}` : ''}</small>` : ''}`;
  }
  const hojeIso = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const ORIGEM_ENTREGA = { ssw: 'SSW', portal: 'portal da transportadora', manual: 'lançada à mão', sefaz: 'comprovante na SEFAZ', comprovante: 'comprovante', edi: 'EDI', motorista: 'app do motorista' };
  function celulaTransp(n) {
    if (!n.numero_cte && !n.chave_cte) return `<span style="color:var(--texto-fraco);">${esc(n.transportadora_nfe || '—')}</span><br><small style="color:#d97706;">sem CT-e</small>`;
    return `${esc(n.transportadora || '—')}<br><small style="color:var(--texto-fraco);">CT-e ${esc(n.numero_cte || '—')}${n.data_emissao_cte ? ` · ${dia(n.data_emissao_cte)}` : ''}${n.valor_total_cte != null ? ` · ${moeda(n.valor_total_cte)}` : ''}</small>`;
  }
  // Situação da entrega: entregue (data e origem), atrasada, em trânsito (previsão) ou aguardando o CT-e.
  function celulaSituacaoEntrega(n) {
    if (n.data_entrega) return `<span class="oc-sit entregue">✓ Entregue ${dia(n.data_entrega)}</span>${n.data_entrega_origem || n.canhoto_recebido_por ? `<br><small style="color:var(--texto-fraco);">${esc([ORIGEM_ENTREGA[n.data_entrega_origem] || n.data_entrega_origem, n.canhoto_recebido_por ? `recebido por ${n.canhoto_recebido_por}` : ''].filter(Boolean).join(' · '))}</small>` : ''}`;
    if (n.situacao !== 'autorizada' || n.nf_devolvida) return '<span style="color:var(--texto-fraco);">—</span>';
    if (!n.numero_cte && !n.chave_cte) return '<span class="oc-sit pendente">Aguardando CT-e</span>';
    const prev = n.data_entrega_prevista ? String(n.data_entrega_prevista).slice(0, 10) : null;
    const ult = n.rastreio_ultima_ocorrencia ? `<br><small style="color:${n.rastreio_problema ? 'var(--vermelho)' : 'var(--texto-fraco)'};" title="${esc(n.rastreio_ultima_ocorrencia)}">${esc(String(n.rastreio_ultima_ocorrencia).replace(/^\[Redespacho[^\]]*\]\s*/, '').split(' — ')[0].slice(0, 40))}</small>` : '';
    if (prev && prev < hojeIso()) {
      const dias = Math.round((Date.parse(hojeIso()) - Date.parse(prev)) / 86400000);
      return `<span class="oc-sit ocorrencia">Atrasada ${dias} dia(s)</span><br><small style="color:var(--texto-fraco);">previsão ${dia(prev)}</small>${ult}`;
    }
    return `<span class="oc-sit em_transito">Em trânsito</span>${prev ? `<br><small style="color:var(--texto-fraco);">previsão ${dia(prev)}</small>` : ''}${ult}`;
  }
  // Excluir as notas marcadas (o mesmo da antiga "Todos os registros").
  async function excluirMarcadas() {
    if (!marcadas.size) { mostrarAlerta('Marque as notas que quer excluir (caixas à esquerda).', { tipo: 'aviso' }); return; }
    if (!await confirmar(`Excluir ${marcadas.size} nota(s) e os fretes ligados a elas? Isso não pode ser desfeito.`, { titulo: 'Excluir notas', tipo: 'perigo', textoOk: 'Excluir' })) return;
    const r = await apiFetch('/api/fretes/excluir-lote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: [...marcadas] }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { mostrarAlerta(j.erro || 'Não foi possível excluir.', { tipo: 'erro' }); return; }
    marcadas.clear(); mostrarAlerta(`${j.excluidos ?? 'As'} nota(s) excluída(s).`, { tipo: 'sucesso' }); carregar(paginaAtual);
  }
  function botaoDanfes() {
    const b = $('nfDanfes'); if (!b) return;
    b.textContent = marcadas.size ? `🖨 Imprimir DANFE (${marcadas.size} marcada${marcadas.size > 1 ? 's' : ''})` : '🖨 Imprimir DANFE (notas do filtro)';
  }
  nav.addEventListener('click', () => { if (!montado) montar(); carregar().catch((e) => mostrarAlerta(e.message, { tipo: 'erro' })); });
  // Fechou a janela do registro do frete (editado a partir daqui): atualiza a lista.
  const formReg = document.getElementById('painelFormRegistro');
  if (formReg) new MutationObserver(() => { if (formReg.classList.contains('oculto') && montado && !document.getElementById('pagina-notas-fiscais')?.classList.contains('oculto')) carregar(paginaAtual).catch(() => {}); })
    .observe(formReg, { attributes: true, attributeFilter: ['class'] });
  // Abrir a consulta já filtrada (ex.: "Aguardando CT-e" da Visão geral).
  window.abrirConsultaNotas = (f = {}) => {
    if (!montado) montar();
    if (f.situacao != null) $('nfSit').value = f.situacao;
    if (f.entrega != null) $('nfEntrega').value = f.entrega;
    // Notas de um dia (Faturamento do dia da Visão geral): só as autorizadas da data, e do estado se escolhido.
    if (f.de) {
      ['nfBusca', 'nfEmit', 'nfDest', 'nfSerie', 'nfCidade', 'nfTransp'].forEach((id) => { $(id).value = ''; });
      $('nfEntrega').value = ''; $('nfEnd').value = ''; $('nfSit').value = 'autorizada'; $('nfData').value = 'emissao';
      $('nfUf').value = f.uf || ''; $('nfOper').value = f.operacao || ''; $('nfDest').value = f.destinatario || '';
      if (f.uf || f.operacao || f.destinatario) $('nfMaisFiltros').open = true;
      $('nfPer').value = 'custom'; $('nfPer').closest('.periodo')?.classList.remove('periodo-tudo');
      $('nfDe').value = f.de; $('nfAte').value = f.ate || f.de;
    }
    if (f.abrir) { nav.click(); return; }   // abre a tela, que carrega com esses filtros
    carregar().catch((e) => mostrarAlerta(e.message, { tipo: 'erro' }));
  };

  // Consulta rápida na Visão geral: digita NF, chave, CT-e, pedido, cliente ou transportadora e vê as notas
  // na hora (sem período), com a entrega; clique abre a nota; Enter (ou "ver todas") abre a Consulta de notas.
  // A mesma consulta rápida fica também no alto da Mesa de operação (#mxNotaBusca).
  const ligarBuscaNota = (campo, caixa) => {
    if (!campo || !caixa) return;
    let t; let seq = 0; let achadas = [];
    const fechar = () => caixa.classList.add('oculto');
    const abrirConsulta = () => {
      fechar();
      if (!montado) montar();
      // A busca vale para todas as datas (só nesta abertura; o período escolhido fica guardado como estava).
      $('nfBusca').value = campo.value.trim(); $('nfPer').value = 'tudo'; $('nfPer').closest('.periodo')?.classList.add('periodo-tudo'); $('nfDe').value = ''; $('nfAte').value = '';
      nav.click();   // abre a tela e carrega com a busca
    };
    async function buscar() {
      const termo = campo.value.trim();
      if (termo.length < 2) { fechar(); return; }
      const meu = ++seq;
      caixa.innerHTML = '<div class="vg-busca-vazio">Procurando…</div>'; caixa.classList.remove('oculto');
      const r = await apiFetch(`/api/notas?${new URLSearchParams({ busca: termo, rapida: '1', limite: '8', ordem: 'recentes' })}`).catch(() => null);
      if (meu !== seq) return;
      const j = r && r.ok ? await r.json().catch(() => ({})) : {};
      achadas = j.notas || [];
      caixa.innerHTML = achadas.length ? `${achadas.map((n, i) => `<div class="vg-busca-item" data-i="${i}" tabindex="-1">
          <div class="vg-busca-nf"><b>NF ${esc(n.numero_nf)}</b>${n.nf_serie ? ` <small>série ${esc(n.nf_serie)}</small>` : ''}<br><small>${dia(n.data_emissao_nf)}</small></div>
          <div class="vg-busca-cli">${esc(n.cliente || '—')}<br><small>${esc([n.cidade, n.uf].filter(Boolean).join('/'))}${n.numero_pedido ? ` · pedido ${esc(n.numero_pedido)}` : ''}</small></div>
          <div class="vg-busca-tr">${celulaTransp(n)}</div>
          <div class="vg-busca-ent">${n.situacao !== 'autorizada' ? `<span class="oc-sit ocorrencia">${SIT[n.situacao][1]}</span>` : celulaSituacaoEntrega(n)}</div></div>`).join('')}
        <div class="vg-busca-rodape"><span>${j.mais ? 'Mostrando as 8 mais recentes.' : `${achadas.length} nota(s).`} Clique para ver a nota.</span><a href="#" data-vg-todas>Abrir na Consulta de notas (Enter) »</a></div>`
        : `<div class="vg-busca-vazio">Nenhuma nota com “${esc(termo)}”.</div>`;
    }
    campo.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => buscar().catch(() => {}), 300); });
    campo.addEventListener('focus', () => { if (caixa.innerHTML && campo.value.trim().length >= 2) caixa.classList.remove('oculto'); });
    campo.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { fechar(); campo.blur(); }
      if (e.key === 'Enter' && campo.value.trim()) { e.preventDefault(); abrirConsulta(); }
    });
    caixa.addEventListener('mousedown', (e) => e.preventDefault());   // não perde o foco ao clicar
    caixa.addEventListener('click', (e) => {
      if (e.target.closest('[data-vg-todas]')) { e.preventDefault(); abrirConsulta(); return; }
      const it = e.target.closest('.vg-busca-item');
      if (!it) return;
      const n = achadas[Number(it.dataset.i)];
      if (!n) return;
      fechar();
      if (!montado) montar();
      detalhe(n.id, n);
    });
    document.addEventListener('click', (e) => { if (!campo.closest('.vg-busca')?.contains(e.target)) fechar(); });
  };
  ligarBuscaNota($('vgBuscaNota'), $('vgBuscaRes'));
  ligarBuscaNota($('mxNotaBusca'), $('mxNotaRes'));

  function detalhe(id, nota) {
    const n = nota || (dados?.notas || []).find((x) => x.id === id);
    if (!n) return;
    const e = json(n.entrega_endereco); const r = json(n.redespacho_endereco);
    // Ficha da nota: cabeçalho com situação e entrega, chave com copiar, autorização (protocolo) e blocos em cartões.
    const blocoEnd = (titulo, x, qual) => `<div class="nfd-campo nfd-largo"><span>${titulo}</span><b>${x ? esc([x.nome, endTexto(x)].filter(Boolean).join(' — ')) || '—' : '—'}</b>
      ${x?.origem ? `<small>Origem: ${esc(ORIGEM[x.origem] || x.origem)}${x.cnpj ? ` · CNPJ ${doc(x.cnpj)}` : ''}${x.do_cadastro ? ' · endereço completado pelo cadastro do CNPJ (a nota só trazia o nome e o CNPJ)' : ''}${x.cidade_pelo_cep ? ' · cidade achada pelo CEP (o texto não dizia a cidade)' : ''}</small>` : ''}
      ${x?.conferir ? `<small class="nfd-alerta">⚠ Conferir: ${esc((x.motivos || []).join('; ') || n.endereco_conferir_motivo || 'leitura sem certeza')}</small>` : ''}
      ${x?.texto && x.origem !== 'manual' ? `<small>Lido do texto: “${esc(x.texto)}”</small>` : ''}
      ${podeCorrigir() ? `<button class="btn btn-secundario nfd-corrigir" data-nf-corrigir="${qual}">✏ Corrigir</button>` : ''}</div>`;
    const campo = (rot, v, cls = '') => `<div class="nfd-campo ${cls}"><span>${rot}</span><b>${v}</b></div>`;
    const cartao = (titulo, html) => `<section class="nfd-cartao"><h4>${titulo}</h4><div class="nfd-grade">${html}</div></section>`;
    // Data e hora como a SEFAZ gravou no protocolo (hora do emissor, sem converter o fuso do navegador).
    const quando = (v) => { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2}:\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]} às ${m[4]}` : esc(v || ''); };
    const STATUS_PROT = { 100: 'Autorizado o uso da NF-e', 150: 'Autorizado o uso da NF-e (fora de prazo)', 110: 'Uso denegado', 301: 'Uso denegado', 302: 'Uso denegado', 303: 'Uso denegado' };
    const autorizacao = n.nf_protocolo
      ? campo('Protocolo de autorização', `<span class="nfd-mono">${esc(n.nf_protocolo)}</span> <button class="nfd-copiar" data-nf-copiar="${esc(n.nf_protocolo)}" title="Copiar o protocolo">⧉</button>`)
        + campo('Autorizada em', quando(n.nf_protocolo_em) || '—')
        + campo('Retorno da SEFAZ', n.nf_protocolo_cstat ? `${esc(n.nf_protocolo_cstat)} · ${STATUS_PROT[n.nf_protocolo_cstat] || 'ver no portal da NF-e'}` : '—', 'nfd-largo')
      : `<div class="nfd-campo nfd-largo"><span>Protocolo de autorização</span><b class="nfd-fraco">${n.tem_xml ? 'O XML desta nota não traz o protocolo (XML sem a parte de autorização).' : 'Não disponível: a nota entrou pela planilha do ERP, sem o XML. O protocolo aparece quando o XML da nota for importado (Enviar XML ou NF-Stock).'}</b></div>`;
    const cte = n.numero_cte || n.chave_cte;
    const corpo = `
      <div class="nfd-chave"><span>Chave de acesso</span><div><b class="nfd-mono">${esc(String(n.chave_nfe || '—').replace(/(.{4})/g, '$1 ').trim())}</b>
        ${n.chave_nfe ? `<button class="nfd-copiar" data-nf-copiar="${esc(n.chave_nfe)}" title="Copiar a chave">⧉ copiar</button>` : ''}</div></div>
      ${cartao('🛡 Autorização na SEFAZ', autorizacao)}
      ${cartao('👥 Emitente e destinatário',
        campo('Emitente', `${esc(n.emitente_nome || '—')}${n.emitente_cnpj ? `<small>${doc(n.emitente_cnpj)}</small>` : ''}`)
        + campo('Destinatário', `${esc(n.cliente || '—')}${n.cliente_documento ? `<small>${doc(n.cliente_documento)}</small>` : ''}`))}
      ${cartao('📍 Entrega',
        (r || n.redespacho ? blocoEnd('Redespacho (para onde a transportadora leva)', r || { nome: n.redespacho, cidade: n.cidade_redespacho }, 'redespacho') : '')
        + blocoEnd(e?.local_diferente ? 'Local de entrega (diferente do destinatário)' : 'Endereço de entrega', e, 'entrega')
        + campo('Situação da entrega', celulaSituacaoEntrega(n))
        + campo('Previsão de entrega', n.data_entrega_prevista ? dia(n.data_entrega_prevista) : '—'))}
      <div class="nfd-numeros">
        <div><span>Valor dos produtos</span><b>${moeda(n.valor_produtos)}</b></div>
        <div><span>Total da nota</span><b>${moeda(n.valor_faturado)}</b></div>
        <div><span>Peso bruto / líquido</span><b>${kg(n.peso_bruto)}</b><small>${kg(n.peso_liquido)}</small></div>
        <div><span>Volumes</span><b>${esc(n.qtd_volumes ?? '—')}</b></div></div>
      ${cartao('📦 Operação e transporte',
        campo('Emissão', dia(n.data_emissao_nf)) + campo('Saída', n.data_saida ? dataHora(n.data_saida) : '—')
        + campo('Natureza da operação / CFOP', `${esc(n.nf_natureza || '—')}${(n.nf_cfops || []).length ? ` · CFOP ${esc(n.nf_cfops.join(', '))}` : ''}${n.nf_operacao ? ` <small>(${({ venda: 'venda', bonificacao: 'bonificação', outra: 'não entra no faturamento' })[n.nf_operacao] || esc(n.nf_operacao)})</small>` : ''}`, 'nfd-largo')
        + campo('Pedido', esc(n.numero_pedido || '—')) + campo('Transportadora da nota', esc(n.transportadora_nfe || '—'))
        + campo('CT-e', cte ? `${esc(n.transportadora || '—')}<small>CT-e ${esc(n.numero_cte || '—')}${n.data_emissao_cte ? ` de ${dia(n.data_emissao_cte)}` : ''}${n.valor_total_cte != null ? ` · ${moeda(n.valor_total_cte)}` : ''}</small>` : '<span class="nfd-fraco">sem CT-e</span>', 'nfd-largo'))}`;
    const fundo = document.createElement('div');
    fundo.className = 'modal-overlay';
    fundo.innerHTML = `<div class="painel modal-card nfd" role="dialog" aria-label="NF-e ${esc(n.numero_nf)}">
      <header class="nfd-topo"><div><small>NF-e${n.nf_serie ? ` · série ${esc(n.nf_serie)}` : ''} · emitida em ${dia(n.data_emissao_nf)}</small>
        <h3>🧾 ${esc(n.numero_nf)}</h3>
        <div class="nfd-selos"><span class="nfd-selo nfd-${esc(n.situacao)}">${SIT[n.situacao]?.[1] || esc(n.situacao)}</span>${n.tem_xml ? '<span class="nfd-selo">XML</span>' : '<span class="nfd-selo nfd-selo-fraco">sem XML (planilha do ERP)</span>'}${n.numero_pedido ? `<span class="nfd-selo">pedido ${esc(n.numero_pedido)}</span>` : ''}</div></div>
        <button class="nfd-x" data-nf-fechar title="Fechar (Esc)">✕</button></header>
      <div class="nfd-corpo">${corpo}<div id="nfEventos" class="nfd-cartao nfd-eventos"></div></div>
      <footer class="nfd-rodape">
        ${n.tem_xml ? `<a class="btn btn-secundario" href="/api/notas/${n.id}/danfe?token=${encodeURIComponent(token)}" target="_blank" rel="noopener">📄 DANFE</a>
        <a class="btn btn-secundario" href="/api/notas/${n.id}/xml?token=${encodeURIComponent(token)}">⬇ XML</a>` : ''}
        ${n.qtd_ocorrencias ? '<button class="btn btn-secundario" data-nf-rastreio>🚚 Rastreamento</button>' : ''}
        <button class="btn btn-secundario" data-nf-etiquetas title="Etiquetas de volume desta nota (10 × 7 cm)">🏷 Etiquetas</button>
        <button class="btn btn-secundario" data-nf-registro title="O registro completo do frete: valores, cálculo pela tabela, aprovação, comprovante de entrega">✏ Registro do frete</button>
        <button class="btn btn-primario" data-nf-fechar>Fechar</button></footer></div>`;
    document.body.appendChild(fundo);
    fundo.addEventListener('click', (ev) => {
      if (ev.target === fundo || ev.target.closest('[data-nf-fechar]')) { fundo.remove(); return; }
      const cp = ev.target.closest('[data-nf-copiar]');
      if (cp) { navigator.clipboard?.writeText(cp.dataset.nfCopiar).then(() => { const t0 = cp.textContent; cp.textContent = '✓ copiado'; setTimeout(() => { cp.textContent = t0; }, 1400); }).catch(() => {}); return; }
      if (ev.target.closest('[data-nf-etiquetas]')) { abrirEtiquetas([n]); return; }
      if (ev.target.closest('[data-nf-rastreio]')) { if (typeof epVerOcorrencias === 'function') epVerOcorrencias(id); return; }
      if (ev.target.closest('[data-nf-registro]')) { fundo.remove(); if (typeof epAbrirRegistro === 'function') epAbrirRegistro(id); return; }
      const c = ev.target.closest('[data-nf-corrigir]');
      if (c) corrigir(n, c.dataset.nfCorrigir, c.dataset.nfCorrigir === 'redespacho' ? (r || { nome: n.redespacho, cidade: n.cidade_redespacho }) : e, () => { fundo.remove(); carregar(paginaAtual).then(() => detalhe(id)); });
    });
    // Esc fecha só a nota (aberta por cima da ficha da Mesa, a ficha continua); sem a nota na tela, o ouvinte sai.
    const esc0 = (ev) => { if (!document.body.contains(fundo)) { document.removeEventListener('keydown', esc0, true); return; } if (ev.key === 'Escape') { ev.stopPropagation(); ev.preventDefault(); fundo.remove(); document.removeEventListener('keydown', esc0, true); } };
    document.addEventListener('keydown', esc0, true);
    // Eventos da nota (cancelamento, Carta de Correção, Comprovante de Entrega...), com o XML de cada um.
    apiFetch(`/api/notas/${id}/eventos`).then((r) => (r.ok ? r.json() : [])).then((evs) => {
      const alvo = fundo.querySelector('#nfEventos');
      if (!alvo) return;
      alvo.innerHTML = `<h4>🕘 Eventos da nota</h4>${evs.length ? `<table style="width:100%; font-size:12px;"><tbody>${evs.map((e) => `<tr>
        <td style="white-space:nowrap; vertical-align:top; color:var(--texto-fraco);">${dia(e.dh_evento || e.criado_em)}${e.usuario_nome ? `<br><small>${esc(e.usuario_nome)}</small>` : ''}</td>
        <td>${esc(e.descricao || 'Evento')}${e.detalhe ? ` — ${esc(e.detalhe)}` : ''}${e.protocolo ? ` <small style="color:var(--texto-fraco);">(protocolo ${esc(e.protocolo)})</small>` : ''}
          <a href="${link(`/api/notas/${id}/eventos/${e.id}/xml`)}" style="white-space:nowrap;">⬇ XML do evento</a></td></tr>`).join('')}</tbody></table>`
        : '<span class="nfd-fraco" style="font-size:12.5px;">Nenhum evento importado para esta nota (cancelamento, Carta de Correção, Comprovante de Entrega). Os XML de evento entram pelo Enviar XML.</span>'}`;
    }).catch(() => {});
  }

  // Corrigir à mão (a cidade é conferida no IBGE; no redespacho ela vira a Cidade do Redespacho do cálculo).
  function corrigir(n, qual, x, depois) {
    x = x || {};
    const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
    const fundo = document.createElement('div');
    fundo.className = 'modal-overlay'; fundo.style.zIndex = '1200';
    const campo = (id, r, v, extra = '') => `<div class="campo"><label for="nc${id}">${r}</label><input id="nc${id}" value="${esc(v || '')}" ${extra} /></div>`;
    fundo.innerHTML = `<div class="painel modal-card" style="max-width:620px; width:100%; padding:20px 22px;">
      <h3 style="margin-top:0;">✏ ${qual === 'redespacho' ? 'Endereço do redespacho' : 'Endereço de entrega'} — NF ${esc(n.numero_nf)}</h3>
      ${x.texto ? `<p style="font-size:12px; color:var(--texto-fraco);">Texto da nota: “${esc(x.texto)}”</p>` : ''}
      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:0 10px;">
        ${campo('Nome', qual === 'redespacho' ? 'Transportadora / local' : 'Nome do local', x.nome)}${campo('Cnpj', 'CNPJ (opcional)', x.cnpj ? doc(x.cnpj) : '')}
        ${campo('Log', 'Rua / avenida', x.logradouro)}${campo('Num', 'Número', x.numero)}${campo('Comp', 'Complemento', x.complemento)}${campo('Bairro', 'Bairro', x.bairro)}
        ${campo('Cidade', 'Cidade', x.cidade)}<div class="campo"><label for="ncUf">UF</label><select id="ncUf"><option value=""></option>${UFS.map((u) => `<option ${u === x.uf ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
        ${campo('Cep', 'CEP', x.cep, 'maxlength="9"')}</div>
      ${qual === 'redespacho' ? '<p style="font-size:12px; color:var(--texto-fraco);">A cidade também vira a Cidade do Redespacho, que é a usada no cálculo do frete. Depois de salvar, use "Recalcular" no registro se a cidade mudou.</p>' : ''}
      <div id="ncErro" class="mensagem-erro"></div>
      <div style="display:flex; justify-content:flex-end; gap:8px;"><button class="btn btn-secundario" data-nc-fechar style="width:auto;">Cancelar</button><button class="btn btn-primario" id="ncSalvar" style="width:auto;">Salvar</button></div></div>`;
    document.body.appendChild(fundo);
    fundo.addEventListener('click', (ev) => { if (ev.target === fundo || ev.target.closest('[data-nc-fechar]')) fundo.remove(); });
    const v = (id) => fundo.querySelector(`#nc${id}`).value;
    fundo.querySelector('#ncSalvar').addEventListener('click', async () => {
      const erroEl = fundo.querySelector('#ncErro'); erroEl.classList.remove('visivel');
      try {
        const resp = await apiFetch(`/api/notas/${n.id}/endereco`, { method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ qual, nome: v('Nome'), cnpj: v('Cnpj'), logradouro: v('Log'), numero: v('Num'), complemento: v('Comp'), bairro: v('Bairro'), cidade: v('Cidade'), uf: v('Uf'), cep: v('Cep') }) });
        const j = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(j.erro || 'Erro ao salvar.');
        fundo.remove();
        mostrarAlerta(`Endereço corrigido.${j.mudouCidadeRedespacho ? ' A Cidade do Redespacho mudou: use "Recalcular" no registro para refazer o frete pela tabela.' : ''}`, { tipo: j.mudouCidadeRedespacho ? 'aviso' : 'sucesso' });
        depois();
      } catch (err) { erroEl.textContent = err.message; erroEl.classList.add('visivel'); }
    });
  }

  $('nfExcel')?.addEventListener('click', async () => {
    if (!dados) return;
    // Todas as páginas do filtro (não só a aberta), na ordem da tela.
    let notas = dados.notas;
    if (dados.paginas > 1) {
      notas = [];
      for (let p = 1; p <= dados.paginas; p += 1) {
        const q = filtros(); q.set('pagina', String(p));
        const r = await apiFetch(`/api/notas?${q}`); const j = await r.json().catch(() => ({}));
        if (!r.ok) { mostrarAlerta(j.erro || 'Erro ao buscar as notas para o Excel.', { tipo: 'erro' }); return; }
        notas.push(...(j.notas || []));
      }
    }
    window.exportarExcel(`notas-fiscais-${new Date().toISOString().slice(0, 10)}`, [{ nome: 'Notas fiscais',
      colunas: ['NF', 'Série', 'Chave', 'Emissão', 'Saída', 'Emitente', 'CNPJ emitente', 'Destinatário', 'CNPJ/CPF destinatário', 'Cidade', 'UF', 'Endereço de entrega', 'Origem do endereço', 'Redespacho', 'Endereço do redespacho', 'Conferir endereço',
        'Valor produtos', 'Valor total', 'Peso bruto', 'Peso líquido', 'Volumes', 'Pedido', 'CT-e', 'Situação'],
      linhas: notas.map((n) => { const e = json(n.entrega_endereco); const r = json(n.redespacho_endereco); return [n.numero_nf, n.nf_serie || '', n.chave_nfe || '', dia(n.data_emissao_nf), n.data_saida ? dataHora(n.data_saida) : '', n.emitente_nome || '', doc(n.emitente_cnpj), n.cliente || '', doc(n.cliente_documento),
        n.cidade || '', n.uf || '', endTexto(e), ORIGEM[n.endereco_origem] || '', r?.nome || n.redespacho || '', endTexto(r), n.endereco_conferir ? `Sim: ${n.endereco_conferir_motivo || ''}` : 'Não',
        n.valor_produtos, n.valor_faturado, n.peso_bruto ?? n.peso_kg, n.peso_liquido, n.qtd_volumes, n.numero_pedido || '', n.numero_cte || '', SIT[n.situacao][1]]; }) }]).catch((e) => mostrarAlerta(e.message, { tipo: 'erro' }));
  });

  // ---------- Etiquetas de volume (10 × 7 cm, padrão do ERP) ----------
  // notas: [{ id, numero_nf, cliente, qtd_volumes }]. Uma etiqueta por volume; dá para escolher os volumes (1-5,8).
  async function abrirEtiquetas(notas) {
    if (!notas.length) { mostrarAlerta('Marque as notas na lista (caixinha da esquerda) para imprimir as etiquetas.', { tipo: 'info' }); return; }
    let cfg = { ip: '', porta: 9100, dpi: 203 };
    try { const r = await apiFetch('/api/notas/etiquetas/config'); if (r.ok) cfg = await r.json(); } catch { /* padrão */ }
    const fundo = document.createElement('div');
    fundo.className = 'modal-overlay';
    // Transportadora da etiqueta: a da nota (XML), a do CT-e ou o redespacho; editável aqui.
    const transpDe = (n) => { const r = json(n.redespacho_endereco); const red = r?.nome || n.redespacho || ''; return n.transportadora_nfe || n.transportadora || (red ? `REDESP. ${red}` : ''); };
    const linhas = notas.map((n) => `<tr><td><b>${esc(n.numero_nf)}</b></td><td>${esc(n.cliente || '—')}</td>
      <td><input class="cte-entrada" data-et-transp="${n.id}" value="${esc(transpDe(n))}" placeholder="digite a transportadora" maxlength="80" style="width:100%; min-width:180px; padding:4px 7px;" /></td>
      <td class="n">${Number(n.qtd_volumes) || 1}</td>
      <td><input class="cte-entrada" data-et-faixa="${n.id}" data-total="${Number(n.qtd_volumes) || 1}" placeholder="todos" title="Todos, ou só alguns: 1-5,8" style="width:96px; padding:4px 7px;" /></td></tr>`).join('');
    fundo.innerHTML = `<div class="painel modal-card nf-et-card">
      <div style="display:flex; justify-content:space-between; align-items:center;"><h3 style="margin:0;">🏷 Etiquetas de volume (10 × 7 cm)</h3><span style="cursor:pointer; font-size:18px;" data-fechar>✕</span></div>
      <p class="vg-fat-img-dica">Uma etiqueta por volume ("Volumes: 1 / 68"), com o destinatário, o endereço, a transportadora, o pedido e a nota. A transportadora vem da nota (ou do CT-e, ou do redespacho): se estiver vazia ou errada, digite. Para reimprimir só alguns volumes, escreva na coluna "Imprimir" (ex.: 1-5,8).</p>
      <div class="nf-et-tab"><table class="edi-tabela"><thead><tr><th>NF</th><th>Destinatário</th><th>Transportadora</th><th class="n">Volumes</th><th>Imprimir</th></tr></thead><tbody>${linhas}</tbody></table></div>
      <div class="nf-et-total" id="nfEtTotal"></div>
      <div class="nf-et-acoes">
        ${usuario?.perfil === 'admin' ? '<button type="button" class="btn btn-secundario" data-et-config style="width:auto;">⚙ Impressora</button>' : ''}
        <span style="flex:1;"></span>
        <button type="button" class="btn btn-secundario" data-et-zpl style="width:auto;" title="Arquivo ZPL para mandar à Zebra (Zebra Setup Utilities ou impressora compartilhada)">⬇ Baixar ZPL</button>
        <button type="button" class="btn btn-secundario" data-et-html style="width:auto;" title="Abre as etiquetas para imprimir pelo navegador, com o driver da Zebra (papel 100 × 70 mm)">🖨 Imprimir</button>
        ${cfg.ip ? `<button type="button" class="btn btn-primario" data-et-zebra style="width:auto;" title="Manda direto para a Zebra na rede (${esc(cfg.ip)}:${cfg.porta})">📤 Enviar para a Zebra</button>` : ''}
      </div>
      ${cfg.ip ? '' : '<p class="vg-fat-img-dica" style="margin:8px 0 0;">Zebra na rede (com IP)? O administrador cadastra o IP em ⚙ Impressora e aparece o botão "Enviar para a Zebra", que imprime direto, sem abrir janela.</p>'}
    </div>`;
    document.body.appendChild(fundo);
    const ids = notas.map((n) => n.id);
    const faixas = () => Object.fromEntries([...fundo.querySelectorAll('[data-et-faixa]')].map((i) => [i.dataset.etFaixa, i.value.trim()]).filter(([, v]) => v && v.toLowerCase() !== 'todos'));
    const contar = (faixa, total) => {
      const t = String(faixa || '').trim().toLowerCase();
      if (!t || t === 'todos') return total;
      const s = new Set();
      t.split(/[,;\s]+/).forEach((p) => { const m = p.match(/^(\d+)(?:-(\d+))?$/); if (!m) return; const a = +m[1]; const b = m[2] ? +m[2] : a; for (let v = Math.max(1, Math.min(a, b)); v <= Math.min(total, Math.max(a, b)); v += 1) s.add(v); });
      return s.size;
    };
    const total = () => [...fundo.querySelectorAll('[data-et-faixa]')].reduce((s, i) => s + contar(i.value, Number(i.dataset.total)), 0);
    const mostrarTotal = () => { fundo.querySelector('#nfEtTotal').textContent = `${total()} etiqueta(s) de ${notas.length} nota(s)`; };
    mostrarTotal();
    fundo.addEventListener('input', mostrarTotal);
    const transps = () => Object.fromEntries([...fundo.querySelectorAll('[data-et-transp]')].map((i) => [i.dataset.etTransp, i.value.trim()]));
    const q = () => { const f = faixas(); return new URLSearchParams({ ids: ids.join(','), transp: JSON.stringify(transps()), ...(Object.keys(f).length ? { faixas: Object.entries(f).map(([k, v]) => `${k}:${v}`).join(';') } : {}) }); };
    fundo.addEventListener('click', async (e) => {
      if (e.target === fundo || e.target.closest('[data-fechar]')) { fundo.remove(); return; }
      if (!total() && (e.target.closest('[data-et-html]') || e.target.closest('[data-et-zpl]') || e.target.closest('[data-et-zebra]'))) { mostrarAlerta('Nenhum volume escolhido.', { tipo: 'aviso' }); return; }
      if (e.target.closest('[data-et-html]')) { window.open(link(`/api/notas/etiquetas?${q()}`), '_blank'); return; }
      if (e.target.closest('[data-et-zpl]')) {
        const r = await apiFetch(`/api/notas/etiquetas/zpl?${q()}`);
        if (!r.ok) { mostrarAlerta(await r.text(), { tipo: 'erro' }); return; }
        const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = `etiquetas-notas-${new Date().toISOString().slice(0, 10)}.zpl`; a.click();
        return;
      }
      const z = e.target.closest('[data-et-zebra]');
      if (z) {
        z.disabled = true; const t0 = z.textContent; z.textContent = 'Enviando…';
        try {
          const r = await apiFetch('/api/notas/etiquetas/zebra', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids, faixas: faixas(), transps: transps() }) });
          const j = await r.json().catch(() => ({}));
          mostrarAlerta(j.mensagem || j.erro || 'Erro ao enviar.', { tipo: r.ok ? 'sucesso' : 'erro' });
        } finally { z.disabled = false; z.textContent = t0; }
        return;
      }
      if (e.target.closest('[data-et-config]')) {
        const v = await abrirDialogo({ tipo: 'info', titulo: 'Impressora Zebra na rede',
          mensagem: 'Com o IP, o botão "Enviar para a Zebra" imprime direto (o servidor manda pela porta 9100). Zebra no USB: deixe o IP em branco e use "Imprimir" (pelo driver) ou "Baixar ZPL".',
          corpoHtml: `<div style="display:grid; grid-template-columns:1fr 90px 110px; gap:8px; text-align:left;">
              <label>IP da impressora<input class="cte-entrada" name="ip" value="${esc(cfg.ip || '')}" placeholder="192.168.0.50" autofocus /></label>
              <label>Porta<input class="cte-entrada" name="porta" value="${esc(String(cfg.porta || 9100))}" /></label>
              <label>Resolução<select class="cte-entrada" name="dpi"><option value="203" ${Number(cfg.dpi) >= 300 ? '' : 'selected'}>203 dpi</option><option value="300" ${Number(cfg.dpi) >= 300 ? 'selected' : ''}>300 dpi</option></select></label></div>
            <label style="display:flex; gap:6px; align-items:center; margin-top:10px; text-align:left;"><input type="checkbox" name="teste" checked style="width:auto;" /> Imprimir uma etiqueta de teste depois de salvar</label>`,
          botoes: [{ texto: 'Cancelar', valor: null, estilo: 'secundario' }, { texto: 'Salvar', valor: true, estilo: 'primario' }] });
        if (!v || typeof v !== 'object') return;
        const sv = await apiFetch('/api/notas/etiquetas/config', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ip: v.ip, porta: v.porta, dpi: v.dpi }) });
        const j = await sv.json().catch(() => ({}));
        if (!sv.ok) { mostrarAlerta(j.erro || 'Erro ao salvar.', { tipo: 'erro' }); return; }
        if (v.teste && j.ip) {
          const t = await apiFetch('/api/notas/etiquetas/zebra', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ teste: true }) });
          const tj = await t.json().catch(() => ({}));
          mostrarAlerta(tj.mensagem || tj.erro || 'Erro.', { tipo: t.ok ? 'sucesso' : 'erro' });
        }
        fundo.remove(); abrirEtiquetas(notas);
      }
    });
  }
  window.abrirEtiquetasNotas = abrirEtiquetas;
  // Detalhe de uma nota pelo id (relatórios de entregas e outras telas).
  window.abrirNotaDetalhe = async (id) => {
    const r = await apiFetch(`/api/notas?${new URLSearchParams({ id: String(id), rapida: '1', limite: '1' })}`).catch(() => null);
    const j = r && r.ok ? await r.json().catch(() => ({})) : {};
    const n = (j.notas || [])[0];
    if (!n) { mostrarAlerta('Nota não encontrada.', { tipo: 'aviso' }); return; }
    if (!montado) montar();
    detalhe(n.id, n);
  };

  $('nfEtiquetas')?.addEventListener('click', () => {
    if (!montado || !dados) return;
    abrirEtiquetas(dados.notas.filter((n) => marcadas.has(n.id)));
  });
  // DANFE em lote: as marcadas ou, sem nenhuma marcada, as do filtro (numa aba nova, um DANFE por folha).
  $('nfDanfes')?.addEventListener('click', () => {
    if (!montado || !dados) return;
    if (!marcadas.size && !dados.notas.some((n) => n.tem_xml)) { mostrarAlerta('Nenhuma nota com XML para imprimir neste filtro.', { tipo: 'info' }); return; }
    const q = marcadas.size ? new URLSearchParams({ ids: [...marcadas].join(',') }) : filtros();
    window.open(link(`/api/notas/danfes?${q}`), '_blank');
  });
  $('nfZip')?.addEventListener('click', () => {
    if (!montado) return;
    const url = `/api/notas/zip?${filtros()}&token=${encodeURIComponent(token)}`;
    if (window.LinkSeguro?.ir) window.LinkSeguro.ir(url); else location.href = url;
  });
})();
