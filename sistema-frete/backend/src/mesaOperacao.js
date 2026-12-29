// Mesa de operação (tela 408): torre de controle dos pedidos. Usa a mesma lista da tela Pedidos (src/pedidos.js: Timeline do
// ERP + planilhas do WMS + liberação comercial + observações + nota, CT-e e entrega) e monta:
//  - indicadores do dia (entrou × saiu, fora do prazo por etapa, fila e capacidade de separação);
//  - o fluxo em colunas (kanban) com o tempo de cada pedido na etapa;
//  - a fila de exceções (regras abaixo), cada uma com dono (Assumir), comentários e Resolver (tabela mesa_tratativas);
//  - a prioridade dos pedidos (tabela mesa_prioridades), que passa na frente nas colunas e nas exceções.
// Exceção resolvida some; se a condição continuar 24 horas depois de resolvida, ela volta.
const pool = require('./db');
const { horas, LIMITE } = require('./relatoriosPedidos');

const agoraSP = () => new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).slice(0, 16);
const hojeSP = () => agoraSP().slice(0, 10);
const somarDias = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Quando o comercial liberou (a última liberação, se o pedido foi liberado de novo); sem e-mail, a liberação do ERP.
const liberado = (p) => (p.lib_comercial_qtd > 1 && p.lib_comercial_ultima > (p.lib_comercial || '') ? p.lib_comercial_ultima : p.lib_comercial) || p.liberado_em || null;
const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

// Colunas do fluxo (as situações da tela Pedidos agrupadas) e quando o pedido entrou em cada uma.
const COLUNAS = [
  { id: 'liberado', nome: 'Liberado', sits: ['Aguardando nota'], desde: (p) => liberado(p) },
  { id: 'integrado', nome: 'Integrado', sits: ['Integrado'], desde: (p) => p.data_inicial || liberado(p) },
  { id: 'separacao', nome: 'Em separação', sits: ['Em separação'], desde: (p) => p.sep_inicio || p.data_inicial },
  { id: 'conferencia', nome: 'Em conferência', sits: ['Em conferência'], desde: (p) => p.conf_inicio || p.sep_fim || p.sep_inicio },
  { id: 'separado', nome: 'Separado', sits: ['Separado'], desde: (p) => p.conf_fim || p.sep_fim || p.exp_fim },
  { id: 'faturado', nome: 'Faturado', sits: ['Faturado', 'Em embarque', 'Coleta pedida'], desde: (p) => (p.emissao_nf ? `${p.emissao_nf} 12:00` : null) },
  { id: 'transito', nome: 'Em trânsito', sits: ['Coletado / em trânsito'], desde: (p) => (p.data_saida ? `${p.data_saida} 12:00` : null) },
  { id: 'entregue', nome: 'Entregue hoje', sits: ['Entregue'], desde: (p) => (p.data_entrega ? `${p.data_entrega} 12:00` : null) },
];
// Limite (horas) de cada coluna para ficar vermelha; amarela a partir de 75% dele.
const LIMITE_COLUNA = { liberado: LIMITE['Aguardando nota'], integrado: LIMITE.Integrado, separacao: LIMITE['Em separação'], conferencia: LIMITE['Em conferência'], separado: LIMITE.Separado, faturado: 24 };
const corDoTempo = (h, lim) => (h == null || lim == null ? 'neutro' : h > lim ? 'vermelho' : h > lim * 0.75 ? 'amarelo' : 'verde');

// Regras da fila de exceções: gravidade 1 (crítica) a 3 (atenção). acao = o que fazer.
const REGRAS = [
  { id: 'separado_sem_nota', nome: 'Separado e sem nota fiscal', grav: 1, acao: 'Cobrar o faturamento',
    testa: (p, h) => p.situacao === 'Separado' && !p.nf && h > LIMITE.Separado },
  { id: 'nf_sem_xml', nome: 'NF emitida no ERP sem o XML', grav: 1, acao: 'Conferir a importação da nota (XML)',
    testa: (p) => p.situacao === 'Separado' && !!p.nf },
  { id: 'entrega_atrasada', nome: 'Entrega atrasada', grav: 1, acao: 'Cobrar a transportadora e avisar o cliente',
    testa: (p, h, hoje) => p.situacao === 'Coletado / em trânsito' && !!p.previsao && p.previsao < hoje },
  { id: 'integrado_parado', nome: 'Integrado e sem separar', grav: 2, acao: 'Priorizar a separação',
    testa: (p, h) => p.situacao === 'Integrado' && h > LIMITE.Integrado },
  { id: 'fora_do_wms', nome: 'Liberado e fora do WMS', grav: 2, acao: 'Conferir a integração do ERP com o WMS',
    testa: (p, h) => p.situacao === 'Aguardando nota' && h > LIMITE['Aguardando nota'] },
  { id: 'separacao_longa', nome: 'Separação passou do limite', grav: 2, acao: 'Ver com o líder da separação o que trava',
    testa: (p, h) => p.situacao === 'Em separação' && h > LIMITE['Em separação'] },
  { id: 'conferencia_longa', nome: 'Conferência passou do limite', grav: 2, acao: 'Liberar a conferência',
    testa: (p, h) => p.situacao === 'Em conferência' && h > LIMITE['Em conferência'] },
  { id: 'faturado_sem_coleta', nome: 'Faturado e sem coleta', grav: 2, acao: 'Pedir a coleta à transportadora',
    testa: (p, h) => ['Faturado', 'Em embarque'].includes(p.situacao) && h > 24 },
  { id: 'sem_separador', nome: 'Em separação sem separador', grav: 3, acao: 'Apontar o separador no WMS',
    testa: (p) => ['Em separação', 'Em conferência'].includes(p.situacao) && !p.separador },
  { id: 'sem_lib_comercial', nome: 'Sem liberação comercial', grav: 3, acao: 'Conferir com o comercial',
    testa: (p) => ['Aguardando nota', 'Integrado', 'Em separação', 'Em conferência', 'Separado'].includes(p.situacao) && !p.lib_comercial },
  { id: 'reliberado', nome: 'Liberado de novo (comercial ou nova expedição no WMS)', grav: 3, acao: 'Conferir com o comercial o motivo da nova liberação',
    testa: (p) => (p.lib_comercial_qtd > 1 || (p.wms_expedicoes || []).length > 1) && ['Aguardando nota', 'Integrado', 'Em separação', 'Em conferência', 'Separado'].includes(p.situacao) },
  { id: 'agendado', nome: 'Pedido agendado', grav: 3, acao: 'Acompanhar a data do agendamento',
    testa: (p) => /AGEND/.test(norm(p.obs)) && !['Entregue', 'Cancelado'].includes(p.situacao) },
];

async function prioridades(nums) {
  if (!nums.length) return new Map();
  const { rows } = await pool.query(`SELECT numero_pedido, motivo, usuario_nome, to_char(criado_em, 'YYYY-MM-DD HH24:MI') AS em FROM mesa_prioridades
    WHERE numero_pedido = ANY($1::text[])`, [nums]).catch(() => ({ rows: [] }));
  return new Map(rows.map((r) => [r.numero_pedido, r]));
}
async function tratativas(chaves) {
  if (!chaves.length) return new Map();
  const { rows } = await pool.query(`SELECT chave, status, responsavel_nome, to_char(assumido_em, 'YYYY-MM-DD HH24:MI') AS assumido_em,
      to_char(resolvido_em, 'YYYY-MM-DD HH24:MI') AS resolvido_em, resolvido_por, resolvido_em < NOW() - INTERVAL '24 hours' AS resolvido_ha_mais_de_dia, comentarios
    FROM mesa_tratativas WHERE chave = ANY($1::text[])`, [chaves]).catch(() => ({ rows: [] }));
  return new Map(rows.map((r) => [r.chave, r]));
}

// O painel inteiro. q: cliente, transportadora, uf, so_prioridade.
async function painel(req, q = {}) {
  const hoje = hojeSP(); const agora = agoraSP();
  // Pedidos dos últimos 60 dias (pela data do pedido) — o que ainda está em aberto e o que andou hoje.
  const r = await require('./pedidos').pedidos(req, { de: somarDias(hoje, -60), ate: hoje });
  const cli = norm(q.cliente); const tr = norm(q.transportadora); const uf = norm(q.uf);
  let lista = r.pedidos.filter((p) => p.situacao !== 'Cancelado'
    && (!cli || norm(p.cliente).includes(cli) || norm(p.nome_curto).includes(cli) || String(p.pedido) === String(q.cliente).trim())
    && (!tr || norm(p.transportadora).includes(tr)) && (!uf || norm(p.uf) === uf));
  const prio = await prioridades(lista.map((p) => String(p.pedido)));
  if (q.so_prioridade === '1') lista = lista.filter((p) => prio.has(String(p.pedido)));

  // Indicadores do dia.
  const doDia = (v) => String(v || '').slice(0, 10) === hoje;
  const abertos = lista.filter((p) => ['Aguardando nota', 'Integrado', 'Em separação', 'Em conferência', 'Separado'].includes(p.situacao));
  const seteDias = somarDias(hoje, -7);
  const separados7 = lista.filter((p) => p.sep_fim && p.sep_fim.slice(0, 10) >= seteDias && p.sep_fim.slice(0, 10) < hoje).length;
  const porDia = Math.round((separados7 / 7) * 10) / 10;
  const aSeparar = lista.filter((p) => ['Aguardando nota', 'Integrado', 'Em separação'].includes(p.situacao));
  const indicadores = {
    liberados_hoje: lista.filter((p) => doDia(liberado(p))).length,
    separados_hoje: lista.filter((p) => doDia(p.sep_fim)).length,
    faturados_hoje: lista.filter((p) => doDia(p.emissao_nf)).length,
    coletados_hoje: lista.filter((p) => doDia(p.data_saida)).length,
    entregues_hoje: lista.filter((p) => doDia(p.data_entrega)).length,
    em_aberto: abertos.length, peso_em_aberto: Math.round(abertos.reduce((t, p) => t + (p.peso || 0), 0)),
    a_separar: aSeparar.length, separados_por_dia: porDia, dias_de_fila: porDia ? Math.round((aSeparar.length / porDia) * 10) / 10 : null,
    risco_entrega: lista.filter((p) => p.situacao === 'Coletado / em trânsito' && p.previsao && p.previsao < hoje).length,
  };
  // Volumes da expedição (etiquetas: uma por caixa). A etiqueta é impressa quando o pedido entra em separação: a partir daí os
  // volumes contam como "na expedição" até a separação/conferência terminar (Separado).
  const vol = (p) => Number(p.qtd_etiquetas) || 0;
  const naExpedicao = lista.filter((p) => ['Em separação', 'Em conferência'].includes(p.situacao));
  // Capacidade de hoje: a do dia (se cadastrada) ou a padrão.
  const cap = await capacidades(hoje);
  const capacidade = cap.hoje ?? cap.padrao;
  const emAndamento = naExpedicao.reduce((t, p) => t + vol(p), 0);
  indicadores.volumes = {
    impressos_hoje: lista.filter((p) => doDia(p.sep_inicio)).reduce((t, p) => t + vol(p), 0),
    impressos_hoje_pedidos: lista.filter((p) => doDia(p.sep_inicio)).length,
    em_andamento: emAndamento, em_andamento_pedidos: naExpedicao.length, sem_volume: naExpedicao.filter((p) => !vol(p)).length,
    separados_hoje: lista.filter((p) => doDia(p.conf_fim || p.sep_fim) && ['Separado', 'Faturado', 'Em embarque', 'Coleta pedida', 'Coletado / em trânsito', 'Entregue'].includes(p.situacao)).reduce((t, p) => t + vol(p), 0),
    aguardando_impressao: lista.filter((p) => ['Aguardando nota', 'Integrado'].includes(p.situacao)).reduce((t, p) => t + vol(p), 0),
    capacidade, capacidade_do_dia: cap.hoje != null, capacidade_padrao: cap.padrao, capacidade_motivo: cap.motivo, capacidade_amanha: cap.amanha,
    pode_mandar: capacidade == null ? null : capacidade - emAndamento,
  };

  // Colunas do fluxo.
  const colunas = COLUNAS.map((c) => {
    const lim = LIMITE_COLUNA[c.id];
    const cartoes = lista.filter((p) => c.sits.includes(p.situacao) && (c.id !== 'entregue' || doDia(p.data_entrega))).map((p) => {
      const h = horas(c.desde(p), agora);
      return { id: p.id, pedido: p.pedido, cliente: p.cliente || p.nome_curto, destino: p.destino || null, peso: p.peso, situacao: p.situacao, horas: h, cor: corDoTempo(h, lim),
        pessoa: c.id === 'conferencia' ? p.conferente : p.separador, transportadora: p.transportadora, prioridade: prio.get(String(p.pedido)) || null, obs: p.obs || null, liberacoes: p.lib_comercial_qtd || 0, volumes: Number(p.qtd_etiquetas) || null, integracoes: p.wms_integracoes || [], expedicoes: p.wms_expedicoes || [] };
    }).sort((a, b) => Number(!!b.prioridade) - Number(!!a.prioridade) || (b.horas ?? -1) - (a.horas ?? -1));
    const tempos = cartoes.map((x) => x.horas).filter((x) => x != null);
    return { id: c.id, nome: c.nome, limite: lim ?? null, total: cartoes.length, fora: cartoes.filter((x) => x.cor === 'vermelho').length, volumes: cartoes.reduce((t, x) => t + (x.volumes || 0), 0),
      media_horas: tempos.length ? Math.round((tempos.reduce((t, x) => t + x, 0) / tempos.length) * 10) / 10 : null, cartoes: cartoes.slice(0, 60) };
  });
  indicadores.fora_do_prazo = Object.fromEntries(colunas.filter((c) => c.limite != null).map((c) => [c.id, c.fora]));

  // Fila de exceções.
  const desdeDe = (p) => (COLUNAS.find((c) => c.sits.includes(p.situacao)) || { desde: () => null }).desde(p);
  const brutas = [];
  for (const p of lista) {
    const h = horas(desdeDe(p), agora);
    for (const rg of REGRAS) {
      if (!rg.testa(p, h ?? 0, hoje)) continue;
      brutas.push({ chave: `${rg.id}:${p.pedido}`, regra: rg.id, nome: rg.nome, gravidade: rg.grav, acao: rg.acao, pedido: p.pedido, id: p.id, cliente: p.cliente || p.nome_curto,
        situacao: p.situacao, horas: h, prioridade: prio.get(String(p.pedido)) || null, obs: p.obs || null, sem_lib: !p.lib_comercial && ['Aguardando nota', 'Integrado', 'Em separação', 'Em conferência', 'Separado'].includes(p.situacao) });
    }
  }
  const trat = await tratativas(brutas.map((e) => e.chave));
  const excecoes = brutas.map((e) => ({ ...e, tratativa: trat.get(e.chave) || null }))
    // Resolvida some; volta se a condição continuar 24 horas depois.
    .filter((e) => !(e.tratativa?.status === 'resolvida' && !e.tratativa.resolvido_ha_mais_de_dia))
    .sort((a, b) => Number(!!b.prioridade) - Number(!!a.prioridade) || a.gravidade - b.gravidade || (b.horas ?? -1) - (a.horas ?? -1));
  const resumo = Object.fromEntries(REGRAS.map((rg) => [rg.id, excecoes.filter((e) => e.regra === rg.id).length]));

  return { agora, indicadores, colunas, excecoes: excecoes.slice(0, 400), total_excecoes: excecoes.length, resumo_excecoes: resumo,
    regras: REGRAS.map(({ id, nome, grav, acao }) => ({ id, nome, gravidade: grav, acao })), limites: LIMITE_COLUNA };
}

// Ficha do pedido: os dados da tela Pedidos, a prioridade e as tratativas.
async function ficha(req, pedido) {
  // Qualquer status do ERP e qualquer data: depois de faturado, o pedido continua abrindo com a linha do tempo inteira.
  const num = String(pedido).trim();
  const r = await require('./pedidos').pedidos(req, { busca: num, de: '2000-01-01', semFiltroErp: true });
  // Pelo nº do pedido; se não achar, pelo nº do Mercus (quando só um pedido tem esse número).
  const mercus = r.pedidos.filter((x) => String(x.pedido_cliente || '').trim() === num);
  const p = r.pedidos.find((x) => String(x.pedido) === num) || (mercus.length === 1 ? mercus[0] : null);
  if (!p) throw Object.assign(new Error(`Pedido ${num} não encontrado: ele não veio na planilha do ERP (Timeline) nem no WMS. Confira o número.`), { status: 404 });
  pedido = p.pedido;
  const prio = (await prioridades([String(pedido)])).get(String(pedido)) || null;
  const { rows: trat } = await pool.query(`SELECT chave, regra, status, responsavel_nome, to_char(assumido_em, 'YYYY-MM-DD HH24:MI') AS assumido_em,
      to_char(resolvido_em, 'YYYY-MM-DD HH24:MI') AS resolvido_em, resolvido_por, comentarios FROM mesa_tratativas WHERE numero_pedido = $1 ORDER BY criado_em DESC`, [String(pedido)]);
  return { pedido: p, prioridade: prio, tratativas: trat.map((t) => ({ ...t, nome: REGRAS.find((x) => x.id === t.regra)?.nome || t.regra })) };
}

// Assumir / comentar / resolver / reabrir uma exceção.
async function tratar(chave, acao, texto, usuario) {
  const [regra, ...resto] = String(chave || '').split(':'); const numero = resto.join(':');
  if (!REGRAS.some((x) => x.id === regra) || !numero) throw Object.assign(new Error('Exceção inválida.'), { status: 400 });
  const nome = usuario?.nome || 'Usuário';
  await pool.query(`INSERT INTO mesa_tratativas (chave, regra, numero_pedido) VALUES ($1, $2, $3) ON CONFLICT (chave) DO NOTHING`, [chave, regra, numero]);
  const com = (t) => JSON.stringify([{ em: agoraSP(), por: nome, texto: t }]);
  if (acao === 'assumir') {
    await pool.query(`UPDATE mesa_tratativas SET status = 'aberta', responsavel_id = $2, responsavel_nome = $3, assumido_em = NOW(), resolvido_em = NULL, resolvido_por = NULL,
      comentarios = comentarios || $4::jsonb WHERE chave = $1`, [chave, usuario?.id || null, nome, com('Assumiu')]);
  } else if (acao === 'soltar') {
    await pool.query(`UPDATE mesa_tratativas SET responsavel_id = NULL, responsavel_nome = NULL, assumido_em = NULL, comentarios = comentarios || $2::jsonb WHERE chave = $1`, [chave, com('Soltou')]);
  } else if (acao === 'comentar') {
    const t = String(texto || '').trim().slice(0, 500);
    if (!t) throw Object.assign(new Error('Escreva o comentário.'), { status: 400 });
    await pool.query('UPDATE mesa_tratativas SET comentarios = comentarios || $2::jsonb WHERE chave = $1', [chave, com(t)]);
  } else if (acao === 'resolver') {
    const t = String(texto || '').trim().slice(0, 500);
    await pool.query(`UPDATE mesa_tratativas SET status = 'resolvida', resolvido_em = NOW(), resolvido_por = $2, comentarios = comentarios || $3::jsonb WHERE chave = $1`,
      [chave, nome, com(t ? `Resolveu: ${t}` : 'Resolveu')]);
  } else if (acao === 'reabrir') {
    await pool.query(`UPDATE mesa_tratativas SET status = 'aberta', resolvido_em = NULL, resolvido_por = NULL, comentarios = comentarios || $2::jsonb WHERE chave = $1`, [chave, com('Reabriu')]);
  } else throw Object.assign(new Error('Ação inválida.'), { status: 400 });
  const { rows: [t] } = await pool.query('SELECT chave, status, responsavel_nome, comentarios FROM mesa_tratativas WHERE chave = $1', [chave]);
  return t;
}

// Prioridade: liga (com o motivo) ou desliga.
async function priorizar(pedido, ligar, motivo, usuario) {
  const n = String(pedido || '').trim();
  if (!n) throw Object.assign(new Error('Informe o pedido.'), { status: 400 });
  if (ligar) {
    await pool.query(`INSERT INTO mesa_prioridades (numero_pedido, motivo, usuario_nome) VALUES ($1, $2, $3)
      ON CONFLICT (numero_pedido) DO UPDATE SET motivo = EXCLUDED.motivo, usuario_nome = EXCLUDED.usuario_nome, criado_em = NOW()`, [n, String(motivo || '').trim().slice(0, 200) || null, usuario?.nome || null]);
  } else await pool.query('DELETE FROM mesa_prioridades WHERE numero_pedido = $1', [n]);
  return { pedido: n, prioridade: !!ligar };
}

// Capacidade da expedição (volumes em separação/conferência ao mesmo tempo): a padrão e a de cada dia (hoje e amanhã).
async function capacidades(hoje) {
  const amanha = somarDias(hoje, 1);
  const { rows: [cfg] } = await pool.query('SELECT capacidade_volumes FROM mesa_config WHERE id = 1').catch(() => ({ rows: [] }));
  const { rows } = await pool.query("SELECT to_char(data, 'YYYY-MM-DD') AS data, volumes, motivo FROM mesa_capacidade_dia WHERE data IN ($1::date, $2::date)", [hoje, amanha]).catch(() => ({ rows: [] }));
  const dia = (d) => rows.find((r) => r.data === d) || null;
  return { padrao: cfg?.capacidade_volumes ?? null, hoje: dia(hoje)?.volumes ?? null, motivo: dia(hoje)?.motivo || null, amanha: dia(amanha)?.volumes ?? null, amanha_motivo: dia(amanha)?.motivo || null };
}
const lerNumero = (valor) => {
  const n = valor === '' || valor == null ? null : Math.round(Number(String(valor).replace(/\./g, '').replace(',', '.')));
  if (n != null && (!Number.isFinite(n) || n < 0 || n > 10000000)) throw Object.assign(new Error('Capacidade inválida.'), { status: 400 });
  return n;
};
// b: { padrao, hoje, hoje_motivo, amanha, amanha_motivo } — vazio no dia volta a valer a padrão.
async function salvarCapacidade(b, usuario) {
  const hoje = hojeSP(); const amanha = somarDias(hoje, 1);
  if ('padrao' in b) await pool.query('UPDATE mesa_config SET capacidade_volumes = $1, usuario_nome = $2, atualizado_em = NOW() WHERE id = 1', [lerNumero(b.padrao), usuario?.nome || null]);
  for (const [data, k] of [[hoje, 'hoje'], [amanha, 'amanha']]) {
    if (!(k in b)) continue;
    const n = lerNumero(b[k]);
    if (n == null) await pool.query('DELETE FROM mesa_capacidade_dia WHERE data = $1', [data]);
    else await pool.query(`INSERT INTO mesa_capacidade_dia (data, volumes, motivo, usuario_nome) VALUES ($1, $2, $3, $4)
      ON CONFLICT (data) DO UPDATE SET volumes = EXCLUDED.volumes, motivo = EXCLUDED.motivo, usuario_nome = EXCLUDED.usuario_nome, atualizado_em = NOW()`,
    [data, n, String(b[`${k}_motivo`] || '').trim().slice(0, 200) || null, usuario?.nome || null]);
  }
  return capacidades(hoje);
}

module.exports = { capacidades, salvarCapacidade, painel, ficha, tratar, priorizar, REGRAS, COLUNAS, corDoTempo };
