// Ligação direta com o banco do ERP (SQL Server do Alterdata): o botão "Atualizar do ERP" da tela Pedidos lê as mesmas visões que o
// Excel lia pelas conexões (.odc), como vw_IMPO_TIMELINE_PEDIDO e PEDIDO_ANTECIPACAO, monta a mesma tabela da planilha e passa por
// pedidosPasta.processar() — o mesmo caminho de "Carregar planilhas" (Timeline, Antecipados, itens por referência, WMS). Assim não
// precisa abrir o Excel nem exportar a planilha.
// SÓ LEITURA: o único comando enviado ao banco é SELECT nas visões cadastradas (nome validado: letras, números e _), dentro de uma
// transação sempre desfeita no fim (consultarSomenteLeitura). Use um usuário do
// SQL Server só de leitura, liberado nessas visões. A senha fica criptografada (como a do WMS).
const XLSX = require('xlsx');
const cron = require('node-cron');
const pool = require('./db');
const { criptografar, descriptografar } = require('./rastreioLonngren');
const { registrar } = require('./auditoria');

const NOME_OK = /^[A-Za-z0-9_]{1,128}$/;
const falha = (msg, status = 400) => Object.assign(new Error(msg), { status });

let rodando = false;
let andamento = { rodando: false };
const andar = (x) => { andamento = { ...andamento, ...x, em: Date.now() }; };

// Visão "dbo.vw_X", "[dbo].[vw_X]", "IMPORIENTE.dbo.vw_X" ou só "vw_X" → { esquema, visao }.
function lerVisao(t) {
  const partes = String(t || '').replace(/["[\]]/g, '').trim().split('.').filter(Boolean);
  const visao = partes.pop(); const esquema = partes.pop() || 'dbo';
  if (!visao || !NOME_OK.test(visao) || !NOME_OK.test(esquema)) return null;
  return { esquema, visao };
}
const nomeVisao = (v) => `${v.esquema}.${v.visao}`;

// Servidor "SERVERALTERDATA\ALTERDATA" (instância nomeada) ou "10.0.0.5,1433" (porta).
function lerServidor(t) {
  const s = String(t || '').trim();
  const m = s.match(/^([^\\,]+)(?:\\([^,]+))?(?:,(\d+))?$/);
  if (!m) return null;
  return { host: m[1].trim(), instancia: m[2] ? m[2].trim() : null, porta: m[3] ? Number(m[3]) : null };
}

async function lerConfig() {
  const { rows: [c] } = await pool.query('SELECT * FROM erp_banco WHERE id = 1');
  return c || {};
}
async function config() {
  const c = await lerConfig();
  return { servidor: c.servidor || '', banco: c.banco || '', usuario: c.usuario || '', tem_senha: !!c.senha, visoes: c.visoes || [], ativo: !!c.ativo,
    intervalo_min: c.intervalo_min ?? 30, hora_inicio: c.hora_inicio ?? 7, hora_fim: c.hora_fim ?? 19, configurado: !!(c.servidor && c.banco && c.usuario && c.senha && (c.visoes || []).length),
    ultima_em: c.ultima_em, ultima_status: c.ultima_status, ultima_mensagem: c.ultima_mensagem, ultima_por: c.ultima_por };
}
async function salvarConfig(b) {
  const visoes = (Array.isArray(b.visoes) ? b.visoes : String(b.visoes || '').split(/[\n,;]+/)).map((x) => String(x || '').trim()).filter(Boolean);
  const erradas = visoes.filter((x) => !lerVisao(x));
  if (erradas.length) throw falha(`Nome de visão inválido: ${erradas.join(', ')} (só letras, números e _; ex.: dbo.vw_IMPO_TIMELINE_PEDIDO).`);
  if (b.servidor && !lerServidor(b.servidor)) throw falha('Servidor inválido (ex.: SERVERALTERDATA\\ALTERDATA ou 10.0.0.5,1433).');
  if (b.banco && !NOME_OK.test(String(b.banco).trim())) throw falha('Nome do banco inválido (ex.: IMPORIENTE).');
  const n = (v, min, max, pad) => { const x = Number(v); return Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : pad; };
  const senha = b.senha ? criptografar(String(b.senha)) : null;
  await pool.query(`INSERT INTO erp_banco (id) VALUES (1) ON CONFLICT (id) DO NOTHING`);
  await pool.query(`UPDATE erp_banco SET servidor = $1, banco = $2, usuario = $3, senha = COALESCE($4, senha), visoes = $5::jsonb, ativo = $6,
      intervalo_min = $7, hora_inicio = $8, hora_fim = $9 WHERE id = 1`,
  [String(b.servidor || '').trim() || null, String(b.banco || '').trim() || null, String(b.usuario || '').trim() || null, senha,
    JSON.stringify([...new Set(visoes.map((x) => nomeVisao(lerVisao(x))))]), !!b.ativo, n(b.intervalo_min, 10, 720, 30), n(b.hora_inicio, 0, 23, 7), n(b.hora_fim, 1, 24, 19)]);
  return config();
}

// Conexão (mssql/tedious). readOnlyIntent pede ao SQL Server uma sessão só de leitura (onde o servidor aceita).
function opcoesConexao(c) {
  const s = lerServidor(c.servidor);
  if (!s || !c.banco || !c.usuario || !c.senha) throw falha('Preencha servidor, banco, usuário e senha da ligação com o ERP.');
  return { server: s.host, ...(s.porta ? { port: s.porta } : {}), database: c.banco, user: c.usuario, password: descriptografar(c.senha),
    connectionTimeout: 20000, requestTimeout: 300000, pool: { max: 1, min: 0, idleTimeoutMillis: 5000 },
    options: { ...(s.instancia && !s.porta ? { instanceName: s.instancia } : {}), encrypt: false, trustServerCertificate: true, readOnlyIntent: true, useUTC: true } };
}
// Trava de só leitura: (1) só passa comando que é um SELECT simples (sem ; nem outro comando junto); (2) tudo roda dentro de uma
// transação que é SEMPRE desfeita (ROLLBACK) no fim, dê certo ou errado. Assim, mesmo entrando com o sa, nada do que acontecer
// nessa conexão fica gravado no banco do Alterdata. E nada que se apaga no Nexofrete é mandado ao ERP: não existe esse caminho.
const SO_SELECT = /^SELECT (TOP \d+ )?\* FROM \[[A-Za-z0-9_]{1,128}\]\.\[[A-Za-z0-9_]{1,128}\]$/;
async function consultarSomenteLeitura(sql, opcoes, selects) {
  for (const q of selects) if (!SO_SELECT.test(q)) throw falha('Comando recusado: a ligação com o ERP só faz leitura (SELECT).', 500);
  const conexao = new sql.ConnectionPool(opcoes);
  await conexao.connect();
  const tx = new sql.Transaction(conexao);
  try {
    await tx.begin();
    const saida = [];
    for (const q of selects) saida.push((await new sql.Request(tx).query(q)).recordset || []);
    return saida;
  } finally {
    await tx.rollback().catch(() => {});
    await conexao.close().catch(() => {});
  }
}
// Driver trocável nos testes: abre, roda cada SELECT (com a trava acima) e fecha.
const driver = {
  async consultar(c, selects) {
    let sql;
    try { sql = require('mssql'); } catch (e) {
      throw falha('Falta instalar o componente do SQL Server no servidor do Nexofrete: na pasta sistema-frete\\backend, rode "npm install" (ou o instalar.bat) e reinicie o sistema.', 500);
    }
    return consultarSomenteLeitura(sql, opcoesConexao(c), selects);
  },
};

// Datas do banco (com useUTC o relógio do SQL vem nos campos UTC) viram texto "dd/mm/aaaa hh:mm:ss", que as leituras da planilha
// já entendem, sem depender do fuso do servidor do Nexofrete.
const dois = (n) => String(n).padStart(2, '0');
const textoData = (d) => `${dois(d.getUTCDate())}/${dois(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${dois(d.getUTCHours())}:${dois(d.getUTCMinutes())}:${dois(d.getUTCSeconds())}`;
function paraPlanilha(linhas) {
  const ls = linhas.map((l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v instanceof Date ? (isNaN(v) ? null : textoData(v)) : Buffer.isBuffer(v) ? null : v])));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ls), 'Dados');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}
// Que tipo de planilha a visão vira (para o teste e para a ordem: a Timeline primeiro, porque cria os pedidos).
function tipoDa(buffer) {
  const t = require('./pedidosWms').tipoDaPlanilha(buffer); const a = require('./antecipados').tipo(buffer);
  if (require('./pedidosReferencia').tipo(buffer)) return 'Itens dos pedidos (por referência)';
  return [t.erp && !a.so ? 'Timeline de pedidos (tela Pedidos)' : '', a.tem ? 'Antecipados' : '', t.wms ? 'Planilha do WMS' : ''].filter(Boolean).join(' + ') || null;
}

// Teste: as 3 primeiras linhas de cada visão, as colunas e o tipo reconhecido. Não grava nada.
async function testar(dados = null) {
  const c = { ...(await lerConfig()) };
  if (dados) {
    ['servidor', 'banco', 'usuario'].forEach((k) => { if (dados[k] != null) c[k] = String(dados[k]).trim(); });
    if (dados.senha) c.senha = criptografar(String(dados.senha));
    if (dados.visoes) c.visoes = (Array.isArray(dados.visoes) ? dados.visoes : String(dados.visoes).split(/[\n,;]+/)).map((x) => x.trim()).filter(Boolean);
  }
  const vs = (c.visoes || []).map(lerVisao);
  if (!vs.length || vs.some((v) => !v)) throw falha('Informe ao menos uma visão válida (ex.: dbo.vw_IMPO_TIMELINE_PEDIDO).');
  const t0 = Date.now();
  let rs;
  try { rs = await driver.consultar(c, vs.map((v) => `SELECT TOP 3 * FROM [${v.esquema}].[${v.visao}]`)); } catch (e) { throw falha(`Não consegui ler do banco do ERP: ${e.message}`, 502); }
  return { ok: true, ms: Date.now() - t0, visoes: vs.map((v, i) => ({ visao: nomeVisao(v), colunas: Object.keys(rs[i][0] || {}), linhas_teste: rs[i].length, tipo: rs[i].length ? tipoDa(paraPlanilha(rs[i])) : null })) };
}

// Atualizar: lê cada visão inteira (como o Excel) e carrega pelo mesmo caminho das planilhas. Uma de cada vez.
async function atualizar({ usuario = null, origem = 'botão' } = {}) {
  if (rodando) return { ocupado: true };
  const c = await lerConfig();
  const vs = (c.visoes || []).map(lerVisao).filter(Boolean);
  if (!vs.length) throw falha('Cadastre as visões do ERP em ⋯ Mais › Ligação com o ERP (banco).');
  rodando = true;
  andamento = { rodando: true, inicio: Date.now(), i: 0, n: vs.length, arquivo: null, etapa: 'Conectando ao banco do ERP', feitas: 0, total: 0 };
  const resultados = [];
  try {
    // Timeline (cria os pedidos) primeiro.
    const ordem = [...vs].sort((a, b) => Number(!/TIMELINE/i.test(a.visao)) - Number(!/TIMELINE/i.test(b.visao)));
    for (const [i, v] of ordem.entries()) {
      const nome = `ERP ${nomeVisao(v)}`;
      andar({ i: i + 1, arquivo: nomeVisao(v), etapa: 'Lendo do banco do ERP', feitas: 0, total: 0 });
      try {
        const [linhas] = await driver.consultar(c, [`SELECT * FROM [${v.esquema}].[${v.visao}]`]);
        andar({ etapa: `${linhas.length} linha(s) lidas; carregando` });
        const r = await require('./pedidosPasta').processar(paraPlanilha(linhas), nome, usuario, andar);
        resultados.push({ ...r, arquivo: nome, linhas: linhas.length });
      } catch (e) { resultados.push({ arquivo: nome, erro: e.message }); }
    }
    const msg = resultados.map((r) => (r.erro ? `${r.arquivo}: ${r.erro}` : `${r.arquivo}: ${r.linhas} linha(s)${r.erp ? ` · ${r.erp.atualizados} atualizados${r.erp.aguardando ? `, ${r.erp.aguardando} aguardando a nota` : ''}${r.erp.sem_mudanca ? `, ${r.erp.sem_mudanca} sem mudança` : ''}${r.erp.erros ? `, ${r.erp.erros} erro(s)` : ''}` : ''}${r.ant ? ` · antecipados: ${r.ant.antecipados}${r.ant.novos ? ` (${r.ant.novos} novos)` : ''}` : ''}${r.itens ? ` · itens: ${r.itens.pedidos} pedido(s)` : ''}${r.wms ? ` · WMS ${r.wms.pedidos} pedido(s)` : ''}`)).join(' | ');
    const por = usuario?.nome || `automático (${origem})`;
    await pool.query(`UPDATE erp_banco SET ultima_em = NOW(), ultima_status = $1, ultima_mensagem = $2, ultima_por = $3 WHERE id = 1`,
      [resultados.some((r) => r.erro) ? 'erro' : 'ok', msg.slice(0, 2000), por]);
    registrar({ usuarioId: usuario?.id || null, usuarioNome: por, acao: 'atualizar_erp_banco', detalhes: `Atualizar do ERP (banco): ${msg}`.slice(0, 1000) });
    return { resultados, mensagem: msg };
  } finally { rodando = false; andamento = { rodando: false }; }
}

// Automático (opcional): no horário configurado, a cada intervalo.
function agendar() {
  cron.schedule('* * * * *', async () => {
    try {
      const { rows: [c] } = await pool.query(`SELECT 1 FROM erp_banco WHERE id = 1 AND ativo AND servidor IS NOT NULL AND senha IS NOT NULL
          AND EXTRACT(HOUR FROM NOW() AT TIME ZONE 'America/Sao_Paulo') >= hora_inicio AND EXTRACT(HOUR FROM NOW() AT TIME ZONE 'America/Sao_Paulo') < hora_fim
          AND (ultima_em IS NULL OR ultima_em <= NOW() - make_interval(mins => intervalo_min))`);
      if (c && !rodando) await atualizar({ origem: 'agendado' });
    } catch (e) { console.error('[ERP banco]', e.message); }
  });
}

module.exports = { consultarSomenteLeitura, config, salvarConfig, testar, atualizar, agendar, andamento: () => andamento, lerVisao, lerServidor, paraPlanilha, opcoesConexao, driver };
