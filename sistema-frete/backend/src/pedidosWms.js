// Dados do WMS por pedido (tela Pedidos, 405): status, separação, etiquetas, usuário e cancelamento.
// Hoje entram por planilha exportada do WMS (colunas pelo nome, como na planilha de pedidos da empresa:
// "Número Pedido", "Status/WMS", "Data Inicial", "Usuário", "Data/Imp. Etq", "Qtd. Etiquetas", "Data Início",
// "Data Finalização", "Cancelado Wms", "Liberação Haila/Letícia", "Expedição"). A tabela pedidos_wms é a
// mesma que uma ligação direta com o WMS vai preencher depois (origem = 'planilha' | 'wms').
const XLSX = require('xlsx');
const pool = require('./db');

const dois = (n) => String(n).padStart(2, '0');
const semAcento = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Data e hora: Date do Excel (hora local), número serial, "dd/mm/aaaa hh:mm[:ss]", "aaaa-mm-dd hh:mm" → 'AAAA-MM-DD HH:MM:SS'.
function dataHora(v) {
  if (v == null || v === '') return null;
  // O Excel guarda a hora como fração do dia: 10:20:00 pode chegar como 10:19:59,999. Arredonda para o segundo.
  if (v instanceof Date && !isNaN(v)) v = new Date(Math.round(v.getTime() / 1000) * 1000);
  if (v instanceof Date) return isNaN(v) ? null : `${v.getFullYear()}-${dois(v.getMonth() + 1)}-${dois(v.getDate())} ${dois(v.getHours())}:${dois(v.getMinutes())}:${dois(v.getSeconds())}`;
  if (typeof v === 'number') {
    if (v < 20000 || v > 80000) return null;   // fora de 1954..2119: não é data
    const d = XLSX.SSF.parse_date_code(v);
    return d ? `${d.y}-${dois(d.m)}-${dois(d.d)} ${dois(d.H)}:${dois(d.M)}:${dois(Math.floor(d.S))}` : null;
  }
  const t = String(v).trim();
  let m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  // Ano impossível ("08/05/0026 00:00:00" do relatório Acompanhamento da Separação): não é data.
  if (m && m[3].length === 4 && Number(m[3]) < 1990) return null;
  if (m) { const ano = m[3].length === 2 ? `20${m[3]}` : m[3]; return `${ano}-${dois(m[2])}-${dois(m[1])} ${dois(m[4] || 0)}:${m[5] || '00'}:${m[6] || '00'}`; }
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return `${m[1]}-${m[2]}-${m[3]} ${m[4] || '00'}:${m[5] || '00'}:${m[6] || '00'}`;
  return null;
}
const inteiro = (v) => { if (v == null || v === '' || v instanceof Date) return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) && n >= 0 && n < 1e6 && Number.isInteger(n) ? n : null; };
const simNao = (v) => { const t = semAcento(v); if (!t) return null; if (['s', 'sim', 'x', '1', 'true', 'cancelado', 'y'].includes(t)) return true; if (['n', 'nao', '0', 'false'].includes(t)) return false; return null; };
const texto = (v) => { if (v == null || v instanceof Date) return null; const t = String(v).trim(); return t ? t.slice(0, 120) : null; };
// Número brasileiro: "0,419", "1.234,5", "12%" (ou número do Excel).
const numeroBr = (v) => { if (v == null || v === '' || v instanceof Date) return null; if (typeof v === 'number') return Number.isFinite(v) ? v : null; let t = String(v).replace(/[%\s]/g, ''); if (!t) return null; if (/,/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); const n = Number(t); return Number.isFinite(n) ? n : null; };
// Nome de pessoa (separador, conferente): "APONTAMENTO SEPARAÇÃO" é o nome de um apontamento do WMS, não de uma pessoa.
const pessoa = (v) => { const t = texto(v); return t && !/^APONTAMENTO\b/i.test(semAcento(t).toUpperCase()) ? t : null; };
// "Data Início Conf." do Acompanhamento da Separação: o WMS exporta "08/05/0026 00:00:00" (ano com 00 na frente e sem a hora).
// Só o dia é verdadeiro: lido com o ano corrigido (0026 → 2026) e à meia-noite, que a tela mostra como "só o dia".
const diaQuebrado = (v) => {
  // Salva no Excel, a data quebrada pode virar 08/05/1926 (ou 0026): vale o dia e o mês, no ano 20xx.
  if (v instanceof Date && !isNaN(v) && v.getFullYear() < 1990) return `20${dois(v.getFullYear() % 100)}-${dois(v.getMonth() + 1)}-${dois(v.getDate())} 00:00:00`;
  const m = String(v ?? '').trim().match(/^(\d{1,2})\/(\d{1,2})\/00(\d{2})(?:\s+00:00(?::00)?)?$/);
  return m ? `20${m[3]}-${dois(m[2])}-${dois(m[1])} 00:00:00` : dataHora(v);
};
const pedido = (v) => { const t = String(v ?? '').trim().replace(/\.0+$/, ''); return t ? t.slice(0, 50) : null; };

// Coluna da planilha → campo. Nomes sem acento, sem pontuação e em minúsculas.
const COLUNAS = [
  // No WMS (Imperium) a Carga é o número do pedido do ERP.
  ['numero_pedido', ['numero pedido', 'numero do pedido', 'nr pedido', 'pedido', 'n pedido', 'num pedido', 'cargas', 'carga', 'numero da carga', 'cod carga externo'], pedido],
  ['status', ['status wms', 'status', 'situacao wms', 'situacao expedicao'], texto],
  ['data_inicial', ['data inicial', 'data inicial wms', 'data integracao', 'dth inicio'], dataHora],
  ['usuario', ['usuario'], texto],
  ['separador', ['separador', 'responsavel separacao', 'quem separou', 'nome separador'], pessoa],
  ['etiquetas_impressas_em', ['data imp etq', 'data impressao etiqueta', 'impressao etiquetas', 'data etiqueta'], dataHora],
  // Cada caixa leva uma etiqueta: a "Quantidade de Volumes (CXS)" do Acompanhamento da Separação é a quantidade de etiquetas.
  ['qtd_etiquetas', ['qtd etiquetas', 'quantidade etiquetas', 'qtde etiquetas', 'quantidade de volumes cxs'], inteiro],
  ['separacao_inicio', ['data inicio', 'inicio separacao', 'inicio da separacao', 'data inicio sep'], dataHora],
  ['separacao_fim', ['data finalizacao', 'fim separacao', 'data fim', 'final da separacao', 'fim da separacao', 'data fim sep'], dataHora],
  ['cancelado', ['cancelado wms', 'cancelado'], simNao],
  ['liberacao', ['liberacao haila leticia', 'liberacao', 'liberacao erp'], dataHora],
  ['expedicao', ['expedicao', 'expedicao wms'], texto],
  // Tela Expedição Mercadorias do WMS (consulta automática ou o Exportar dela).
  ['expedicao_numero', ['numero da expedicao', 'numero expedicao', 'n expedicao wms', 'no expedicao wms', 'n expedicao', 'cod expedicao'], texto],
  ['tipo_pedido', ['tipo pedido'], texto],
  ['placa', ['placa'], texto],
  ['motorista', ['motorista'], texto],
  ['itinerario', ['itinerarios', 'itinerario'], texto],
  ['expedicao_fim', ['data final', 'data finalizado', 'dth finalizacao'], dataHora],
  ['conferencia_pct', ['conferencia', 'perc conferencia'], numeroBr],
  ['imprimir', ['imprimir'], simNao],
  ['conferente', ['conferente', 'responsavel conferencia', 'quem conferiu', 'nome conferente'], pessoa],
  ['conferencia_inicio', ['inicio conferencia', 'inicio da conferencia', 'data inicio conferencia', 'data inicio conf'], diaQuebrado],
  ['conferencia_fim', ['fim conferencia', 'fim da conferencia', 'final da conferencia', 'data fim conferencia', 'data fim conf'], dataHora],
];
const CAMPOS = COLUNAS.map(([c]) => c).filter((c) => c !== 'numero_pedido');

// CSV exportado do WMS: ";" sem aspas, em Windows-1252 (ou UTF-8). Um texto com ";" dentro (o nome do produto no "Dados de
// Expedição") empurra as colunas: as colunas depois da coluna de texto mais à direita que transborda (PRODUTO, DESCRIÇÃO...)
// são lidas da direita para a esquerda.
const ehCsv = (b) => !(b[0] === 0x50 && b[1] === 0x4b) && !(b[0] === 0xd0 && b[1] === 0xcf);
function textoDoArquivo(b) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b).replace(/^\uFEFF/, ''); } catch { return new TextDecoder('windows-1252').decode(b); }
}
function lerCsv(buffer, maxLinhas = Infinity) {
  const txt = textoDoArquivo(buffer);
  const sep = (txt.split(/\r?\n/)[0].match(/;/g) || []).length >= (txt.split(/\r?\n/)[0].match(/,/g) || []).length ? ';' : ',';
  const todas = txt.split(/\r?\n/).slice(0, maxLinhas === Infinity ? undefined : maxLinhas + 1).map((l) => l.split(sep).map((c) => c.trim().replace(/^"(.*)"$/, '$1')));
  const tirarVazias = (a) => { const x = [...a]; while (x.length && x[x.length - 1] === '') x.pop(); return x; };
  const cab = tirarVazias(todas[0] || []);
  const iTexto = cab.map(semAcento).reduce((k, h, i) => (/^(produto|dsc produto|descricao|nome produto|observacao)$/.test(h) ? i : k), -1);
  const linhas = [];
  for (const bruta of todas.slice(1)) {
    let c = tirarVazias(bruta);
    if (!c.length) continue;
    if (c.length > cab.length && iTexto >= 0) {
      const extra = c.length - cab.length;
      c = [...c.slice(0, iTexto), c.slice(iTexto, iTexto + extra + 1).join(';'), ...c.slice(iTexto + extra + 1)];
    }
    const o = {}; cab.forEach((h, i) => { o[h] = c[i] ?? null; }); linhas.push(o);
  }
  return { cab, linhas };
}
function lerTabela(buffer, maxLinhas) {
  if (ehCsv(buffer)) return lerCsv(buffer, maxLinhas);
  const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true, ...(maxLinhas ? { sheetRows: maxLinhas + 1 } : {}) });
  const linhas = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: null, raw: true });
  return { cab: linhas.length ? Object.keys(linhas[0]) : (XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 })[0] || []), linhas };
}
// Mais de uma linha do mesmo pedido (Acompanhamento da Separação: uma linha por separador × conferente; Dados de Expedição: uma
// por produto): os nomes juntos, o início mais cedo, o fim mais tarde e, nos outros campos, o primeiro preenchido.
const NOMES_JUNTOS = new Set(['separador', 'conferente']);
const MAIS_CEDO = new Set(['data_inicial', 'separacao_inicio', 'conferencia_inicio', 'etiquetas_impressas_em', 'liberacao']);
const MAIS_TARDE = new Set(['separacao_fim', 'conferencia_fim', 'expedicao_fim']);
function juntar(a, b) {
  for (const [k, v] of Object.entries(b)) {
    if (v == null) continue;
    if (a[k] == null) { a[k] = v; continue; }
    if (NOMES_JUNTOS.has(k)) { const n = [...new Set([...String(a[k]).split(', '), v])]; a[k] = n.join(', ').slice(0, 200); } else if (MAIS_CEDO.has(k)) { if (v < a[k]) a[k] = v; } else if (MAIS_TARDE.has(k)) { if (v > a[k]) a[k] = v; }
  }
  return a;
}

// Lê a planilha: devolve as linhas por pedido e o que não deu para ler (valor que não é do tipo da coluna).
function lerPlanilha(buffer) {
  const { cab, linhas } = lerTabela(buffer);
  if (!linhas.length) throw Object.assign(new Error('A planilha está vazia.'), { status: 400 });
  const achar = (nomes) => cab.find((h) => nomes.includes(semAcento(h)));
  const mapa = COLUNAS.map(([campo, nomes, conv]) => ({ campo, col: achar(nomes), conv })).filter((m) => m.col);
  // Exportar da tela do WMS: "Cargas" é o pedido e "Expedição" é o número da expedição (não o tipo do ERP).
  const colPedido = mapa.find((m) => m.campo === 'numero_pedido')?.col;
  if (['cargas', 'carga'].includes(semAcento(colPedido))) mapa.forEach((m) => { if (m.campo === 'expedicao') { m.campo = 'expedicao_numero'; m.conv = texto; } });
  if (!mapa.some((m) => m.campo === 'numero_pedido')) throw Object.assign(new Error('Não achei a coluna "Número Pedido".'), { status: 400 });
  if (mapa.length < 2) throw Object.assign(new Error('A planilha não tem nenhuma coluna do WMS (Situação Wms ou Status/WMS, Data Inicial, Usuário, Data/Imp. Etq, Qtd. Etiquetas, Início/Final da Separação ou Data Início/Finalização, Cancelado Wms).'), { status: 400 });
  const invalidos = {}; const preenchidos = {};
  const integracoes = new Map();
  const colIntegracao = (() => { const m = mapa.find((x) => x.campo === 'data_inicial'); return m && semAcento(m.col) !== 'dth inicio'; })();
  const porPedido = new Map();
  for (const l of linhas) {
    const o = {};
    for (const { campo, col, conv } of mapa) {
      const bruto = l[col];
      o[campo] = conv(bruto);
      if (bruto != null && String(bruto).trim() !== '') preenchidos[campo] = (preenchidos[campo] || 0) + 1;
      if (o[campo] == null && bruto != null && String(bruto).trim() !== '' && campo !== 'numero_pedido' && conv !== pessoa) invalidos[campo] = (invalidos[campo] || 0) + 1;
    }
    // Sem a coluna Cancelado Wms (relatórios do WMS em CSV): o cancelamento vem da situação (CANCELADO / CANCELADA).
    if (o.status && o.cancelado == null && !mapa.some((m) => m.campo === 'cancelado')) o.cancelado = /CANCELAD/i.test(o.status);
    // Datas de integração (Data Integração / Data Inicial; não o DTH_INICIO do Dados de Expedição, que é o início da expedição).
    if (o.numero_pedido && o.data_inicial && colIntegracao) { if (!integracoes.has(o.numero_pedido)) integracoes.set(o.numero_pedido, new Set()); integracoes.get(o.numero_pedido).add(String(o.data_inicial).slice(0, 10)); }
    if (o.numero_pedido) porPedido.set(o.numero_pedido, porPedido.has(o.numero_pedido) ? juntar(porPedido.get(o.numero_pedido), o) : o);
  }
  // Coluna em que a maioria dos valores não é do tipo dela (ex.: "Qtd. Etiquetas" com datas): as colunas estão
  // deslocadas e as outras também podem estar trocadas sem dar para perceber. Não grava nada.
  const trocadas = Object.keys(invalidos).filter((c) => invalidos[c] > 0.5 * preenchidos[c]);
  if (trocadas.length) {
    const nome = (c) => mapa.find((m) => m.campo === c)?.col || c;
    throw Object.assign(new Error(`As colunas da planilha parecem deslocadas: ${trocadas.map((c) => `"${nome(c)}" (${invalidos[c]} de ${preenchidos[c]} valores não são do tipo da coluna)`).join(', ')}. Nada foi gravado. Confira se cada coluna traz o dado do título dela.`), { status: 400, invalidos });
  }
  return { linhas: [...porPedido.values()], total: linhas.length, colunas: mapa.map((m) => ({ campo: m.campo, coluna: m.col })), invalidos,
    integracoes: [...integracoes].flatMap(([n, ds]) => [...ds].map((d) => [n, d])) };
}

// Expedição nova (2ª liberação pelo WMS): o pedido que já tinha uma expedição e aparece numa outra foi liberado de novo.
// Cada par pedido/expedição fica em pedidos_wms_expedicoes. Na mesma leitura, a expedição que vale é a ativa (não cancelada) e,
// entre elas, a de número maior (a mais nova).
const expNum = (x) => Number(String(x || '').replace(/\D/g, '')) || 0;
const melhor = (a, b) => (!!a.cancelado !== !!b.cancelado ? (a.cancelado ? b : a) : expNum(b.expedicao_numero) > expNum(a.expedicao_numero) ? b : a);
// Campos da expedição antiga que não valem para a nova (impressão, separação, conferência, OS e apontamento).
const DA_EXPEDICAO = ['usuario', 'etiquetas_impressas_em', 'impressao_tipo', 'qtd_etiquetas', 'separacao_inicio', 'separacao_fim', 'separador', 'conferente',
  'conferencia_inicio', 'conferencia_fim', 'conferencia_pct', 'expedicao_fim', 'imprimir', 'box', 'etq_conferidas', 'etq_pendentes', 'etq_pendentes_lista',
  'conf_lida_em', 'os_consultada_em', 'apont_consultado_em', 'placa', 'motorista', 'itinerario'];
async function registrarExpedicoes(linhas) {
  const pares = linhas.filter((l) => l.numero_pedido && l.expedicao_numero);
  if (!pares.length) return { novas: [] };
  // O que estava gravado antes desta leitura.
  const { rows: antes } = await pool.query('SELECT numero_pedido, expedicao_numero, cancelado FROM pedidos_wms WHERE numero_pedido = ANY($1::text[])',
    [[...new Set(pares.map((l) => String(l.numero_pedido)))]]).catch(() => ({ rows: [] }));
  const { rows } = await pool.query(`INSERT INTO pedidos_wms_expedicoes (numero_pedido, expedicao_numero, data_inicial, cancelada)
      SELECT * FROM UNNEST($1::text[], $2::text[], $3::timestamp[], $4::boolean[])
    ON CONFLICT (numero_pedido, expedicao_numero) DO UPDATE SET cancelada = COALESCE(EXCLUDED.cancelada, pedidos_wms_expedicoes.cancelada),
      data_inicial = COALESCE(pedidos_wms_expedicoes.data_inicial, EXCLUDED.data_inicial)
    RETURNING numero_pedido, expedicao_numero, (xmax = 0) AS nova`,
  [pares.map((l) => String(l.numero_pedido)), pares.map((l) => String(l.expedicao_numero)), pares.map((l) => l.data_inicial ?? null), pares.map((l) => l.cancelado ?? null)])
    .catch((e) => { console.error('[pedidos WMS] expedições:', e.message); return { rows: [] }; });
  return { antes: new Map(antes.map((r) => [String(r.numero_pedido), r])), novas: rows.filter((r) => r.nova) };
}

// Grava (célula vazia não apaga o que já estava).
async function gravar(linhasTodas, origem = 'planilha') {
  if (!linhasTodas.length) return 0;
  const reg = await registrarExpedicoes(linhasTodas);
  // Um pedido por vez no INSERT (o WMS pode trazer a expedição cancelada e a nova do mesmo pedido).
  const porPedido = new Map();
  for (const l of linhasTodas) { const k = String(l.numero_pedido); porPedido.set(k, porPedido.has(k) ? melhor(porPedido.get(k), l) : l); }
  let linhas = [...porPedido.values()];
  if (reg.antes?.size) {
    // A expedição antiga cancelada não volta por cima da nova que já está gravada.
    linhas = linhas.filter((l) => { const a = reg.antes.get(String(l.numero_pedido)); return !(l.cancelado && a?.expedicao_numero && l.expedicao_numero && String(a.expedicao_numero) !== String(l.expedicao_numero) && !a.cancelado); });
    // Trocou de expedição (2ª liberação): limpa o que era da expedição anterior antes de gravar a nova.
    const trocou = linhas.filter((l) => { const a = reg.antes.get(String(l.numero_pedido)); return a?.expedicao_numero && l.expedicao_numero && String(a.expedicao_numero) !== String(l.expedicao_numero) && !l.cancelado; })
      .map((l) => String(l.numero_pedido));
    if (trocou.length) {
      await pool.query(`UPDATE pedidos_wms SET ${DA_EXPEDICAO.map((c) => `${c} = NULL`).join(', ')}, cancelado = FALSE WHERE numero_pedido = ANY($1::text[])`, [trocou]);
      // O "Emiti" da Mesa era da expedição anterior: o pedido volta a esperar as etiquetas.
      await pool.query('DELETE FROM mesa_emissoes WHERE numero_pedido = ANY($1::text[])', [trocou]).catch(() => null);
      console.log(`[pedidos WMS] ${trocou.length} pedido(s) em nova expedição (liberados de novo): ${trocou.slice(0, 20).join(', ')}`);
    }
  }
  if (!linhas.length) return 0;
  const arr = (c) => linhas.map((l) => l[c] ?? null);
  const tipos = { status: 'text', data_inicial: 'timestamp', usuario: 'text', etiquetas_impressas_em: 'timestamp', qtd_etiquetas: 'int', separacao_inicio: 'timestamp',
    separacao_fim: 'timestamp', cancelado: 'boolean', liberacao: 'timestamp', expedicao: 'text', expedicao_numero: 'text', tipo_pedido: 'text', placa: 'text',
    motorista: 'text', itinerario: 'text', expedicao_fim: 'timestamp', conferencia_pct: 'numeric', imprimir: 'boolean', separador: 'text',
    conferente: 'text', conferencia_inicio: 'timestamp', conferencia_fim: 'timestamp' };
  const params = [arr('numero_pedido'), ...CAMPOS.map(arr), origem];
  const { rowCount } = await pool.query(
    `INSERT INTO pedidos_wms (numero_pedido, ${CAMPOS.join(', ')}, origem, atualizado_em)
     SELECT *, $${CAMPOS.length + 2}::text, NOW() FROM UNNEST($1::text[], ${CAMPOS.map((c, i) => `$${i + 2}::${tipos[c]}[]`).join(', ')})
     ON CONFLICT (numero_pedido) DO UPDATE SET ${CAMPOS.map((c) => (tipos[c] === 'timestamp'
    // Data sem hora (ex.: "Data Integração") não troca a mesma data já gravada com hora (ex.: DTH_INICIO do Dados de Expedição).
    ? `${c} = CASE WHEN EXCLUDED.${c}::time = '00:00' AND EXCLUDED.${c}::date = pedidos_wms.${c}::date THEN pedidos_wms.${c} ELSE COALESCE(EXCLUDED.${c}, pedidos_wms.${c}) END`
    : `${c} = COALESCE(EXCLUDED.${c}, pedidos_wms.${c})`)).join(', ')},
       origem = EXCLUDED.origem, atualizado_em = NOW()`, params);
  return rowCount;
}

// Colunas que só existem em planilha do WMS (a Timeline do ERP também tem Expedição e Liberação, que não contam).
const SO_DO_WMS = new Set(['status', 'data_inicial', 'usuario', 'separador', 'etiquetas_impressas_em', 'qtd_etiquetas', 'separacao_inicio', 'separacao_fim', 'cancelado',
  'expedicao_numero', 'placa', 'motorista', 'itinerario', 'expedicao_fim', 'conferencia_pct', 'imprimir', 'conferente', 'conferencia_inicio', 'conferencia_fim']);
// Que planilha é: 'erp' (Timeline de pedidos: NR_PEDIDO), 'wms' (Número Pedido/Cargas e colunas do WMS) ou as duas coisas.
function tipoDaPlanilha(buffer) {
  const cab = lerTabela(buffer, 2).cab.map(semAcento);
  const erp = cab.includes('nr pedido');
  const wms = COLUNAS.some(([campo, nomes]) => SO_DO_WMS.has(campo) && cab.some((h) => nomes.includes(h)));
  return { erp, wms };
}

// Guarda as datas de integração no WMS; devolve quantos pedidos ganharam uma data nova além da que já tinham (2ª liberação).
async function registrarIntegracoes(pares) {
  if (!pares?.length) return 0;
  // A subconsulta enxerga só as datas de antes deste INSERT: data nova num pedido que já tinha outra = liberado de novo.
  const { rows } = await pool.query(`WITH novas AS (
      INSERT INTO pedidos_wms_integracoes (numero_pedido, data) SELECT * FROM UNNEST($1::text[], $2::date[]) ON CONFLICT DO NOTHING RETURNING numero_pedido)
    SELECT COUNT(DISTINCT n.numero_pedido)::int AS n FROM novas n WHERE EXISTS (SELECT 1 FROM pedidos_wms_integracoes i WHERE i.numero_pedido = n.numero_pedido)`,
  [pares.map((p) => p[0]), pares.map((p) => p[1])]).catch((e) => { console.error('[pedidos WMS] datas de integração:', e.message); return { rows: [{ n: 0 }] }; });
  return rows[0]?.n || 0;
}
// Datas de integração de cada pedido (mais de uma = liberado de novo).
async function integracoesDos(numeros) {
  const ids = [...new Set((numeros || []).filter(Boolean).map(String))];
  if (!ids.length) return new Map();
  const { rows } = await pool.query(`SELECT numero_pedido, array_agg(to_char(data, 'YYYY-MM-DD') ORDER BY data) AS datas FROM pedidos_wms_integracoes
    WHERE numero_pedido = ANY($1::text[]) GROUP BY numero_pedido`, [ids]).catch(() => ({ rows: [] }));
  return new Map(rows.map((r) => [r.numero_pedido, r.datas]));
}

async function importar(buffer) {
  const r = lerPlanilha(buffer);
  const gravados = await gravar(r.linhas);
  const novas = await registrarIntegracoes(r.integracoes);
  return { total: r.total, pedidos: r.linhas.length, gravados, colunas: r.colunas, invalidos: r.invalidos, reintegrados: novas };
}

// Expedições de cada pedido no WMS, na ordem (mais de uma = liberado de novo pelo WMS).
async function expedicoesDos(numeros) {
  const ids = [...new Set((numeros || []).filter(Boolean).map(String))];
  if (!ids.length) return new Map();
  const { rows } = await pool.query(`SELECT numero_pedido, json_agg(json_build_object('exp', expedicao_numero, 'em', to_char(COALESCE(data_inicial, visto_em), 'YYYY-MM-DD HH24:MI'),
      'cancelada', cancelada) ORDER BY COALESCE(data_inicial, visto_em), expedicao_numero) AS lista
    FROM pedidos_wms_expedicoes WHERE numero_pedido = ANY($1::text[]) GROUP BY numero_pedido`, [ids]).catch(() => ({ rows: [] }));
  return new Map(rows.map((r) => [r.numero_pedido, r.lista]));
}

module.exports = { dataHora, numeroBr, lerPlanilha, lerCsv, lerTabela, gravar, importar, tipoDaPlanilha, integracoesDos, registrarIntegracoes, expedicoesDos, registrarExpedicoes, COLUNAS };
