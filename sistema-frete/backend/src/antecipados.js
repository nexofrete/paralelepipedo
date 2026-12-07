// Antecipados (tela 409, Faturamento): pedidos com pagamento ANTECIPADO para o financeiro cobrar do cliente antes de faturar.
// Os dados vêm da planilha do ERP com o PRAZO (a própria Timeline de pedidos, se tiver as colunas, ou o relatório de antecipados:
// NR_PEDIDO, CNPJ, NM_CLIENTE, NM_CURTO, ESTATUS_PEDIDO, DT_PEDIDO, VL_IPI, VL_ST, VL_ST_INTERNA, TOTAL_PRODUTOS, TOTAL_PEDIDO,
// CdChamada e NmCurto = o vendedor, NmPreco = a tabela de preço, PRAZO), pelo Carregar planilhas ou pela Pasta das planilhas.
// Da planilha só de antecipados (sem DT_PEDIDO_LIBERADO) entram todos os pedidos: os com PRAZO contendo "ANTECIP" em a_cobrar e os
// a prazo em a_prazo (parte da nota pode ser cobrada antes: valor_cobrar). Da Timeline com PRAZO, só os antecipados.
// A cobrança de cada um: a_cobrar → enviado (ao financeiro) → pago, ou nao_cobrar; o e-mail para o financeiro marca como enviado.
const pool = require('./db');

const falha = (msg, status = 400) => Object.assign(new Error(msg), { status });
const semAcento = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const texto = (v) => { if (v == null) return null; if (v instanceof Date) return null; const t = String(v).trim(); return t || null; };
const COBRANCAS = ['a_cobrar', 'enviado', 'pago', 'nao_cobrar', 'a_prazo'];

// Colunas (pelo nome sem acento): campo → nomes aceitos.
const COLUNAS = {
  numero_pedido: ['nr pedido'], cnpj: ['cnpj', 'cdcpf cgc', 'cpf cnpj'], cliente: ['nm cliente'], nome_curto: ['nm curto'], estatus: ['estatus pedido'],
  data_pedido: ['dt pedido', 'dt pedido liberado', 'data pedido', 'dt emissao pedido'],
  vl_ipi: ['vl ipi', 'valor ipi', 'ipi', 'vl total ipi', 'total ipi'],
  vl_st: ['vl st', 'valor st', 'vl icms st', 'icms st', 'vl subst trib', 'vl icms subst', 'vl icmsst', 'total st', 'vl total st'],
  vl_st_interna: ['vl st interna', 'valor st interna', 'st interna', 'vl icms st interna'],
  total_produtos: ['total produtos', 'vl total produtos', 'vl produtos', 'valor produtos', 'total produto', 'vl mercadoria', 'vl mercadorias', 'total mercadoria', 'total mercadorias', 'vl total mercadoria', 'vl total itens', 'total itens'],
  total_pedido: ['total pedido', 'vl total pedido', 'vl pedido', 'valor pedido', 'valor total pedido', 'valor total', 'vl total', 'total geral', 'vl total geral', 'vl liquido', 'valor liquido', 'vldocumento', 'vl documento'],
  vendedor_codigo: ['cdchamada', 'cd vendedor', 'cod vendedor', 'codigo vendedor', 'cdvendedor', 'cd representante'],
  vendedor: ['nmcurto', 'nm vendedor', 'vendedor', 'nome vendedor', 'ds vendedor', 'nmvendedor', 'nm representante', 'representante'],
  tabela_preco: ['nmpreco', 'tabela preco', 'tabela de preco', 'nm tabela', 'nm tabela preco', 'ds tabela preco', 'tabela', 'cd tabela preco', 'cdpreco'],
  prazo: ['prazo', 'nm prazo', 'ds prazo', 'prazo pagamento', 'condicao pagamento', 'condicao de pagamento', 'cond pagamento', 'cond pagto', 'nm condicao', 'ds condicao',
    'nm condicao pagamento', 'ds condicao pagamento', 'condicao', 'forma pagamento', 'forma de pagamento', 'nm forma pagamento', 'nmcondicao', 'nmprazo'],
};
const PRAZO = new Set(COLUNAS.prazo);
const OPCIONAIS = [['cnpj', 'CNPJ'], ['vendedor', 'Vendedor'], ['vendedor_codigo', 'Código do vendedor'], ['tabela_preco', 'Tabela de preço'], ['total_produtos', 'Total dos produtos'],
  ['vl_ipi', 'IPI'], ['vl_st', 'ST'], ['vl_st_interna', 'ST interna'], ['total_pedido', 'Total do pedido']];
// Pagamento antecipado: "ANTECIPADO", "PAGTO ANTECIP.", "ANTEC" etc.
const EH_ANTECIPADO = /ANTEC/i;

const tabela = (buffer, max) => require('./pedidosWms').lerTabela(buffer, max);
// É uma planilha com antecipados? (tem o pedido e o PRAZO). so: só de antecipados (sem a liberação da Timeline).
function tipo(buffer) {
  let cab = [];
  try { cab = tabela(buffer, 2).cab.map(semAcento); } catch { return { tem: false, so: false }; }
  const tem = cab.includes('nr pedido') && cab.some((h) => PRAZO.has(h));
  return { tem, so: tem && !cab.includes('dt pedido liberado') };
}

const dia = (v) => {
  if (v instanceof Date && !isNaN(v)) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
  const d = require('./pedidosWms').dataHora(v); return d ? d.slice(0, 10) : null;
};
function lerPlanilha(buffer) { return lerTudo(buffer).antecipados; }
// todos: os pedidos da planilha com o prazo que tiverem (antecipado = true/false); antecipados: só os ANTECIPADO.
function lerTudo(buffer) {
  const { cab, linhas } = tabela(buffer);
  const col = {};
  Object.entries(COLUNAS).forEach(([campo, nomes]) => { col[campo] = cab.find((h) => nomes.includes(semAcento(h))); });
  if (!col.numero_pedido || !col.prazo) throw falha('A planilha não tem as colunas NR_PEDIDO e PRAZO (a condição de pagamento).');
  // Valores em centavos (o Excel guarda 4700.280000000001).
  const num = (v) => { const n = require('./pedidosWms').numeroBr(v); return n == null ? null : Math.round(n * 100) / 100; };
  const out = new Map(); const prazos = new Map();
  for (const l of linhas) {
    const v = (c) => (col[c] ? l[col[c]] : null);
    const pedido = String(texto(v('numero_pedido')) || '').replace(/\.0+$/, '');
    if (pedido && /^\d/.test(pedido)) prazos.set(pedido, texto(v('prazo')) || '');
    if (!pedido || !/^\d/.test(pedido)) continue;
    out.set(pedido, {
      antecipado: EH_ANTECIPADO.test(String(v('prazo') || '')),
      numero_pedido: pedido, cnpj: String(texto(v('cnpj')) || '').replace(/\D/g, '') || null, cliente: texto(v('cliente')), nome_curto: texto(v('nome_curto')),
      estatus: (texto(v('estatus')) || '').toUpperCase() || null, data_pedido: dia(v('data_pedido')),
      vl_ipi: num(v('vl_ipi')), vl_st: num(v('vl_st')), vl_st_interna: num(v('vl_st_interna')), total_produtos: num(v('total_produtos')), total_pedido: num(v('total_pedido')),
      vendedor_codigo: texto(v('vendedor_codigo')), vendedor: texto(v('vendedor')), tabela_preco: texto(v('tabela_preco')), prazo: texto(v('prazo')),
    });
  }
  const todos = [...out.values()];
  return { antecipados: todos.filter((x) => x.antecipado), todos, prazos };
}
// Grava (o mais novo de cada pedido vale); devolve quantos novos e quantos atualizados.
async function importar(buffer) {
  const { antecipados, todos, prazos } = lerTudo(buffer);
  // Planilha só dos antecipados (o relatório do ERP com todos os prazos): entram todos; a Timeline com PRAZO: só os antecipados.
  const ls = tipo(buffer).so ? todos : antecipados;
  // O prazo de todos os pedidos da planilha (só grava o que mudou).
  if (prazos.size) {
    await pool.query(`INSERT INTO pedidos_prazo (numero_pedido, prazo) SELECT * FROM UNNEST($1::text[], $2::text[])
      ON CONFLICT (numero_pedido) DO UPDATE SET prazo = EXCLUDED.prazo, visto_em = NOW() WHERE pedidos_prazo.prazo IS DISTINCT FROM EXCLUDED.prazo`, [[...prazos.keys()], [...prazos.values()]]);
  }
  const aPrazo = ls.length - antecipados.length;
  if (!ls.length) return { antecipados: 0, a_prazo: 0, novos: 0 };
  // Novo: ANTECIPADO entra a cobrar, a prazo entra em a_prazo. Um a_prazo que passou a ANTECIPADO no ERP vai para a cobrar.
  const { rows } = await pool.query(`INSERT INTO pedidos_antecipados (numero_pedido, dados, estatus, data_pedido, cobranca)
      SELECT x->>'numero_pedido', x - 'antecipado', x->>'estatus', NULLIF(x->>'data_pedido', '')::date, CASE WHEN (x->>'antecipado')::boolean THEN 'a_cobrar' ELSE 'a_prazo' END
      FROM jsonb_array_elements($1::jsonb) x
    ON CONFLICT (numero_pedido) DO UPDATE SET dados = pedidos_antecipados.dados || jsonb_strip_nulls(EXCLUDED.dados), estatus = EXCLUDED.estatus, data_pedido = COALESCE(EXCLUDED.data_pedido, pedidos_antecipados.data_pedido), atualizado_em = NOW(),
      cobranca = CASE WHEN pedidos_antecipados.cobranca = 'a_prazo' AND EXCLUDED.cobranca = 'a_cobrar' THEN 'a_cobrar' ELSE pedidos_antecipados.cobranca END
    RETURNING (xmax = 0) AS novo`, [JSON.stringify(ls)]);
  return { antecipados: antecipados.length, a_prazo: aPrazo, novos: rows.filter((r) => r.novo).length };
}

// O que a última planilha do ERP trouxe (para a tela explicar quando a lista está vazia): nome, quando, se tinha a coluna do
// prazo (e qual), quantas linhas e quantos antecipados, e os prazos que apareceram.
async function registrarLeitura(buffer, arquivo, antecipados) {
  try {
    const { cab, linhas } = tabela(buffer);
    const coluna = cab.find((h) => PRAZO.has(semAcento(h))) || null;
    const prazos = {};
    if (coluna) linhas.forEach((l) => { const p = texto(l[coluna]); if (p) prazos[p] = (prazos[p] || 0) + 1; });
    // Quais campos a planilha não tem (pelos nomes aceitos) e as colunas que ela tem: a tela mostra, para acertar os nomes.
    const nomes = new Set(cab.map(semAcento));
    const faltam = OPCIONAIS.filter(([campo]) => !COLUNAS[campo].some((n) => nomes.has(n))).map(([, rot]) => rot);
    const leitura = { arquivo: String(arquivo || '').slice(0, 200), em: new Date().toISOString(), coluna, linhas: linhas.length, antecipados: antecipados || 0,
      prazos: Object.entries(prazos).sort((a, b) => b[1] - a[1]).slice(0, 12), faltam, colunas: cab.map((h) => String(h).trim()).filter(Boolean).slice(0, 150) };
    // Guarda a última com a coluna do prazo e a última sem, separadas (a Timeline sem PRAZO não apaga a dos antecipados).
    await pool.query(`UPDATE pedidos_config SET antecipados_leitura = COALESCE(antecipados_leitura, '{}'::jsonb) || jsonb_build_object($2::text, $1::jsonb) WHERE id = 1`,
      [JSON.stringify(leitura), coluna ? 'com' : 'sem']);
  } catch (e) { console.error('[antecipados] leitura:', e.message); }
}

// Lista (q: cobranca, busca, de, ate): com a situação do pedido no WMS e a nota, se já faturou.
async function lista(q = {}) {
  const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const okData = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null);
  const busca = String(q.busca || '').trim();
  const de = okData(q.de) || (() => { const d = new Date(`${hoje}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - (busca ? 365 : 60)); return d.toISOString().slice(0, 10); })();
  const ate = okData(q.ate) || hoje;
  const soPedido = /^\d{3,}$/.test(busca);
  const { rows } = await pool.query(`SELECT a.numero_pedido AS pedido, a.dados, a.estatus, to_char(a.data_pedido, 'YYYY-MM-DD') AS data_pedido, a.cobranca, a.obs, a.valor_cobrar::float AS valor_cobrar,
      to_char(a.cobranca_em, 'YYYY-MM-DD HH24:MI') AS cobranca_em, a.cobranca_por, to_char(a.copiado_em, 'YYYY-MM-DD HH24:MI') AS copiado_em, a.copiado_por,
      w.status AS status_wms, NULLIF(COALESCE((SELECT NULLIF(e.dados->>'valor_faturado', '')::numeric FROM erp_pendentes e WHERE e.numero_pedido = a.numero_pedido),
        (SELECT f.valor_faturado FROM fretes f WHERE f.numero_pedido = a.numero_pedido AND f.frete_principal_id IS NULL ORDER BY f.id DESC LIMIT 1)), 0)::float AS valor_timeline, COALESCE((SELECT LTRIM(f.numero_nf, '0') FROM fretes f WHERE f.numero_pedido = a.numero_pedido AND f.frete_principal_id IS NULL AND f.numero_nf IS NOT NULL ORDER BY f.id DESC LIMIT 1),
        (SELECT NULLIF(LTRIM(e.dados->>'numero_nf', '0'), '') FROM erp_pendentes e WHERE e.numero_pedido = a.numero_pedido)) AS nf
    FROM pedidos_antecipados a LEFT JOIN pedidos_wms w ON w.numero_pedido = a.numero_pedido
    WHERE ${soPedido ? 'a.numero_pedido = $1' : 'COALESCE(a.data_pedido, a.criado_em::date) BETWEEN $1::date AND $2::date'} ORDER BY a.data_pedido DESC NULLS LAST, a.numero_pedido DESC LIMIT 3000`,
  soPedido ? [busca] : [de, ate]);
  const b = semAcento(busca);
  let ls = rows.map((r) => ({ ...r.dados, pedido: r.pedido, estatus: r.estatus, data_pedido: r.data_pedido, cobranca: r.cobranca, obs: r.obs, valor_cobrar: r.valor_cobrar, cobranca_em: r.cobranca_em, cobranca_por: r.cobranca_por,
    copiado_em: r.copiado_em, copiado_por: r.copiado_por, status_wms: r.status_wms, nf: r.nf, cancelado: r.estatus === 'C',
    ...(r.dados.total_pedido == null && r.valor_timeline ? { total_pedido: r.valor_timeline, total_da_timeline: true } : {}) }))
    .filter((r) => !b || String(r.pedido) === busca || [r.cliente, r.nome_curto, r.vendedor, r.cnpj].some((x) => semAcento(x).includes(b)) || (b.replace(/\D/g, '').length >= 8 && String(r.cnpj || '').includes(busca.replace(/\D/g, ''))));
  // Já faturado (tem NF) e ainda a cobrar ou enviado: sai de "A cobrar"/"Enviado" e vai para "Já faturados" (a cobrança já passou).
  const grupo = (r) => (r.cancelado ? 'cancelados' : r.nf && ['a_cobrar', 'enviado'].includes(r.cobranca) ? 'faturados' : r.cobranca);
  // Soma o que é cobrado: o valor antecipado (parte da nota), se foi informado, senão o total do pedido.
  // (Nos a prazo, o total dos pedidos.)
  const soma = (x, c) => ({ pedidos: x.length, total: Math.round(x.reduce((t, r) => t + ((c === 'a_prazo' ? null : r.valor_cobrar) ?? r.total_pedido ?? 0), 0) * 100) / 100 });
  const resumo = Object.fromEntries([...COBRANCAS, 'faturados'].map((c) => [c, soma(ls.filter((r) => grupo(r) === c), c)]));
  resumo.cancelados = ls.filter((r) => r.cancelado).length;
  resumo.todos = ls.length;
  // O número do pedido procurado aparece em qualquer cartão.
  if (!soPedido && [...COBRANCAS, 'faturados', 'cancelados'].includes(q.cobranca)) ls = ls.filter((r) => grupo(r) === q.cobranca);
  // Procurou um número de pedido que não está aqui: explica por quê (o prazo dele na Timeline, ou se nem veio na planilha).
  let nao_achou = null;
  if (soPedido && !rows.length) {
    const [pz, pend, fr] = await Promise.all([
      pool.query('SELECT prazo, to_char(visto_em, \'YYYY-MM-DD HH24:MI\') AS visto FROM pedidos_prazo WHERE numero_pedido = $1', [busca]),
      pool.query(`SELECT dados->>'cliente' AS cliente FROM erp_pendentes WHERE numero_pedido = $1`, [busca]),
      pool.query('SELECT cliente, LTRIM(numero_nf, \'0\') AS nf FROM fretes WHERE numero_pedido = $1 AND frete_principal_id IS NULL ORDER BY id DESC LIMIT 1', [busca]).catch(() => ({ rows: [] })),
    ]);
    nao_achou = { pedido: busca, prazo: pz.rows[0] ? pz.rows[0].prazo : null, na_planilha: !!pz.rows[0], no_sistema: !!(pend.rows[0] || fr.rows[0]),
      cliente: pend.rows[0]?.cliente || fr.rows[0]?.cliente || null, nf: fr.rows[0]?.nf || null };
  }
  const leitura = (await pool.query('SELECT antecipados_leitura AS l FROM pedidos_config WHERE id = 1')).rows[0]?.l || null;
  return { de, ate, resumo, pedidos: ls, leitura, nao_achou };
}

// Muda a cobrança (e a observação) de um pedido.
async function salvar(pedido, b, usuario) {
  const sets = []; const vals = [String(pedido)];
  if ('cobranca' in b) {
    if (!COBRANCAS.includes(b.cobranca)) throw falha('Situação da cobrança inválida.');
    vals.push(b.cobranca); sets.push(`cobranca = $${vals.length}`, 'cobranca_em = NOW()'); vals.push(usuario?.nome || null); sets.push(`cobranca_por = $${vals.length}`);
  }
  if ('obs' in b) { vals.push(String(b.obs || '').trim().slice(0, 300) || null); sets.push(`obs = $${vals.length}`); }
  if ('valor_cobrar' in b) {
    const v = b.valor_cobrar === '' || b.valor_cobrar == null ? null : Math.round(Number(b.valor_cobrar) * 100) / 100;
    if (v != null && !(v > 0 && v < 1e11)) throw falha('Valor a cobrar inválido.');
    vals.push(v); sets.push(`valor_cobrar = $${vals.length}`);
  }
  if (!sets.length) return { ok: true };
  const { rowCount } = await pool.query(`UPDATE pedidos_antecipados SET ${sets.join(', ')} WHERE numero_pedido = $1`, vals);
  if (!rowCount) throw falha('Pedido não encontrado.', 404);
  return { ok: true };
}
// Copiou para o financeiro: registra e, se estava a cobrar, passa para enviado.
async function copiado(pedidos, usuario) {
  const ns = [...new Set((pedidos || []).map(String))].slice(0, 500);
  if (!ns.length) throw falha('Escolha os pedidos.');
  await pool.query(`UPDATE pedidos_antecipados SET copiado_em = NOW(), copiado_por = $2,
      cobranca = CASE WHEN cobranca IN ('a_cobrar', 'a_prazo') THEN 'enviado' ELSE cobranca END,
      cobranca_em = CASE WHEN cobranca IN ('a_cobrar', 'a_prazo') THEN NOW() ELSE cobranca_em END, cobranca_por = CASE WHEN cobranca IN ('a_cobrar', 'a_prazo') THEN $2 ELSE cobranca_por END
    WHERE numero_pedido = ANY($1::text[])`, [ns, usuario?.nome || null]);
  return { pedidos: ns.length };
}

module.exports = { lerPlanilha, lerTudo, importar, registrarLeitura, lista, salvar, copiado, tipo, COBRANCAS };
