// Pedidos (405) e Pré-notas fiscais (406), fretes contratados: tudo sai da planilha do ERP (src/importacaoErp.js).
//  - Pedido: cada nota com número de pedido (fretes) mais os pedidos da planilha que ainda não viraram nota
//    (erp_pendentes). Situação: aguardando nota → faturado → em embarque / coleta pedida → coletado (em trânsito) →
//    entregue; cancelado quando o ERP, o WMS ou a nota cancelam. Antes da nota, o WMS diz se está em separação ou
//    já separado (pedidos_wms: status, separação, etiquetas, usuário; src/pedidosWms.js).
//  - Pré-nota: a linha da planilha (o pedido antes da NF-e). As que ainda esperam faturamento (com a idade e o alerta de
//    parada) e as já faturadas, com a comparação com a NF-e (relatório 87, divergencias()).
const pool = require('./db');
const { consultaCliente, vePotudo } = require('./permissoes');
const { divergencias } = require('./relatoriosOperacional');

const DIAS_PARADA = 3;
const hojeSP = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const dataOk = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null);
const dias = (de, ate = hojeSP()) => (de ? Math.round((Date.parse(`${String(ate).slice(0, 10)}T12:00:00Z`) - Date.parse(`${String(de).slice(0, 10)}T12:00:00Z`)) / 86400000) : null);
const numero = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const semZeros = (v) => (v == null ? null : String(v).replace(/^0+(?=\d)/, ''));
const SITUACOES_PEDIDO = ['Aguardando nota', 'Integrado', 'Em separação', 'Em conferência', 'Separado', 'Faturado', 'Em embarque', 'Coleta pedida', 'Coletado / em trânsito', 'Entregue', 'Cancelado'];

// Situação do pedido (sem banco).
function situacaoPedido(r) {
  if (r.cancelado || r.cancelado_wms) return 'Cancelado';
  if (!r.tem_nota) {
    // Status do WMS (Imperium): INTEGRADO → EM SEPARACAO → (1ª/2ª) CONFERENCIA → CONFERIDO → FINALIZADO.
    const st = String(r.status_wms || '').toUpperCase();
    // Conferência da OS começada e ainda não finalizada (com o status do WMS ainda não CONFERIDO).
    if (r.conf_inicio && !r.conf_fim && !/CONFERIDO|FINALIZ/.test(st)) return 'Em conferência';
    if (r.sep_fim || r.conf_fim || /CONFERIDO|FINALIZ/.test(st)) return 'Separado';
    if (/CONFERENCIA|CONFERÊNCIA/.test(st)) return 'Em conferência';
    if (r.sep_inicio || /SEPARA/.test(st)) return 'Em separação';
    // Já está no WMS (INTEGRADO), mas a separação ainda não começou.
    if (/INTEGRAD/.test(st)) return 'Integrado';
    return 'Aguardando nota';
  }
  if (r.data_entrega) return 'Entregue';
  if (r.data_saida || r.chave_cte) return 'Coletado / em trânsito';
  if (r.ordem_id) return 'Coleta pedida';
  if (r.embarque_id) return 'Em embarque';
  return 'Faturado';
}
// Situação da pré-nota (sem banco).
function situacaoPrenota(p) {
  if (p.cancelada) return 'Cancelada no ERP';
  if (p.faturada) return p.divergencias?.length ? 'Faturada, mudou' : 'Faturada, confere';
  if (p.numero_nf) return 'NF sem XML';
  return (p.dias ?? 0) > DIAS_PARADA ? 'Parada sem faturar' : 'A faturar';
}

// Pedidos da planilha que ainda não viraram nota (ou cuja nota ainda não chegou).
async function pendentes(req) {
  const { rows } = await pool.query(`SELECT p.numero_pedido, p.numero_nf, p.dados, p.recebido_em FROM erp_pendentes p
    WHERE NOT EXISTS (SELECT 1 FROM fretes f WHERE f.frete_principal_id IS NULL AND f.numero_pedido = p.numero_pedido)`).catch(() => ({ rows: [] }));
  const cliente = vePotudo(req) ? null : String(req.usuario?.cliente_nome || '').trim().toUpperCase();
  return rows.filter((r) => !cliente || String(r.dados?.cliente || '').trim().toUpperCase() === cliente);
}

async function dadosWms(pedidosLista) {
  const ids = [...new Set(pedidosLista.filter(Boolean).map(String))];
  if (!ids.length) return new Map();
  const { rows } = await pool.query(`SELECT numero_pedido, status, usuario, qtd_etiquetas, cancelado, expedicao,
      to_char(data_inicial, 'YYYY-MM-DD HH24:MI') AS data_inicial, to_char(etiquetas_impressas_em, 'YYYY-MM-DD HH24:MI') AS etiquetas_impressas_em, impressao_tipo,
      to_char(separacao_inicio, 'YYYY-MM-DD HH24:MI') AS separacao_inicio, to_char(separacao_fim, 'YYYY-MM-DD HH24:MI') AS separacao_fim, conferente,
      to_char(conferencia_inicio, 'YYYY-MM-DD HH24:MI') AS conferencia_inicio, to_char(conferencia_fim, 'YYYY-MM-DD HH24:MI') AS conferencia_fim,
      to_char(liberacao, 'YYYY-MM-DD HH24:MI') AS liberacao, expedicao_numero, tipo_pedido, placa, motorista, itinerario, conferencia_pct::float AS conferencia_pct, imprimir, separador,
      to_char(expedicao_fim, 'YYYY-MM-DD HH24:MI') AS expedicao_fim, origem, box, etq_conferidas, etq_pendentes, etq_pendentes_lista,
      to_char(conf_lida_em, 'YYYY-MM-DD HH24:MI') AS conf_lida_em, to_char(atualizado_em, 'YYYY-MM-DD HH24:MI') AS wms_atualizado_em
    FROM pedidos_wms WHERE numero_pedido = ANY($1::text[])`, [ids]).catch(() => ({ rows: [] }));
  return new Map(rows.map((r) => [r.numero_pedido, r]));
}

// Observações dos pedidos (anotação livre da equipe, editável na tela).
async function observacoes(numeros) {
  const ids = [...new Set((numeros || []).filter(Boolean).map(String))];
  if (!ids.length) return new Map();
  // A observação atual e quantas anotações o pedido já teve (histórico, com as removidas e os motivos antigos da Mesa).
  const { rows } = await pool.query(`SELECT COALESCE(o.numero_pedido, h.numero_pedido) AS numero_pedido, o.texto, o.usuario_nome,
      to_char(o.atualizado_em, 'YYYY-MM-DD HH24:MI') AS atualizado_em, COALESCE(h.n, 0) AS qtd
    FROM (SELECT * FROM pedidos_observacoes WHERE numero_pedido = ANY($1::text[])) o
    FULL JOIN (SELECT numero_pedido, count(*)::int AS n FROM pedidos_observacoes_hist WHERE numero_pedido = ANY($1::text[]) GROUP BY 1) h ON h.numero_pedido = o.numero_pedido`, [ids]).catch(() => ({ rows: [] }));
  return new Map(rows.map((r) => [r.numero_pedido, r]));
}
// Grava (ou apaga, com texto vazio) a observação de um pedido.
async function salvarObservacao(numero, texto, usuario) {
  const n = String(numero || '').trim();
  if (!/^[\w.\-/]{1,50}$/.test(n)) throw Object.assign(new Error('Pedido inválido.'), { status: 400 });
  const t = String(texto || '').replace(/\s+/g, ' ').trim().slice(0, 500);
  const { rows: [atual] } = await pool.query('SELECT texto FROM pedidos_observacoes WHERE numero_pedido = $1', [n]);
  // Histórico: só quando muda (a remoção também fica registrada, com texto vazio).
  if ((atual?.texto || '') !== t) {
    await pool.query('INSERT INTO pedidos_observacoes_hist (numero_pedido, texto, usuario_nome) VALUES ($1, $2, $3)', [n, t || null, usuario?.nome || null]);
  }
  if (!t) { await pool.query('DELETE FROM pedidos_observacoes WHERE numero_pedido = $1', [n]); return { numero_pedido: n, texto: null }; }
  await pool.query(`INSERT INTO pedidos_observacoes (numero_pedido, texto, usuario_nome, atualizado_em) VALUES ($1, $2, $3, NOW())
    ON CONFLICT (numero_pedido) DO UPDATE SET texto = EXCLUDED.texto, usuario_nome = EXCLUDED.usuario_nome, atualizado_em = NOW()`, [n, t, usuario?.nome || null]);
  return { numero_pedido: n, texto: t, usuario_nome: usuario?.nome || null };
}
// Histórico da observação de um pedido, do mais novo para o mais antigo.
async function historicoObservacao(numero) {
  const { rows } = await pool.query(`SELECT texto, usuario_nome, to_char(em, 'YYYY-MM-DD HH24:MI') AS em, origem
    FROM pedidos_observacoes_hist WHERE numero_pedido = $1 ORDER BY em DESC, id DESC LIMIT 200`, [String(numero || '')]);
  return { pedido: String(numero || ''), historico: rows };
}

// Filtro da tela Pedidos pelo status e tipo do pedido no ERP (padrão: status A, tipo P = liberados pelo comercial).
// Só os pedidos com esses valores aparecem; sem o status (planilha antiga ou de outro ERP), só com o filtro desligado.
const letras = (v) => [...new Set((Array.isArray(v) ? v : String(v || '').split(/[\s,;]+/)).map((x) => String(x).trim().toUpperCase()).filter((x) => /^[A-Z0-9]{1,10}$/.test(x)))];
async function config() {
  const { rows: [c] } = await pool.query('SELECT filtrar, estatus, tipos, usuario_nome, to_char(atualizado_em, \'YYYY-MM-DD HH24:MI\') AS atualizado_em FROM pedidos_config WHERE id = 1').catch(() => ({ rows: [] }));
  return c || { filtrar: true, estatus: ['A'], tipos: ['P'] };
}
// Frases prontas da observação (botões da janela da observação). Até 40, de até 100 caracteres, sem repetir.
async function obsProntas() {
  const { rows: [c] } = await pool.query('SELECT obs_prontas FROM pedidos_config WHERE id = 1').catch(() => ({ rows: [] }));
  return c?.obs_prontas || [];
}
async function salvarObsProntas(lista) {
  const vistas = new Set();
  const frases = (Array.isArray(lista) ? lista : String(lista || '').split(/\r?\n/)).map((t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 100))
    .filter((t) => t && !vistas.has(t.toUpperCase()) && vistas.add(t.toUpperCase()));
  if (frases.length > 40) throw Object.assign(new Error('No máximo 40 frases.'), { status: 400 });
  await pool.query('UPDATE pedidos_config SET obs_prontas = $1 WHERE id = 1', [frases]);
  return frases;
}
async function salvarConfig(b = {}, usuario) {
  const estatus = letras(b.estatus); const tipos = letras(b.tipos);
  if (b.filtrar !== false && !estatus.length) throw Object.assign(new Error('Informe pelo menos um status (ex.: A).'), { status: 400 });
  await pool.query(`INSERT INTO pedidos_config (id, filtrar, estatus, tipos, atualizado_em, usuario_nome) VALUES (1, $1, $2, $3, NOW(), $4)
    ON CONFLICT (id) DO UPDATE SET filtrar = $1, estatus = $2, tipos = $3, atualizado_em = NOW(), usuario_nome = $4`, [b.filtrar !== false, estatus.length ? estatus : ['A'], tipos, usuario?.nome || null]);
  return config();
}
const passaFiltro = (cfg, estatus, tipo) => !cfg.filtrar || ((!cfg.estatus.length || (!!estatus && cfg.estatus.includes(String(estatus).toUpperCase()))) && (!cfg.tipos.length || (!!tipo && cfg.tipos.includes(String(tipo).toUpperCase()))));

async function pedidos(req, q = {}) {
  const hoje = hojeSP();
  // Sem data escolhida: os últimos 30 dias; buscando por texto, o último ano.
  const de = dataOk(q.de) || (() => { const d = new Date(`${hoje}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - (String(q.busca || '').trim() ? 365 : 30)); return d.toISOString().slice(0, 10); })();
  const ate = dataOk(q.ate) || hoje;
  // semFiltroErp: a ficha de um pedido acha o pedido com qualquer status do ERP (faturado no Alterdata o status muda e sairia do filtro).
  // semFiltroErp 'status': qualquer status, mas mantém os tipos de pedido escolhidos (o cartão Todos da Mesa).
  const cfg0 = await config();
  const cfg = q.semFiltroErp === 'status' ? { ...cfg0, estatus: [] } : q.semFiltroErp ? { ...cfg0, filtrar: false } : cfg0;
  // Busca: filtra já no banco (antes ia o ano inteiro e filtrava depois, lento e cortado no LIMIT). Os campos do WMS e a observação
  // são procurados antes, em pedidos_wms e pedidos_observacoes; o filtro final, mais abaixo, continua o mesmo.
  const busca = String(q.busca || '').trim().toUpperCase();
  const buscaDig = busca.replace(/\D/g, '').length >= 8 ? busca.replace(/\D/g, '') : '';
  const like = busca ? `%${busca.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
  let achados = [];
  if (busca) {
    const [w, o] = await Promise.all([
      pool.query(`SELECT numero_pedido FROM pedidos_wms WHERE UPPER(concat_ws(' ', status, usuario, separador, conferente, placa, motorista, expedicao_numero)) LIKE $1`, [like]).catch(() => ({ rows: [] })),
      pool.query('SELECT numero_pedido FROM pedidos_observacoes WHERE UPPER(texto) LIKE $1', [like]).catch(() => ({ rows: [] })),
    ]);
    achados = [...new Set([...w.rows, ...o.rows].map((r) => String(r.numero_pedido)))];
  }
  const achadosSet = new Set(achados);
  const bate = (r) => !busca || achadosSet.has(String(r.pedido)) || (buscaDig && String(r.cnpj || '').includes(buscaDig))
    || [r.pedido, r.pedido_cliente, r.cliente, r.nome_curto, r.cnpj, r.nf, r.cidade, r.transportadora].some((x) => String(x || '').toUpperCase().includes(busca));
  const { rows } = await consultaCliente(req, `SELECT f.id, f.numero_pedido AS pedido, f.pedido_mercus AS pedido_cliente, to_char(COALESCE(f.data_pedido, f.data_emissao_nf, f.criado_em::date), 'YYYY-MM-DD') AS data_pedido,
      f.cliente, f.cliente_documento AS cnpj, f.cliente_nome_curto AS nome_curto, f.erp_vendedor AS vendedor, f.cubagem_m3::float AS cubagem, f.expedicao, NULLIF(TRIM(f.numero_mapa), '') AS mapa,
      to_char(f.pedido_liberado_em, 'YYYY-MM-DD HH24:MI') AS liberado_em, f.cidade, f.uf, f.qtd_volumes AS volumes, COALESCE(f.peso_bruto, f.peso_kg)::float AS peso, f.valor_faturado::float AS valor,
      COALESCE(f.transportadora_cte, f.transportadora, f.transportadora_nfe) AS transportadora, LTRIM(f.numero_nf, '0') AS nf, to_char(f.data_emissao_nf, 'YYYY-MM-DD') AS emissao_nf,
      f.chave_nfe IS NOT NULL AS tem_nota, f.numero_cte, f.chave_cte, to_char(f.data_saida, 'YYYY-MM-DD') AS data_saida, to_char(f.data_saida, 'YYYY-MM-DD HH24:MI') AS saida_em, to_char(f.data_coleta, 'YYYY-MM-DD') AS data_coleta, to_char(f.data_emissao_cte, 'YYYY-MM-DD') AS emissao_cte, to_char(f.data_entrega, 'YYYY-MM-DD') AS data_entrega, to_char(f.data_entrega_prevista, 'YYYY-MM-DD') AS previsao,
      (f.nf_cancelada IS TRUE OR COALESCE(f.status, '') = 'Cancelado' OR UPPER(COALESCE(f.erp_estatus_pedido, '')) = 'C') AS cancelado, UPPER(COALESCE(f.erp_estatus_pedido, '')) = 'C' AS cancelado_erp
    FROM fretes f WHERE f.frete_principal_id IS NULL AND NULLIF(TRIM(f.numero_pedido), '') IS NOT NULL AND f.nf_entrada IS NOT TRUE
      AND COALESCE(f.data_pedido, f.data_emissao_nf, f.criado_em::date) BETWEEN $1::date AND $2::date
      AND (NOT $3::boolean OR ((cardinality($4::text[]) = 0 OR UPPER(f.erp_estatus_pedido) = ANY($4::text[]) OR UPPER(f.erp_estatus_pedido) = 'C') AND (cardinality($5::text[]) = 0 OR UPPER(f.erp_tipo_pedido) = ANY($5::text[]))))
      AND ($6::text IS NULL OR f.numero_pedido = ANY($8::text[]) OR ($7::text <> '' AND f.cliente_documento LIKE '%' || $7 || '%')
        OR UPPER(concat_ws(' ', f.numero_pedido, f.pedido_mercus, f.cliente, f.cliente_nome_curto, f.cliente_documento, LTRIM(f.numero_nf, '0'), f.cidade, f.transportadora_cte, f.transportadora, f.transportadora_nfe)) LIKE $6)
    ORDER BY COALESCE(f.data_pedido, f.data_emissao_nf, f.criado_em::date) DESC, f.numero_pedido DESC LIMIT 5000`, [de, ate, cfg.filtrar, cfg.estatus, cfg.tipos, like, buscaDig, achados]).catch((e) => { console.error('[pedidos]', e.message); return { rows: [] }; });
  const lista = rows.map((r) => ({ ...r, origem: 'nota' }));
  const pend = await pendentes(req);
  for (const p of pend) {
    const d = p.dados || {};
    const data = d.data_pedido || (p.recebido_em ? new Date(p.recebido_em).toISOString().slice(0, 10) : null);
    if (data && (data < de || data > ate)) continue;
    // Cancelado no ERP (C) passa mesmo fora do filtro de status: aparece como cancelado se já estiver no WMS (abaixo).
    const estatusPend = String(d.estatus_pedido || d._estatus_pedido || '').toUpperCase();
    if (!passaFiltro(cfg, estatusPend === 'C' && cfg.filtrar ? cfg.estatus[0] : estatusPend, d.tipo_pedido)) continue;
    lista.push({ id: null, pedido: p.numero_pedido, pedido_cliente: d.pedido_mercus || null, data_pedido: data, cliente: d.cliente || null, cidade: d.cidade || null, uf: d.uf || null,
      cnpj: d.cliente_documento || null, nome_curto: d.cliente_nome_curto || null, vendedor: d.erp_vendedor || null, cubagem: numero(d.cubagem_m3), expedicao: d.expedicao || null, mapa: String(d.numero_mapa || '').trim() || null,
      liberado_em: d.pedido_liberado_em ? String(d.pedido_liberado_em).slice(0, 16) : null,
      volumes: numero(d.qtd_volumes), peso: numero(d.peso_kg), valor: numero(d.valor_faturado), transportadora: d.transportadora || null, nf: semZeros(p.numero_nf || d.numero_nf),
      emissao_nf: d.data_emissao_nf || null, tem_nota: false, cancelado: estatusPend === 'C' || d._nf_cancelada === 'S', cancelado_erp: estatusPend === 'C', origem: 'planilha' });
  }
  // Pré-filtro da busca nos pendentes (as notas já vieram filtradas do banco), antes de juntar o WMS.
  if (busca) for (let i = lista.length - 1; i >= 0; i -= 1) if (!bate(lista[i])) lista.splice(i, 1);
  // Embarque e ordem de coleta das notas, numa consulta só (antes era uma subconsulta por linha).
  const fids = lista.filter((r) => r.id).map((r) => r.id);
  if (fids.length) {
    const [emb, ord] = await Promise.all([
      pool.query(`SELECT DISTINCT ON (fid) fid, e.id FROM embarques e CROSS JOIN LATERAL unnest(e.frete_ids) fid
        WHERE e.frete_ids && $1::int[] AND e.status <> 'cancelado' AND fid = ANY($1::int[]) ORDER BY fid, e.id DESC`, [fids]).catch(() => ({ rows: [] })),
      pool.query(`SELECT DISTINCT ON (fid) fid, o.id FROM ordens_coleta o CROSS JOIN LATERAL unnest(o.frete_ids) fid
        WHERE o.frete_ids && $1::int[] AND o.status IN ('rascunho', 'enviada', 'aceita') AND fid = ANY($1::int[]) ORDER BY fid, o.id DESC`, [fids]).catch(() => ({ rows: [] })),
    ]);
    const me = new Map(emb.rows.map((r) => [r.fid, r.id])); const mo = new Map(ord.rows.map((r) => [r.fid, r.id]));
    for (const r of lista) if (r.id) { r.embarque_id = me.get(r.id) || null; r.ordem_id = mo.get(r.id) || null; }
  }
  // WMS: status, separação, etiquetas, usuário, cancelamento (e a liberação/expedição, quando o WMS traz).
  const wms = await dadosWms(lista.map((r) => r.pedido));
  const libs = await require('./liberacaoComercial').dosPedidos(lista.map((r) => r.pedido));
  const obs = await observacoes(lista.map((r) => r.pedido));
  const integ = await require('./pedidosWms').integracoesDos(lista.map((r) => r.pedido));
  const exps = await require('./pedidosWms').expedicoesDos(lista.map((r) => r.pedido));
  // Vendedor da planilha Pedidos Antecipados (coluna NmCurto, lida em antecipados.js): é o nome curto que a operação conhece;
  // sem ele, vale o vendedor do ERP.
  const vendAnt = new Map((await pool.query(`SELECT numero_pedido, NULLIF(TRIM(dados->>'vendedor'), '') AS vendedor FROM pedidos_antecipados
    WHERE numero_pedido = ANY($1::text[]) AND NULLIF(TRIM(dados->>'vendedor'), '') IS NOT NULL`, [lista.map((r) => String(r.pedido))]).catch(() => ({ rows: [] }))).rows
    .map((x) => [String(x.numero_pedido), x.vendedor]));
  for (const r of lista) {
    const w = wms.get(String(r.pedido)) || {};
    r.vendedor = vendAnt.get(String(r.pedido)) || r.vendedor || null;
    Object.assign(r, {
      status_wms: w.status || null, data_inicial: w.data_inicial || null, usuario: w.usuario || null, etiquetas_em: w.etiquetas_impressas_em || null, impressao_tipo: w.impressao_tipo || null,
      qtd_etiquetas: w.qtd_etiquetas ?? null, sep_inicio: w.separacao_inicio || null, sep_fim: w.separacao_fim || null, cancelado_wms: w.cancelado === true,
      liberado_em: w.liberacao || r.liberado_em || null, expedicao: w.expedicao || r.expedicao || null, tem_wms: !!w.numero_pedido,
      separador: w.separador || null, exp_wms: w.expedicao_numero || null,
      conferente: w.conferente || null, conf_inicio: w.conferencia_inicio || null, conf_fim: w.conferencia_fim || null,
      obs: obs.get(String(r.pedido))?.texto || null, obs_por: obs.get(String(r.pedido))?.usuario_nome || null, obs_em: obs.get(String(r.pedido))?.atualizado_em || null, obs_qtd: obs.get(String(r.pedido))?.qtd || 0,
      lib_comercial: libs.get(String(r.pedido))?.liberado_em || null, lib_comercial_origem: libs.get(String(r.pedido))?.origem || null,
      lib_comercial_de: libs.get(String(r.pedido))?.email_de || libs.get(String(r.pedido))?.usuario_nome || null,
      // Liberações comerciais (e-mails): quantas e a última (pedido liberado de novo = "2ª liberação").
      lib_comercial_qtd: libs.get(String(r.pedido))?.liberacoes?.length || 0, lib_comercial_lista: libs.get(String(r.pedido))?.liberacoes || [],
      lib_comercial_ultima: (libs.get(String(r.pedido))?.liberacoes || []).slice(-1)[0]?.em || null,
      // Datas de integração no WMS: mais de uma = liberado de novo (2ª liberação pelo WMS).
      // Datas de integração no WMS (mais de uma = liberado de novo); com mais expedições do que datas (o pedido mudou de expedição),
      // valem as datas das expedições. wms_expedicoes: cada expedição do pedido (exp, em, cancelada).
      wms_expedicoes: exps.get(String(r.pedido)) || [],
      wms_integracoes: (exps.get(String(r.pedido)) || []).length > (integ.get(String(r.pedido)) || []).length ? exps.get(String(r.pedido)).map((x) => x.em) : integ.get(String(r.pedido)) || [], tipo_pedido: w.tipo_pedido || null, placa: w.placa || null, motorista: w.motorista || null, itinerario: w.itinerario || null,
      conferencia_pct: w.conferencia_pct ?? null, box: w.box || null, etq_conferidas: w.etq_conferidas ?? null, etq_pendentes: w.etq_pendentes ?? null,
      etq_pendentes_lista: w.etq_pendentes_lista || null, conf_lida_em: w.conf_lida_em || null, imprimir: w.imprimir ?? null, exp_fim: w.expedicao_fim || null, wms_origem: w.origem || null, wms_atualizado_em: w.wms_atualizado_em || null,
    });
    // Início da conferência só com o dia (meia-noite: veio da planilha do WMS sem a hora): sem duração.
    r.conf_minutos = r.conf_inicio && r.conf_fim && !/ 00:00$/.test(r.conf_inicio) ? Math.round((Date.parse(r.conf_fim.replace(' ', 'T')) - Date.parse(r.conf_inicio.replace(' ', 'T'))) / 60000) : null;
    r.sep_minutos = r.sep_inicio && r.sep_fim ? Math.round((Date.parse(r.sep_fim.replace(' ', 'T')) - Date.parse(r.sep_inicio.replace(' ', 'T'))) / 60000) : null;
  }
  // Cancelado no ERP que nunca chegou ao WMS não interessa à tela (com o filtro do ERP ligado). O que já está no WMS e não foi
  // cancelado lá ganha o alerta: alguém precisa cancelar no WMS.
  for (let i = lista.length - 1; i >= 0; i -= 1) {
    const r = lista[i];
    if (!r.cancelado_erp) continue;
    if (cfg.filtrar && !r.tem_wms && !r.tem_nota) { lista.splice(i, 1); continue; }
    r.alerta_cancelado = r.tem_wms && !r.cancelado_wms && !!r.data_inicial;
  }
  const todos = lista.map((r) => ({ ...r, situacao: situacaoPedido(r), dias: dias(r.data_pedido, hoje), destino: [r.cidade, r.uf].filter(Boolean).join('/') }))
    // CNPJ digitado com pontuação também acha (compara só os números).
    .filter((r) => !busca || (busca.replace(/\D/g, '').length >= 8 && String(r.cnpj || '').includes(busca.replace(/\D/g, ''))) || [r.pedido, r.pedido_cliente, r.cliente, r.nome_curto, r.cnpj, r.nf, r.cidade, r.transportadora, r.status_wms, r.usuario, r.separador, r.conferente, r.placa, r.motorista, r.exp_wms, r.obs, r.vendedor].some((x) => String(x || '').toUpperCase().includes(busca)))
    .sort((a, b) => String(b.data_pedido || '').localeCompare(String(a.data_pedido || '')));
  const contagem = Object.fromEntries(SITUACOES_PEDIDO.map((s) => [s, todos.filter((r) => r.situacao === s).length]));
  const filtro = String(q.situacao || '');
  const ativos = todos.filter((r) => r.situacao !== 'Cancelado');
  const daSituacao = filtro ? todos.filter((r) => r.situacao === filtro) : todos;
  // Sem liberação comercial: pedidos (não cancelados) sem a data do e-mail do comercial nem a digitada à mão.
  const semLib = daSituacao.filter((r) => !r.lib_comercial && r.situacao !== 'Cancelado');
  return {
    de, ate, filtro_erp: cfg, situacoes: SITUACOES_PEDIDO, contagem, sem_lib_comercial: semLib.length, relib_comercial: daSituacao.filter((r) => r.lib_comercial_qtd > 1).length,
    pedidos: (q.sem_lib === '1' ? semLib : daSituacao).filter((r) => q.relib !== '1' || r.lib_comercial_qtd > 1),
    resumo: { pedidos: ativos.length, valor: Math.round(ativos.reduce((t, r) => t + (r.valor || 0), 0) * 100) / 100, peso: Math.round(ativos.reduce((t, r) => t + (r.peso || 0), 0) * 10) / 10,
      aguardando_nota: contagem['Aguardando nota'], aguardando_mais_dias: todos.filter((r) => r.situacao === 'Aguardando nota' && r.dias > DIAS_PARADA).length,
      integrados: contagem.Integrado, integrados_mais_dias: todos.filter((r) => r.situacao === 'Integrado' && r.dias > DIAS_PARADA).length,
      em_separacao: contagem['Em separação'] + contagem['Em conferência'], separados: contagem.Separado, com_wms: todos.filter((r) => r.tem_wms).length,
      etiquetas: todos.reduce((t, r) => t + (r.qtd_etiquetas || 0), 0) },
  };
}

async function prenotas(req, q = {}) {
  const hoje = hojeSP();
  const lista = [];
  for (const p of await pendentes(req)) {
    const d = p.dados || {};
    const recebida = p.recebido_em ? new Date(p.recebido_em).toISOString().slice(0, 10) : null;
    const desde = d.data_pedido || recebida;
    const x = { pedido: p.numero_pedido, pedido_cliente: d.pedido_mercus || null, data_pedido: d.data_pedido || null, recebida_em: recebida, cliente: d.cliente || null,
      destino: [d.cidade, d.uf].filter(Boolean).join('/'), transportadora: d.transportadora || null, valor: numero(d.valor_faturado), volumes: numero(d.qtd_volumes), peso: numero(d.peso_kg),
      cubagem: numero(d.cubagem_m3), numero_nf: semZeros(p.numero_nf || d.numero_nf), cancelada: d._estatus_pedido === 'C' || d._nf_cancelada === 'S', faturada: false, dias: dias(desde, hoje),
      cif_fob: d.frete_cif_fob || null };
    lista.push({ ...x, situacao: situacaoPrenota(x) });
  }
  // As já faturadas (a pré-nota guardada na nota), dos últimos 60 dias.
  const { rows } = await consultaCliente(req, `SELECT f.id, f.pre_nota, LTRIM(f.numero_nf, '0') AS nf, to_char(f.data_emissao_nf, 'YYYY-MM-DD') AS emissao_nf, f.cliente, f.cliente_documento,
      f.valor_faturado::float AS valor_nf, f.qtd_volumes AS volumes_nf, COALESCE(f.peso_bruto, f.peso_kg)::float AS peso_nf, COALESCE(f.transportadora_cte, f.transportadora) AS transportadora_nf,
      f.cidade, f.uf FROM fretes f WHERE f.pre_nota IS NOT NULL AND f.data_emissao_nf >= CURRENT_DATE - 60 ORDER BY f.data_emissao_nf DESC LIMIT 3000`, []).catch(() => ({ rows: [] }));
  for (const r of rows) {
    const pn = r.pre_nota || {};
    const div = divergencias({ valor: r.valor_nf, volumes: r.volumes_nf, peso: r.peso_nf, transportadora: r.transportadora_nf, cidade: r.cidade, uf: r.uf, cliente_documento: r.cliente_documento }, pn);
    const x = { id: r.id, pedido: pn.numero_pedido || null, data_pedido: pn.data_pedido || null, recebida_em: pn.recebido_em ? String(pn.recebido_em).slice(0, 10) : null, cliente: pn.cliente || r.cliente,
      destino: [pn.cidade || r.cidade, pn.uf || r.uf].filter(Boolean).join('/'), transportadora: pn.transportadora || null, valor: numero(pn.valor_faturado), volumes: numero(pn.qtd_volumes),
      peso: numero(pn.peso_kg), numero_nf: r.nf, emissao_nf: r.emissao_nf, valor_nf: r.valor_nf, faturada: true, divergencias: div,
      dias: pn.data_pedido && r.emissao_nf ? dias(pn.data_pedido, r.emissao_nf) : null };
    lista.push({ ...x, situacao: situacaoPrenota(x) });
  }
  const SIT = ['A faturar', 'Parada sem faturar', 'NF sem XML', 'Faturada, confere', 'Faturada, mudou', 'Cancelada no ERP'];
  const busca = String(q.busca || '').trim().toUpperCase();
  const todos = lista.filter((r) => !busca || [r.pedido, r.pedido_cliente, r.cliente, r.numero_nf, r.destino, r.transportadora].some((x) => String(x || '').toUpperCase().includes(busca)));
  const contagem = Object.fromEntries(SIT.map((s) => [s, todos.filter((r) => r.situacao === s).length]));
  const filtro = String(q.situacao || '');
  const abertas = todos.filter((r) => !r.faturada && !r.cancelada);
  const fat = todos.filter((r) => r.faturada && r.dias != null);
  return {
    situacoes: SIT, contagem, dias_parada: DIAS_PARADA,
    prenotas: (filtro ? todos.filter((r) => r.situacao === filtro) : todos).sort((a, b) => Number(a.faturada) - Number(b.faturada) || (b.dias ?? 0) - (a.dias ?? 0)),
    resumo: { abertas: abertas.length, valor_aberto: Math.round(abertas.reduce((t, r) => t + (r.valor || 0), 0) * 100) / 100, paradas: contagem['Parada sem faturar'],
      com_diferenca: contagem['Faturada, mudou'], dias_ate_faturar: fat.length ? Math.round((fat.reduce((t, r) => t + r.dias, 0) / fat.length) * 10) / 10 : null },
  };
}

module.exports = { historicoObservacao, obsProntas, salvarObsProntas, config, salvarConfig, passaFiltro, salvarObservacao, situacaoPedido, situacaoPrenota, pedidos, prenotas, SITUACOES_PEDIDO, DIAS_PARADA };
