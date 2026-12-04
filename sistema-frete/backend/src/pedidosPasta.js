// Pasta das planilhas da tela Pedidos: o servidor olha a pasta configurada de tempos em tempos e carrega sozinho cada
// planilha nova ou alterada (Timeline de pedidos do ERP, Acompanhamento da Separação e Dados de Expedição do WMS, ou qualquer
// planilha com as colunas do WMS), do mesmo jeito do botão "Carregar planilhas". Só lê a pasta: não move nem apaga arquivos.
// O arquivo é lembrado pela data de alteração e pelo tamanho (salvar por cima com o mesmo nome vale como novo).
const fs = require('fs');
const path = require('path');
const cron = require('node-cron');
const pool = require('./db');
const { registrar } = require('./auditoria');

let rodando = false;
// Andamento da leitura da pasta (para a barra da janela): arquivo i de n, etapa e linhas feitas do arquivo.
let andamento = { rodando: false };
const andar = (x) => { andamento = { ...andamento, ...x, em: Date.now() }; };
const EXT = /\.(xlsx|xls|csv|pdf)$/i;

async function config() {
  const { rows: [c] } = await pool.query(`SELECT ativo, caminho, intervalo_min, to_char(ultima_em, 'YYYY-MM-DD HH24:MI') AS ultima_em, ultima_status, ultima_mensagem, arquivos
    FROM pedidos_pasta WHERE id = 1`);
  const r = c || { ativo: false, caminho: null, intervalo_min: 10, arquivos: {} };
  r.vigiando = !!(vigiaCaminho && r.caminho && vigiaCaminho === r.caminho);
  // Atualização automática do Excel (ferramentas/atualizar-planilha-excel.ps1): a última linha do log que ela grava na pasta.
  try {
    const t = r.caminho ? fs.readFileSync(path.join(r.caminho, 'atualizacao-planilha.log'), 'utf8').trim().split(/\r?\n/) : [];
    r.excel_ultima = t.length ? t[t.length - 1].replace(/^\uFEFF/, '').slice(0, 300) : null;
  } catch { r.excel_ultima = null; }
  return r;
}
async function salvarConfig(b, usuario) {
  const caminho = String(b.caminho || '').trim() || null;
  const ativo = !!b.ativo;
  if (ativo && !caminho) throw Object.assign(new Error('Informe a pasta.'), { status: 400 });
  if (caminho && !path.isAbsolute(caminho)) throw Object.assign(new Error('Informe o caminho completo da pasta no servidor (ex.: C:\\Planilhas\\Pedidos ou \\\\servidor\\compartilhada\\Pedidos).'), { status: 400 });
  const intervalo = Math.min(240, Math.max(2, Number(b.intervalo_min) || 10));
  await pool.query(`UPDATE pedidos_pasta SET ativo = $1, caminho = $2, intervalo_min = $3, usuario_nome = $4,
      arquivos = CASE WHEN caminho IS DISTINCT FROM $2 THEN '{}'::jsonb ELSE arquivos END WHERE id = 1`, [ativo, caminho, intervalo, usuario?.nome || null]);
  religarVigia().catch(() => {});
  return config();
}

// Arquivos da pasta (sem subpastas): planilhas, sem os temporários do Excel (~$...) e sem os que ainda estão sendo gravados
// (alterados há menos de 20 segundos; ficam para a próxima vez).
function listar(pasta) {
  if (!fs.existsSync(pasta)) throw new Error(`Pasta não encontrada no servidor: ${pasta}`);
  return fs.readdirSync(pasta, { withFileTypes: true })
    .filter((d) => d.isFile() && EXT.test(d.name) && !d.name.startsWith('~$'))
    .map((d) => { const st = fs.statSync(path.join(pasta, d.name)); return { nome: d.name, chave: `${Math.floor(st.mtimeMs)}:${st.size}`, recente: Date.now() - st.mtimeMs < 20000 }; });
}

// Uma planilha: reconhece pelos títulos e carrega (mesma regra do POST /api/pedidos/planilhas).
async function processar(buffer, nome, usuario, aoAndar = null, { forcar = false } = {}) {
  const wms = require('./pedidosWms');
  const r = { arquivo: nome };
  // PDF: e-mail de liberação do comercial impresso em PDF (Liberação comercial dos pedidos listados nele).
  if (/\.pdf$/i.test(nome) || (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46)) {
    if (aoAndar) aoAndar({ etapa: 'E-mail de liberação comercial (PDF)', feitas: 0, total: 0 });
    const l = await require('./liberacaoComercial').importarPdf(buffer, usuario || { nome: 'Pasta das planilhas (automático)' }, nome);
    r.lib = { pedidos: l.pedidos, gravados: l.gravados, novas: l.novas_liberacoes, data: l.data };
    registrar({ usuarioId: usuario?.id || null, usuarioNome: usuario?.nome || 'Pasta das planilhas (automático)', acao: 'liberacao_comercial', detalhes: `Tela Pedidos: e-mail de liberação ${nome}: ${l.pedidos} pedido(s)${l.novas_liberacoes ? `, ${l.novas_liberacoes} liberado(s) de novo` : ''}` });
    return r;
  }
  // Itens dos pedidos (Pedido grupo por referência: Nr. pedido + Cód. produto + Qt. pedida): só para a tela Pedidos por referência (411),
  // não passa pela Timeline nem pelo WMS.
  const itensRef = require('./pedidosReferencia');
  if (itensRef.tipo(buffer)) {
    if (aoAndar) aoAndar({ etapa: 'Itens dos pedidos (por referência): gravando', feitas: 0, total: 0 });
    r.itens = await itensRef.importar(buffer, nome, usuario);
    registrar({ usuarioId: usuario?.id || null, usuarioNome: usuario?.nome || 'Pasta das planilhas (automático)', acao: 'importar_itens_pedidos', detalhes: `Pedidos por referência: planilha ${nome}: ${r.itens.pedidos} pedido(s), ${r.itens.itens} item(ns)` });
    return r;
  }
  const tipo = wms.tipoDaPlanilha(buffer);
  if (!tipo.erp && !tipo.wms) throw new Error('Não reconheci a planilha: precisa da coluna NR_PEDIDO (Timeline de pedidos do ERP) ou de Número Pedido/Cargas com colunas do WMS (Situação Wms, Data Inicial, Usuário, Separador...).');
  // Pedidos com pagamento antecipado (coluna PRAZO): vão para a tela Antecipados (409). A planilha só de antecipados (sem a
  // DT_PEDIDO_LIBERADO da Timeline) não passa pela importação da Timeline.
  const ant = require('./antecipados');
  const tAnt = ant.tipo(buffer);
  if (tAnt.tem) {
    if (aoAndar) aoAndar({ etapa: 'Antecipados: lendo e gravando', feitas: 0, total: 0 });
    r.ant = await ant.importar(buffer);
    await ant.registrarLeitura(buffer, nome, r.ant.antecipados);
    if (r.ant.antecipados) registrar({ usuarioId: usuario?.id || null, usuarioNome: usuario?.nome || 'Pasta das planilhas (automático)', acao: 'importar_antecipados', detalhes: `Antecipados: planilha ${nome}: ${r.ant.antecipados} pedido(s), ${r.ant.novos} novo(s)` });
  }
  // Timeline sem a coluna do prazo: fica anotado para a tela Antecipados explicar por que não vem nada.
  if (tipo.erp && !tAnt.tem) await ant.registrarLeitura(buffer, nome, 0);
  if (tipo.erp && !tAnt.so) {
    if (aoAndar) aoAndar({ etapa: 'Timeline do ERP: lendo', feitas: 0, total: 0 });
    const e = await require('./importacaoErp').importarBuffer(buffer, usuario?.id || null, aoAndar ? (feitas, total, etapa) => aoAndar({ etapa: etapa ? `Timeline do ERP: ${etapa}` : 'Timeline do ERP: gravando os pedidos que mudaram', feitas, total }) : null, { forcar });
    r.erp = { total: e.total, criados: e.criados, atualizados: e.atualizados, aguardando: e.aguardando, sem_mudanca: e.sem_mudanca, erros: (e.erros || []).length };
    registrar({ usuarioId: usuario?.id || null, usuarioNome: usuario?.nome || 'Pasta das planilhas (automático)', acao: 'importar_erp', detalhes: `Tela Pedidos: planilha do ERP ${nome}: ${e.criados} criados, ${e.atualizados} atualizados` });
  }
  if (tipo.wms) {
    if (aoAndar) aoAndar({ etapa: 'WMS: lendo e gravando', feitas: 0, total: 0 });
    r.wms = await wms.importar(buffer);
    registrar({ usuarioId: usuario?.id || null, usuarioNome: usuario?.nome || 'Pasta das planilhas (automático)', acao: 'importar_wms', detalhes: `Tela Pedidos: planilha do WMS ${nome}: ${r.wms.pedidos} pedido(s)` });
  }
  return r;
}
const resumo = (r) => (r.erro ? `${r.arquivo}: ${r.erro}` : `${r.arquivo}: ${[r.lib ? `liberação comercial de ${String(r.lib.data || '').slice(0, 16)}: ${r.lib.pedidos} pedido(s)${r.lib.novas ? `, ${r.lib.novas} liberado(s) de novo` : ''}` : '', r.erp ? `ERP ${r.erp.total} linha(s): ${r.erp.criados} criados, ${r.erp.atualizados} atualizados${r.erp.aguardando ? `, ${r.erp.aguardando} aguardando a nota` : ''}${r.erp.sem_mudanca ? `, ${r.erp.sem_mudanca} sem mudança` : ''}` : '', r.wms ? `WMS ${r.wms.pedidos} pedidos` : '', r.ant ? `antecipados: ${r.ant.antecipados} pedido(s)${r.ant.novos ? `, ${r.ant.novos} novo(s)` : ''}` : '', r.itens ? `itens por referência: ${r.itens.pedidos} pedido(s), ${r.itens.itens} item(ns)` : ''].filter(Boolean).join(' · ')}`);

// Olha a pasta e carrega o que mudou. todos = carrega tudo de novo (botão "Carregar tudo agora").
async function verificar({ manual = false, todos = false } = {}) {
  if (rodando) return { ocupado: true };
  const c = await config();
  if (!manual && !c.ativo) return { desligado: true };
  if (!c.caminho) throw Object.assign(new Error('Configure a pasta primeiro.'), { status: 400 });
  rodando = true;
  andamento = { rodando: true, inicio: Date.now(), i: 0, n: 0, arquivo: null, etapa: 'Lendo a pasta', feitas: 0, total: 0 };
  const vistos = { ...(c.arquivos || {}) };
  const resultados = [];
  try {
    const arquivos = listar(c.caminho);
    // A Timeline do ERP primeiro (cria os pedidos), depois as do WMS.
    const lista = arquivos.filter((a) => todos || vistos[a.nome] !== a.chave).filter((a) => !a.recente)
      .sort((a, b) => Number(!/timeline|pedido/i.test(a.nome) || /\.pdf$/i.test(a.nome)) - Number(!/timeline|pedido/i.test(b.nome) || /\.pdf$/i.test(b.nome)));
    andar({ n: lista.length });
    for (const [i, a] of lista.entries()) {
      andar({ i: i + 1, arquivo: a.nome, etapa: 'Abrindo', feitas: 0, total: 0 });
      let r;
      try { r = await processar(fs.readFileSync(path.join(c.caminho, a.nome)), a.nome, null, andar, { forcar: todos }); } catch (e) { r = { arquivo: a.nome, erro: e.message }; }
      resultados.push(r); vistos[a.nome] = a.chave;
    }
    // Esquece os que saíram da pasta.
    Object.keys(vistos).forEach((n) => { if (!arquivos.some((a) => a.nome === n)) delete vistos[n]; });
    const msg = resultados.length ? resultados.map(resumo).join(' | ') : `Nada novo na pasta (${arquivos.length} planilha(s) já carregada(s)).`;
    await pool.query(`UPDATE pedidos_pasta SET ultima_em = NOW(), ultima_status = $1, ultima_mensagem = $2, arquivos = $3 WHERE id = 1`,
      [resultados.some((r) => r.erro) ? 'erro' : 'ok', msg.slice(0, 2000), JSON.stringify(vistos)]);
    return { resultados, mensagem: msg };
  } catch (e) {
    await pool.query(`UPDATE pedidos_pasta SET ultima_em = NOW(), ultima_status = 'erro', ultima_mensagem = $1 WHERE id = 1`, [e.message.slice(0, 2000)]);
    throw Object.assign(e, { status: e.status || 400 });
  } finally { rodando = false; andamento = { rodando: false }; }
}

// A cada minuto vê se já passou o intervalo desde a última verificação.
// Vigia a pasta: quando uma planilha é salva (ou chega um PDF), carrega logo, sem esperar o intervalo. Espera o arquivo parar de
// ser gravado (o Excel grava em partes; listar() só pega o que não muda há 20 s). Pasta de rede pode não avisar: o intervalo
// continua como garantia.
let vigia = null; let vigiaCaminho = null; let tVigia = null;
const ESPERA_VIGIA_MS = 25000;
function vigiar(caminho) {
  if (vigiaCaminho === caminho && vigia) return;
  if (vigia) { try { vigia.close(); } catch { /* já fechado */ } vigia = null; vigiaCaminho = null; }
  if (!caminho || !fs.existsSync(caminho)) return;
  try {
    vigia = fs.watch(caminho, { persistent: false }, (evento, nome) => {
      // O Excel salva por arquivos temporários sem extensão e renomeia no fim: qualquer mudança na pasta (menos o arquivo de trava
      // ~$ e o log) agenda a leitura; verificar() só carrega o que mudou de fato.
      if (nome && (String(nome).startsWith('~$') || /\.log$/i.test(String(nome)))) return;
      clearTimeout(tVigia);
      tVigia = setTimeout(function carregar() {
        if (rodando) { tVigia = setTimeout(carregar, 10000); return; }
        verificar({ salva: true }).then((r) => { if (r?.resultados?.length) console.log('[pasta das planilhas de pedidos] planilha salva, carregada:', r.mensagem); })
          .catch((e) => console.error('[pasta das planilhas de pedidos]', e.message));
      }, ESPERA_VIGIA_MS);
    });
    vigia.on('error', () => { try { vigia.close(); } catch { /* já fechado */ } vigia = null; vigiaCaminho = null; });
    vigiaCaminho = caminho;
  } catch (e) { console.error('[pasta das planilhas de pedidos] não consegui vigiar a pasta:', e.message); vigia = null; vigiaCaminho = null; }
}
async function religarVigia() {
  const { rows: [c] } = await pool.query('SELECT ativo, caminho FROM pedidos_pasta WHERE id = 1').catch(() => ({ rows: [] }));
  vigiar(c?.ativo ? c.caminho : null);
}

function agendar() {
  religarVigia().catch(() => {});
  cron.schedule('* * * * *', async () => {
    try {
      await religarVigia();
      const { rows: [c] } = await pool.query(`SELECT ativo, caminho FROM pedidos_pasta WHERE id = 1 AND ativo AND caminho IS NOT NULL
          AND (ultima_em IS NULL OR ultima_em <= NOW() - make_interval(mins => intervalo_min))`);
      if (c) await verificar();
    } catch (e) { console.error('[pasta das planilhas de pedidos]', e.message); }
  });
}

module.exports = { config, salvarConfig, verificar, processar, listar, agendar, vigiar, religarVigia, andamento: () => andamento, vigiando: () => vigiaCaminho };
