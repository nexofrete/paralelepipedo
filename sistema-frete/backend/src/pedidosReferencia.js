// Pedidos por referência (tela 411, Faturamento): a planilha do ERP "Pedido grupo por referência" (uma linha por pedido × produto:
// Pessoa, Nr. pedido, Operação, Dt. emissão, Cód. produto, Qt. pedida, Qt. embalagem do cadastro de produto, Produto, Nome curto da
// pessoa, UF, CPF / CNPJ, Nr. documento) fica gravada em pedidos_itens; na tela, escolhem-se os pedidos e o relatório soma, por
// referência (Cód. produto), as unidades e as caixas (unidades ÷ embalagem: caixas fechadas + unidades avulsas), com o quanto de cada
// pedido, para separar os pedidos juntos por referência.
const pool = require('./db');

const falha = (msg, status = 400) => Object.assign(new Error(msg), { status });
const semAcento = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const texto = (v) => { if (v == null || v instanceof Date) return null; const t = String(v).replace(/\s+/g, ' ').trim(); return t || null; };
// Quantidade: "1.250" é mil duzentos e cinquenta (milhar com ponto, como o ERP exporta); "2,5" = 2,5.
const qtd = (v) => {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let t = String(v).replace(/\s/g, '');
  if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  else if (/,/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  const n = Number(t); return Number.isFinite(n) ? n : null;
};

const COLUNAS = {
  pedido: ['nr pedido', 'numero pedido', 'pedido'], pessoa: ['pessoa', 'cliente', 'nm cliente'], operacao: ['operacao'], data: ['dt emissao', 'data emissao', 'dt pedido'],
  codigo: ['cod produto', 'codigo produto', 'referencia', 'cd produto'], qtd: ['qt pedida', 'qtd pedida', 'quantidade pedida'],
  embalagem: ['qt embalagem do cadastro de produto', 'qt embalagem', 'qtd embalagem', 'embalagem'], produto: ['produto', 'descricao produto', 'ds produto'],
  nome_curto: ['nome curto da pessoa', 'nome curto', 'nm curto'], uf: ['uf'], cnpj: ['cpf cnpj', 'cnpj'], documento: ['nr documento', 'nota fiscal', 'nr nf'],
};
const tabela = (buffer, max) => require('./pedidosWms').lerTabela(buffer, max);
// É a planilha dos itens dos pedidos? (Nr. pedido + Cód. produto + Qt. pedida)
function tipo(buffer) {
  let cab = [];
  try { cab = tabela(buffer, 2).cab.map(semAcento); } catch { return false; }
  const tem = (campo) => cab.some((h) => COLUNAS[campo].includes(h));
  return tem('pedido') && tem('codigo') && tem('qtd');
}
const dia = (v) => {
  if (v instanceof Date && !isNaN(v)) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
  const m = String(v || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})/); if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  const d = require('./pedidosWms').dataHora(v); return d ? d.slice(0, 10) : null;
};
function lerPlanilha(buffer) {
  const { cab, linhas } = tabela(buffer);
  const col = {};
  Object.entries(COLUNAS).forEach(([campo, nomes]) => { col[campo] = cab.find((h) => nomes.includes(semAcento(h))); });
  if (!col.pedido || !col.codigo || !col.qtd) throw falha('A planilha não tem as colunas Nr. pedido, Cód. produto e Qt. pedida.');
  const itens = [];
  for (const l of linhas) {
    const v = (c) => (col[c] ? l[col[c]] : null);
    const pedido = String(texto(v('pedido')) || '').replace(/\.0+$/, '');
    const codigo = texto(v('codigo'));
    if (!/^\d+$/.test(pedido) || !codigo) continue;   // pula a linha do total e as vazias
    // "IMPORIENTE COMERCIO EXTERIOR LTDA (000001)" → nome e código do cliente.
    const pessoa = texto(v('pessoa')) || '';
    const m = pessoa.match(/^(.*?)\s*\((\d+)\)$/);
    const emb = qtd(v('embalagem'));
    itens.push({
      pedido, codigo, produto: texto(v('produto')), qtd: qtd(v('qtd')) || 0, embalagem: emb && emb > 0 ? emb : null,
      cliente: m ? m[1] : pessoa || null, cliente_codigo: m ? m[2] : null, nome_curto: texto(v('nome_curto')), uf: texto(v('uf')),
      cnpj: String(texto(v('cnpj')) || '').replace(/\D/g, '') || null, operacao: texto(v('operacao')), data: dia(v('data')),
      documento: String(texto(v('documento')) || '').replace(/^0+/, '') || null,
    });
  }
  return itens;
}
// Grava: os pedidos da planilha são trocados inteiros (o pedido que mudou de itens fica igual à planilha).
async function importar(buffer, arquivo, usuario) {
  const itens = lerPlanilha(buffer);
  if (!itens.length) throw falha('Nenhum item de pedido na planilha.');
  const pedidos = [...new Set(itens.map((i) => i.pedido))];
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query('DELETE FROM pedidos_itens WHERE numero_pedido = ANY($1::text[])', [pedidos]);
    for (let i = 0; i < itens.length; i += 2000) {
      await c.query(`INSERT INTO pedidos_itens (numero_pedido, seq, codigo, produto, qtd, embalagem, cliente, cliente_codigo, nome_curto, uf, cnpj, operacao, data_emissao, documento)
        SELECT x.pedido, x.seq, x.codigo, x.produto, x.qtd, x.embalagem, x.cliente, x.cliente_codigo, x.nome_curto, x.uf, x.cnpj, x.operacao, x.data::date, x.documento
        FROM jsonb_to_recordset($1::jsonb) AS x(pedido text, seq int, codigo text, produto text, qtd numeric, embalagem numeric, cliente text, cliente_codigo text, nome_curto text,
          uf text, cnpj text, operacao text, data text, documento text)`, [JSON.stringify(itens.slice(i, i + 2000).map((it, k) => ({ ...it, seq: i + k })))]);
    }
    const r = { arquivo: String(arquivo || '').slice(0, 200), em: new Date().toISOString(), pedidos: pedidos.length, itens: itens.length, por: usuario?.nome || null };
    await c.query('UPDATE pedidos_config SET itens_leitura = $1 WHERE id = 1', [JSON.stringify(r)]);
    await c.query('COMMIT');
    return r;
  } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
}

// Caixas de uma quantidade: fechadas + unidades avulsas (sem embalagem: só unidades).
const caixas = (q, emb) => (emb ? { caixas: Math.floor((q + 1e-9) / emb), avulsas: Math.round((q - Math.floor((q + 1e-9) / emb) * emb) * 1000) / 1000 } : { caixas: null, avulsas: q });

// Pedidos para escolher (q: de, ate, busca, operacao, faturados=1 mostra também os já faturados), com a situação no WMS e a NF.
async function pedidos(q = {}) {
  const okData = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null);
  const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const de = okData(q.de) || (() => { const d = new Date(`${hoje}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - 30); return d.toISOString().slice(0, 10); })();
  const ate = okData(q.ate) || hoje;
  const { rows } = await pool.query(`SELECT i.numero_pedido AS pedido, MAX(i.cliente) AS cliente, MAX(i.cliente_codigo) AS cliente_codigo, MAX(i.nome_curto) AS nome_curto, MAX(i.uf) AS uf,
      MAX(i.cnpj) AS cnpj, MAX(i.operacao) AS operacao, to_char(MAX(i.data_emissao), 'YYYY-MM-DD') AS data, COUNT(*)::int AS itens, SUM(i.qtd)::float AS unidades,
      SUM(CASE WHEN i.embalagem > 0 THEN i.qtd / i.embalagem ELSE 0 END)::float AS caixas, MAX(i.documento) AS documento,
      MAX(w.status) AS status_wms, (SELECT LTRIM(f.numero_nf, '0') FROM fretes f WHERE f.numero_pedido = i.numero_pedido AND f.frete_principal_id IS NULL AND f.numero_nf IS NOT NULL ORDER BY f.id DESC LIMIT 1) AS nf
    FROM pedidos_itens i LEFT JOIN pedidos_wms w ON w.numero_pedido = i.numero_pedido
    WHERE COALESCE(i.data_emissao, i.importado_em::date) BETWEEN $1::date AND $2::date
    GROUP BY i.numero_pedido ORDER BY MAX(i.data_emissao) DESC NULLS LAST, i.numero_pedido DESC LIMIT 5000`, [de, ate]);
  const b = semAcento(q.busca);
  const ls = rows.map((r) => ({ ...r, caixas: Math.round(r.caixas * 10) / 10, faturado: !!(r.documento || r.nf), nf: r.nf || r.documento || null }))
    .filter((r) => (q.faturados === '1' || !r.faturado) && (!q.operacao || r.operacao === q.operacao)
      && (!b || String(r.pedido).includes(String(q.busca).trim()) || [r.cliente, r.nome_curto, r.uf, r.cliente_codigo].some((x) => semAcento(x).includes(b))));
  const operacoes = [...new Set(rows.map((r) => r.operacao).filter(Boolean))].sort();
  const leitura = (await pool.query('SELECT itens_leitura AS l FROM pedidos_config WHERE id = 1')).rows[0]?.l || null;
  return { de, ate, pedidos: ls, operacoes, leitura };
}

// Relatório dos pedidos escolhidos: por referência, a soma das unidades e as caixas, e quanto de cada pedido.
async function relatorio(lista) {
  const ns = [...new Set((lista || []).map((p) => String(p).trim()).filter((p) => /^\d+$/.test(p)))].slice(0, 2000);
  if (!ns.length) throw falha('Escolha os pedidos.');
  const { rows } = await pool.query(`SELECT numero_pedido AS pedido, codigo, produto, qtd::float AS qtd, embalagem::float AS embalagem, cliente, nome_curto
    FROM pedidos_itens WHERE numero_pedido = ANY($1::text[]) ORDER BY codigo, numero_pedido, seq`, [ns]);
  const refs = new Map();
  for (const r of rows) {
    const k = r.codigo;
    if (!refs.has(k)) refs.set(k, { codigo: k, produto: r.produto, embalagem: r.embalagem, unidades: 0, pedidos: new Map() });
    const x = refs.get(k);
    if (!x.embalagem && r.embalagem) x.embalagem = r.embalagem;
    x.unidades += r.qtd;
    const p = x.pedidos.get(r.pedido) || { pedido: r.pedido, cliente: r.nome_curto || r.cliente, qtd: 0 };
    p.qtd += r.qtd; x.pedidos.set(r.pedido, p);
  }
  const referencias = [...refs.values()].map((x) => ({
    codigo: x.codigo, produto: x.produto, embalagem: x.embalagem, unidades: Math.round(x.unidades * 1000) / 1000, ...caixas(x.unidades, x.embalagem),
    caixas_fracao: x.embalagem ? Math.round((x.unidades / x.embalagem) * 100) / 100 : null,
    pedidos: [...x.pedidos.values()].map((p) => ({ ...p, ...caixas(p.qtd, x.embalagem) })),
  }));
  const achados = new Set(rows.map((r) => r.pedido));
  return {
    pedidos: ns.filter((p) => achados.has(p)), sem_itens: ns.filter((p) => !achados.has(p)), referencias,
    totais: { referencias: referencias.length, unidades: Math.round(referencias.reduce((t, r) => t + r.unidades, 0) * 1000) / 1000,
      caixas: referencias.reduce((t, r) => t + (r.caixas || 0), 0), com_avulsas: referencias.filter((r) => r.avulsas > 0).length },
  };
}

module.exports = { tipo, lerPlanilha, importar, pedidos, relatorio, caixas, qtd };
