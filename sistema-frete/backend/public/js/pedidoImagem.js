// Imagem do pedido (ficha da Mesa de operação): um cartão em PNG com o número, Mercus, expedição, cliente, vendedor,
// situação, as etapas (feitas, a próxima e as que faltam) e a observação, para mandar no WhatsApp sem abrir o WhatsApp:
// Copiar imagem (colar com Ctrl+V na conversa), Baixar PNG, Compartilhar (celular/Windows) e Copiar texto (o resumo,
// que dá para ajustar antes). Mesmo jeito da "Imagem do faturamento do dia" (faturamentoDia.js).
(() => {
  const escH = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const COR = { fundo: '#ffffff', caixa: '#f3f5f9', borda: '#e1e4ea', texto: '#1a1d24', fraco: '#656d7c', cinza: '#b4bac5', azul: '#3b68e8', azulFundo: '#e9effd',
    verde: '#1f9d5c', verdeFundo: '#e6f5ec', ambar: '#a0580a', ambarFundo: '#fdf3e1', ambarBorda: '#f2cf8e', vermelho: '#d63a40', vermelhoFundo: '#fdecec' };
  const FONTE = '"Segoe UI", Inter, "Helvetica Neue", Arial, sans-serif';
  const carregarImg = (src) => new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  let empresa = null;
  async function dadosEmpresa() {
    if (empresa) return empresa;
    try { const r = await apiFetch('/api/empresa'); empresa = r.ok ? ((await r.json()) || {}) : {}; } catch { empresa = {}; }
    return empresa;
  }

  // d: { pedido, mercus, exp, box, cliente, destino, vendedor, situacao, status_wms, prioridade (null ou o motivo), sem_lib,
  //      etapas: [{ nome, quando, extra, estado: 'feito' | 'proximo' | 'pendente' }], etiquetas, conferencia, obs, obs_meta }
  async function desenharPedido(d) {
    const emp = await dadosEmpresa();
    const [logo, marca] = await Promise.all([carregarImg(emp.logo), carregarImg('img/nexofrete-horizontal-fundo-claro.svg')]);
    const nomeEmp = emp.nome_fantasia || emp.razao_social || '';
    const W = 1080; const P = 64; const ESC = 2;
    // Duas passadas: a primeira mede a altura (o texto quebra em linhas), a segunda desenha.
    const desenhar = (c, H) => {
      const f = (tam, peso = 400) => `${peso} ${tam}px ${FONTE}`;
      const txt = (t, x, y, { tam = 22, peso = 400, cor = COR.texto, alinhar = 'left', max } = {}) => {
        c.font = f(tam, peso); c.fillStyle = cor; c.textAlign = alinhar; c.textBaseline = 'alphabetic';
        let s = String(t ?? '');
        if (max) { while (s.length > 1 && c.measureText(s).width > max) s = s.slice(0, -1); if (s !== String(t)) s = `${s.trimEnd()}…`; }
        c.fillText(s, x, y); return c.measureText(s).width;
      };
      const linhas = (t, max, tam, peso = 400) => {
        c.font = f(tam, peso); const out = [];
        for (const par of String(t ?? '').split('\n')) {
          let atual = '';
          for (const pal of par.split(/\s+/).filter(Boolean)) {
            const tenta = atual ? `${atual} ${pal}` : pal;
            if (c.measureText(tenta).width > max && atual) { out.push(atual); atual = pal; } else atual = tenta;
          }
          out.push(atual);
        }
        return out;
      };
      const ret = (x, y, w, h, r, cor, borda) => {
        c.beginPath(); c.roundRect(x, y, w, h, r);
        if (cor) { c.fillStyle = cor; c.fill(); }
        if (borda) { c.strokeStyle = borda; c.lineWidth = 1.5; c.stroke(); }
      };
      const selo = (t, x, y, fundo, borda, cor, tam = 24) => { c.font = f(tam, 700); const w = c.measureText(t).width + 32; ret(x, y, w, 46, 12, fundo, borda); txt(t, x + 16, y + 32, { tam, peso: 700, cor }); return w; };
      c.fillStyle = COR.fundo; c.fillRect(0, 0, W, H);
      c.fillStyle = COR.azul; c.fillRect(0, 0, W, 10);

      // Cabeçalho: logo e nome da empresa; à direita, quando a imagem foi gerada.
      let y = 64; let xNome = P;
      if (logo) { const h = 64; const w = Math.min(200, (logo.width / logo.height) * h); c.drawImage(logo, P, y - 6, w, h); xNome = P + w + 20; }
      const agora = new Date();
      txt(agora.toLocaleDateString('pt-BR'), W - P, y + 18, { tam: 22, cor: COR.fraco, alinhar: 'right' });
      txt(agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), W - P, y + 54, { tam: 34, peso: 700, alinhar: 'right' });
      if (nomeEmp) txt(nomeEmp, xNome, y + 20, { tam: 26, peso: 700, max: W - P - 200 - xNome });
      txt('Acompanhamento do pedido', xNome, y + (nomeEmp ? 54 : 36), { tam: nomeEmp ? 22 : 30, peso: nomeEmp ? 400 : 700, cor: nomeEmp ? COR.fraco : COR.texto });
      y = 160; c.fillStyle = COR.borda; c.fillRect(P, y, W - 2 * P, 1.5);

      // Número do pedido e os selos (prioritário, expedição, Mercus).
      y = 238; const wPed = txt(`Pedido ${d.pedido}`, P, y, { tam: 64, peso: 700 });
      if (d.prioridade != null) selo('PRIORITÁRIO', P + wPed + 24, y - 44, COR.ambarFundo, COR.ambarBorda, COR.ambar, 20);
      y += 26; let x = P;
      if (d.exp) x += selo(`Expedição ${d.exp}${d.box ? ` · ${d.box}` : ''}`, x, y, COR.azulFundo, '#c9d6f7', '#24439c') + 12;
      if (d.mercus) x += selo(`Mercus ${d.mercus}`, x, y, COR.ambarFundo, COR.ambarBorda, COR.ambar) + 12;
      if (x > P) y += 46;

      // Cliente, destino e vendedor.
      y += 54;
      for (const l of linhas(d.cliente || '—', W - 2 * P, 30, 700).slice(0, 2)) { txt(l, P, y, { tam: 30, peso: 700 }); y += 40; }
      const sub = [d.destino, d.vendedor ? `Vendedor: ${d.vendedor}` : ''].filter(Boolean).join('  ·  ');
      if (sub) { txt(sub, P, y, { tam: 24, cor: COR.fraco, max: W - 2 * P }); y += 36; }

      // Situação.
      y += 14; ret(P, y, W - 2 * P, 92, 14, COR.caixa);
      txt('Situação', P + 24, y + 36, { tam: 20, cor: COR.fraco });
      const wS = txt(d.situacao || '—', P + 24, y + 74, { tam: 32, peso: 700, cor: /cancel/i.test(d.situacao || '') ? COR.vermelho : COR.texto });
      if (d.status_wms) txt(`WMS: ${d.status_wms}`, P + 24 + wS + 18, y + 74, { tam: 22, cor: COR.fraco, max: W - 3 * P - wS - 30 });
      y += 92;
      const avisos = [d.prioridade ? [`Prioritário: ${d.prioridade}`, COR.ambarFundo, COR.ambar] : null, d.sem_lib ? ['Sem e-mail de liberação do comercial', COR.vermelhoFundo, COR.vermelho] : null].filter(Boolean);
      for (const [t, fundo, cor] of avisos) { y += 12; ret(P, y, W - 2 * P, 50, 12, fundo); txt(t, P + 22, y + 33, { tam: 22, peso: 600, cor, max: W - 2 * P - 44 }); y += 50; }

      // Etapas: linha do tempo com bolinhas (feita = verde com ✓, próxima = azul, falta = cinza).
      y += 56; txt('Etapas', P, y, { tam: 26, peso: 700 }); y += 22;
      const xB = P + 18;
      d.etapas.forEach((e, i) => {
        const yC = y + 26; const ult = i === d.etapas.length - 1;
        const extra = e.extra ? linhas(e.extra, W - 2 * P - 300, 19).slice(0, 2) : [];
        const alt = 54 + extra.length * 26;
        if (!ult) { c.fillStyle = e.estado === 'feito' ? COR.verde : COR.borda; c.fillRect(xB - 1.5, yC + 14, 3, alt - 14); }
        c.beginPath(); c.arc(xB, yC, 14, 0, Math.PI * 2);
        if (e.estado === 'feito') { c.fillStyle = COR.verde; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(xB - 6, yC); c.lineTo(xB - 1.5, yC + 5); c.lineTo(xB + 7, yC - 5); c.stroke(); }
        else if (e.estado === 'proximo') { c.fillStyle = '#fff'; c.fill(); c.strokeStyle = COR.azul; c.lineWidth = 4; c.stroke(); c.beginPath(); c.arc(xB, yC, 5, 0, Math.PI * 2); c.fillStyle = COR.azul; c.fill(); }
        else { c.fillStyle = '#fff'; c.fill(); c.strokeStyle = COR.cinza; c.lineWidth = 2.5; c.stroke(); }
        const corNome = e.estado === 'pendente' ? COR.fraco : e.estado === 'proximo' ? COR.azul : COR.texto;
        txt(`${e.nome}${e.estado === 'proximo' ? '  (próximo passo)' : ''}`, xB + 34, yC + 8, { tam: 23, peso: e.estado === 'pendente' ? 400 : 600, cor: corNome, max: W - 2 * P - 240 });
        if (e.quando) txt(e.quando, W - P, yC + 8, { tam: 23, peso: 600, cor: COR.texto, alinhar: 'right' });
        extra.forEach((l, k) => txt(l, xB + 34, yC + 36 + k * 26, { tam: 19, cor: COR.fraco }));
        y += alt;
      });

      // Etiquetas e conferência.
      const notas = [d.etiquetas, d.conferencia].filter(Boolean);
      if (notas.length) { y += 20; for (const n of notas) { y += 34; txt(n, P, y, { tam: 21, cor: COR.fraco, max: W - 2 * P }); } }

      // Observação.
      if (d.obs) {
        const ls = linhas(d.obs, W - 2 * P - 48, 23).slice(0, 8);
        const alt = 64 + ls.length * 32 + (d.obs_meta ? 30 : 0);
        y += 34; ret(P, y, W - 2 * P, alt, 14, COR.ambarFundo, COR.ambarBorda);
        txt('Observação', P + 24, y + 38, { tam: 20, peso: 700, cor: COR.ambar });
        ls.forEach((l, k) => txt(l, P + 24, y + 74 + k * 32, { tam: 23, cor: COR.texto }));
        if (d.obs_meta) txt(d.obs_meta, P + 24, y + 70 + ls.length * 32, { tam: 18, cor: COR.fraco });
        y += alt;
      }

      // Rodapé.
      y += 52; c.fillStyle = COR.borda; c.fillRect(P, y, W - 2 * P, 1.5);
      const hM = 40; const wM = marca ? (marca.width / marca.height) * hM : 0; const xM = W - P - (marca ? wM : 130);
      txt('Datas do ERP, do WMS e dos e-mails do comercial', P, y + 40, { tam: 16, cor: COR.fraco, max: xM - P - 130 });
      txt(`gerado em ${agora.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`, P, y + 64, { tam: 16, cor: COR.fraco, max: xM - P - 130 });
      txt('gerado pelo', xM - 12, y + 56, { tam: 16, cor: COR.fraco, alinhar: 'right' });
      if (marca) c.drawImage(marca, xM, y + 22, wM, hM); else txt('nexofrete', W - P, y + 56, { tam: 28, peso: 800, alinhar: 'right' });
      return y + 100;
    };
    const medir = document.createElement('canvas'); medir.width = W; medir.height = 10;
    const H = Math.ceil(desenhar(medir.getContext('2d'), 10));
    const cv = document.createElement('canvas'); cv.width = W * ESC; cv.height = H * ESC;
    const c = cv.getContext('2d'); c.scale(ESC, ESC);
    desenhar(c, H);
    return cv;
  }

  async function copiarTexto(t) {
    try { if (window.isSecureContext && navigator.clipboard?.writeText) { await navigator.clipboard.writeText(t); return true; } } catch { /* tenta o outro jeito */ }
    const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove(); return ok;
  }

  // Quadro (cobrar o comercial, fechamento do dia): q = { titulo, subtitulo, numeros: [{ rotulo, valor, sub, cor }],
  // secoes: [{ titulo, linhas: [{ esq, sub, dir, cor }], mais }], rodape }. Cores: 'verde', 'ambar', 'vermelho', 'azul'.
  async function desenharQuadro(q) {
    const emp = await dadosEmpresa();
    const logo = await carregarImg(emp.logo);
    const W = 1080; const P = 64; const ESC = 2;
    const desenhar = (c, H) => {
      const f = (tam, peso = 400) => `${peso} ${tam}px ${FONTE}`;
      const txt = (t, x, y, { tam = 22, peso = 400, cor = COR.texto, alinhar = 'left', max } = {}) => {
        c.font = f(tam, peso); c.fillStyle = cor; c.textAlign = alinhar; c.textBaseline = 'alphabetic';
        let s2 = String(t ?? '');
        if (max) { while (s2.length > 1 && c.measureText(s2).width > max) s2 = s2.slice(0, -1); if (s2 !== String(t ?? '')) s2 = `${s2.trimEnd()}…`; }
        c.fillText(s2, x, y); return c.measureText(s2).width;
      };
      const ret = (x, y, w, h, r, cor, borda) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (cor) { c.fillStyle = cor; c.fill(); } if (borda) { c.strokeStyle = borda; c.lineWidth = 1.5; c.stroke(); } };
      const corDe = (k) => ({ verde: COR.verde, ambar: COR.ambar, vermelho: COR.vermelho, azul: COR.azul })[k] || COR.texto;
      c.fillStyle = COR.fundo; c.fillRect(0, 0, W, H); c.fillStyle = COR.azul; c.fillRect(0, 0, W, 10);
      let y = 64; let xNome = P;
      if (logo) { const h = 56; const w = Math.min(180, (logo.width / logo.height) * h); c.drawImage(logo, P, y - 6, w, h); xNome = P + w + 20; }
      const agora = new Date();
      txt(emp.nome_fantasia || emp.razao_social || '', xNome, y + 30, { tam: 24, peso: 700, max: W - xNome - 260 });
      txt(agora.toLocaleDateString('pt-BR'), W - P, y + 14, { tam: 22, cor: COR.fraco, alinhar: 'right' });
      txt(agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), W - P, y + 48, { tam: 32, peso: 700, alinhar: 'right' });
      y += 110;
      txt(q.titulo, P, y, { tam: 40, peso: 800, max: W - 2 * P }); y += 40;
      if (q.subtitulo) { txt(q.subtitulo, P, y, { tam: 22, cor: COR.fraco, max: W - 2 * P }); y += 20; }
      y += 26;
      const ns = q.numeros || [];
      if (ns.length) {
        const por = Math.min(3, ns.length); const gap = 18; const w = (W - 2 * P - gap * (por - 1)) / por; const h = 130;
        ns.forEach((n, i) => {
          const col = i % por; const lin = Math.floor(i / por); const x = P + col * (w + gap); const yy = y + lin * (h + gap);
          ret(x, yy, w, h, 16, COR.caixa, COR.borda);
          txt(String(n.rotulo).toUpperCase(), x + 20, yy + 36, { tam: 17, peso: 700, cor: COR.fraco, max: w - 40 });
          txt(n.valor, x + 20, yy + 86, { tam: 40, peso: 800, cor: corDe(n.cor), max: w - 40 });
          if (n.sub) txt(n.sub, x + 20, yy + 115, { tam: 18, cor: COR.fraco, max: w - 40 });
        });
        y += Math.ceil(ns.length / por) * (h + gap) + 14;
      }
      for (const sec of q.secoes || []) {
        if (!sec.linhas?.length) continue;
        txt(sec.titulo, P, y + 8, { tam: 26, peso: 800 }); y += 26;
        sec.linhas.forEach((l, i) => {
          const h = l.sub ? 70 : 50;
          if (i % 2 === 0) ret(P - 12, y, W - 2 * P + 24, h, 10, COR.caixa);
          const larguraDir = l.dir ? txt(l.dir, W - P, y + 33, { tam: 22, peso: 700, cor: corDe(l.cor), alinhar: 'right' }) : 0;
          txt(l.esq, P, y + 33, { tam: 22, peso: 600, max: W - 2 * P - larguraDir - 24 });
          if (l.sub) txt(l.sub, P, y + 59, { tam: 18, cor: COR.fraco, max: W - 2 * P });
          y += h;
        });
        if (sec.mais) { txt(sec.mais, P, y + 30, { tam: 19, cor: COR.fraco }); y += 36; }
        y += 26;
      }
      if (q.rodape) { txt(q.rodape, P, y + 10, { tam: 18, cor: COR.fraco, max: W - 2 * P }); y += 20; }
      return y + 50;
    };
    const medir = document.createElement('canvas'); medir.width = W; medir.height = 10;
    const H = Math.ceil(desenhar(medir.getContext('2d'), 10));
    const cv = document.createElement('canvas'); cv.width = W * ESC; cv.height = H * ESC;
    const c = cv.getContext('2d'); c.scale(ESC, ESC); desenhar(c, H);
    return cv;
  }

  // Abre a janela com a imagem do pedido, o texto (editável) e os botões.
  async function abrirImagemPedido(d, texto) { return abrirJanela(await desenharPedido(d), `pedido-${String(d.pedido).replace(/[^\w-]/g, '')}.png`, `📷 Imagem do pedido ${escH(d.pedido)}`, texto, `Pedido ${d.pedido}`); }
  async function abrirImagemQuadro(q, texto) { return abrirJanela(await desenharQuadro(q), `${q.arquivo || 'mesa'}.png`, `📷 ${escH(q.titulo)}`, texto, q.titulo); }
  async function abrirJanela(cv, nome, tituloHtml, texto, tituloShare) {
    const d = { pedido: tituloShare };
    const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
    const url = URL.createObjectURL(blob);
    const arquivo = new File([blob], nome, { type: 'image/png' });
    const podeCopiar = !!(window.isSecureContext && navigator.clipboard?.write && window.ClipboardItem);
    let podeCompartilhar = false;
    try { podeCompartilhar = !!navigator.canShare?.({ files: [arquivo] }); } catch { /* sem compartilhar */ }
    const fundo = document.createElement('div');
    fundo.className = 'modal-overlay pi-fundo';
    fundo.innerHTML = `<div class="painel modal-card vg-fat-img-card">
      <div style="display:flex; justify-content:space-between; align-items:center;"><h3 style="margin:0;">${tituloHtml}</h3><span style="cursor:pointer; font-size:18px;" data-fechar title="Fechar (Esc)">✕</span></div>
      <p class="vg-fat-img-dica">${podeCopiar ? '<b>Copiar</b> e colar (Ctrl+V) na conversa do WhatsApp Web ou do WhatsApp do computador' : '<b>Baixar</b> e anexar na conversa do WhatsApp (clipe » Fotos e vídeos)'}${podeCompartilhar ? ', ou <b>Compartilhar</b> e escolher o WhatsApp' : ''}.</p>
      <div class="vg-fat-img-prev"><img src="${url}" alt="${escH(tituloShare)}" /></div>
      <details class="vg-fat-msg"><summary>📝 Texto da mensagem <small>(dá para ajustar antes de copiar)</small></summary>
        <textarea id="piMsg" class="cte-entrada" rows="14" spellcheck="false">${escH(texto)}</textarea></details>
      <div style="display:flex; justify-content:flex-end; gap:8px; flex-wrap:wrap; margin-top:12px;">
        ${podeCompartilhar ? '<button type="button" class="btn btn-secundario" data-compartilhar style="width:auto;">📤 Compartilhar</button>' : ''}
        <a class="btn btn-secundario" style="width:auto;" href="${url}" download="${nome}">⬇ Baixar PNG</a>
        <button type="button" class="btn btn-secundario" data-copiar-texto style="width:auto;" title="Copia o resumo do pedido em texto, para colar no WhatsApp junto com a imagem">📝 Copiar texto</button>
        ${podeCopiar ? '<button type="button" class="btn btn-primario" data-copiar style="width:auto;">📋 Copiar imagem</button>' : ''}
      </div></div>`;
    document.body.appendChild(fundo);
    const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); fechar(); } };
    const fechar = () => { fundo.remove(); document.removeEventListener('keydown', tecla, true); setTimeout(() => URL.revokeObjectURL(url), 60000); };
    document.addEventListener('keydown', tecla, true);
    fundo.addEventListener('click', async (e) => {
      if (e.target === fundo || e.target.closest('[data-fechar]')) { fechar(); return; }
      if (e.target.closest('[data-copiar]')) {
        try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); mostrarAlerta('Imagem copiada. Cole (Ctrl+V) na conversa do WhatsApp.', { tipo: 'sucesso' }); }
        catch { mostrarAlerta('O navegador não deixou copiar a imagem. Use "Baixar PNG" e anexe na conversa.', { tipo: 'aviso' }); }
        return;
      }
      if (e.target.closest('[data-copiar-texto]')) {
        const ok = await copiarTexto(fundo.querySelector('#piMsg').value);
        if (ok) mostrarAlerta('Texto copiado. Cole (Ctrl+V) na conversa do WhatsApp.', { tipo: 'sucesso' });
        else { fundo.querySelector('.vg-fat-msg').open = true; fundo.querySelector('#piMsg').select(); mostrarAlerta('O navegador não deixou copiar. O texto está selecionado: use Ctrl+C.', { tipo: 'aviso' }); }
        return;
      }
      if (e.target.closest('[data-compartilhar]')) {
        const t = fundo.querySelector('#piMsg').value;
        try { await navigator.share({ files: [arquivo], title: d.pedido, text: t }); }
        catch (err) { if (err?.name !== 'AbortError') { try { await navigator.share({ files: [arquivo], title: d.pedido }); } catch { /* cancelou */ } } }
      }
    });
    return fundo;
  }

  window.nexoImagemPedido = { abrir: abrirImagemPedido, desenhar: desenharPedido, quadro: abrirImagemQuadro, desenharQuadro };
})();
