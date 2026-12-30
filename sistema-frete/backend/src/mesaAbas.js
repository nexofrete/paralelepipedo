// Mesa de operação (408), visão em abas: as tarefas da mesa, cada uma com uma lista e uma ação.
//  1 Integrados sem e-mail do comercial — no WMS (ou liberados ainda fora dele) sem a liberação comercial: cobrar o comercial.
//  2 Integrados liberados pelo comercial — prontos para emitir as etiquetas, na ordem certa, com "até aqui cabe" (capacidade − em
//    processo no controle de volumetria: do cartão 3 até ter nota e mapa). [Emiti] registra quem emitiu e quando (mesa_emissoes); os volumes só contam na capacidade quando o pedido entra em
//    separação no WMS. Observação de pagamento/bloqueio/segurar = bloqueado (fora do "cabe").
//  3 Em separação sem separador — ninguém deu entrada na separação (apontamento) ainda.
//  4 Em separação com separador — pelo tempo de separação.
//  5 Em conferência — em conferência e separados ainda sem conferência.
//  6 Finalizados — conferidos / finalizados no WMS e ainda sem nota fiscal (copiar a lista para o faturamento).
//  7 Cancelados — cancelados (WMS ou ERP) que já tinham sido emitidos ou estavam no WMS.
// Em cada aba: motivo (frases prontas por aba, editáveis), Resolvido (some; volta no dia seguinte se continuar), limite em horas
// para ficar vermelho (editável). Tabelas: mesa_emissoes, mesa_pendencias, mesa_config.motivos/limites.
const pool = require('./db');
const { horas } = require('./relatoriosPedidos');

const agoraSP = () => new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).slice(0, 16);
const hojeSP = () => agoraSP().slice(0, 10);
const somarDias = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
const liberado = (p) => (p.lib_comercial_qtd > 1 && p.lib_comercial_ultima > (p.lib_comercial || '') ? p.lib_comercial_ultima : p.lib_comercial) || p.liberado_em || null;
const vol = (p) => Number(p.qtd_etiquetas) || 0;
// Volumes do pedido na volumetria: as etiquetas do WMS; sem elas, os volumes da nota/planilha.
const volVolumetria = (p) => Number(p.qtd_etiquetas) || Number(p.volumes) || 0;

// Volumetria coletada no dia: as notas de cada mapa de carregamento com a data do mapa (DT_REFERENCIA_MAPA, que vira a data da
// coleta) no dia, somando os volumes das notas; um item por mapa.
async function coletadoNoDia(dia) {
  const { rows } = await pool.query(`SELECT TRIM(f.numero_mapa) AS mapa, MAX(f.mapa_descricao) AS descricao,
      MAX(COALESCE(f.mapa_transportadora, f.transportadora_cte, f.transportadora, f.transportadora_nfe)) AS transportadora,
      COUNT(*)::int AS notas, COALESCE(SUM(f.qtd_volumes), 0)::int AS volumes, COALESCE(SUM(COALESCE(f.peso_bruto, f.peso_kg)), 0)::float AS peso
    FROM fretes f WHERE f.frete_principal_id IS NULL AND NULLIF(TRIM(f.numero_mapa), '') IS NOT NULL AND f.nf_entrada IS NOT TRUE
      AND f.nf_cancelada IS NOT TRUE AND COALESCE(f.mapa_data_referencia, f.data_coleta) = $1::date
    GROUP BY TRIM(f.numero_mapa) ORDER BY TRIM(f.numero_mapa)`, [dia]).catch((e) => { console.error('[mesa coletado]', e.message); return { rows: [] }; });
  return { dia, volumes: rows.reduce((t, x) => t + x.volumes, 0), notas: rows.reduce((t, x) => t + x.notas, 0), peso: Math.round(rows.reduce((t, x) => t + x.peso, 0) * 10) / 10, mapas: rows };
}
// Data do agendamento escrita na observação ("AGENDADO 23/12", "agendar p/ 05/01/2027", "agendado hoje"): AAAA-MM-DD ou null.
function dataAgenda(obs, hoje) {
  const t = norm(obs); if (!/AGEND/.test(t)) return null;
  const m = t.match(/AGEND[A-Z]*[^0-9]{0,20}(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?/);
  if (!m) return /AGEND[A-Z]*\W{0,5}(PARA\W+)?HOJE/.test(t) ? hoje : null;
  const dd = Number(m[1]); const mm = Number(m[2]); if (dd < 1 || dd > 31 || mm < 1 || mm > 12) return null;
  let aa = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : Number(hoje.slice(0, 4));
  let d = `${aa}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  // Sem o ano: uma data mais de 2 meses no passado é do ano que vem (ex.: em dezembro, "05/01").
  if (!m[3] && d < somarDias(hoje, -60)) { aa += 1; d = `${aa}-${d.slice(5)}`; }
  return d;
}
const finalizadoWms = (p) => /CONFERIDO|FINALIZ/.test(norm(p.status_wms));

// As abas: 1 integrados sem e-mail do comercial, 2 integrados liberados pelo comercial (emitir as etiquetas), 3 em separação sem
// separador (ninguém deu entrada), 4 em separação com separador, 5 em conferência (e separados sem conferência), 6 finalizados no
// WMS aguardando a nota fiscal e 7 cancelados (a ordem do fluxo do WMS).
const ABAS = [
  { id: 'sem_lib', nome: 'Integrados sem e-mail do comercial' },
  { id: 'emitir', nome: 'Integrados liberados pelo comercial' },
  { id: 'sep_sem', nome: 'Em separação sem separador' },
  { id: 'sep_com', nome: 'Em separação com separador' },
  { id: 'nao_conferiu', nome: 'Em conferência' },
  { id: 'nao_faturou', nome: 'Finalizados (aguardando nota)' },
  { id: 'cancelados', nome: 'Cancelados' },
];
const LIMITES_PADRAO = { sem_lib: 24, emitir: 24, sep_sem: 2, sep_com: 4, nao_conferiu: 4, nao_faturou: 8, cancelados: 0 };
const MOTIVOS_PADRAO = {
  sem_lib: ['Cobrado o comercial', 'Aguardando pagamento', 'Pedido em análise de crédito', 'Liberado por telefone / WhatsApp', 'Cliente pediu para segurar'],
  emitir: ['Aguardando pagamento', 'Cliente pediu para segurar', 'Agendado para outro dia', 'Faturar junto com outro pedido', 'Falta de produto'],
  sep_sem: ['Separador não apontado no WMS', 'Sem separador disponível', 'Aguardando reposição', 'Prioridade de outro pedido'],
  sep_com: ['Falta de produto', 'Produto avariado', 'Pedido grande (mais de um dia)', 'Endereço errado no WMS', 'Separador remanejado'],
  nao_conferiu: ['Sem conferente disponível', 'Divergência na conferência', 'Aguardando reposição', 'Volume aberto para conferir'],
  nao_faturou: ['Aguardando faturamento', 'Erro no pedido (ERP)', 'Aguardando pagamento', 'Problema fiscal / cadastro do cliente', 'Faturar junto com outro pedido'],
  cancelados: ['Etiquetas canceladas no WMS', 'Separação desfeita', 'Mercadoria devolvida ao estoque', 'Cancelamento confirmado com o comercial'],
};
// Observação que segura o pedido (não entra no "cabe" da emissão).
const BLOQUEIO = /PAGAMENTO|BLOQUE|SEGURAR|NAO ENVIAR|NAO EMITIR|AGUARDANDO O CLIENTE|AGUARDANDO CLIENTE/;

// Ajustes: faturado sem mapa há mais de N dias sai da volumetria (e vira alerta; 0 = nunca sai); fim do expediente (hora) para a
// previsão do dia; aviso "pode liberar" quando cabem pelo menos N volumes.
const AJUSTES_PADRAO = { dias_sem_mapa: 5, fim_expediente: 18, aviso_liberar: 20 };
const AJUSTES_FAIXA = { dias_sem_mapa: [0, 60], fim_expediente: [1, 24], aviso_liberar: [1, 100000] };
async function config() {
  const { rows: [c] } = await pool.query('SELECT motivos, limites, ajustes FROM mesa_config WHERE id = 1').catch(() => ({ rows: [] }));
  return { motivos: { ...MOTIVOS_PADRAO, ...(c?.motivos || {}) }, limites: { ...LIMITES_PADRAO, ...(c?.limites || {}) }, ajustes: { ...AJUSTES_PADRAO, ...(c?.ajustes || {}) } };
}
async function salvarConfig(b, usuario) {
  const atual = await config();
  const motivos = { ...atual.motivos }; const limites = { ...atual.limites };
  for (const a of ABAS) {
    if (b.motivos && a.id in b.motivos) {
      const vistas = new Set();
      motivos[a.id] = (Array.isArray(b.motivos[a.id]) ? b.motivos[a.id] : String(b.motivos[a.id] || '').split(/\r?\n/))
        .map((t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 80)).filter((t) => t && !vistas.has(t.toUpperCase()) && vistas.add(t.toUpperCase())).slice(0, 30);
    }
    if (b.limites && a.id in b.limites) {
      const n = Number(String(b.limites[a.id]).replace(',', '.'));
      if (!Number.isFinite(n) || n < 0 || n > 720) throw Object.assign(new Error(`Limite inválido em ${a.nome}.`), { status: 400 });
      limites[a.id] = n;
    }
  }
  const ajustes = { ...atual.ajustes };
  for (const [k, [mn, mx]] of Object.entries(AJUSTES_FAIXA)) {
    if (!b.ajustes || !(k in b.ajustes)) continue;
    const n = Number(String(b.ajustes[k]).replace(',', '.'));
    if (!Number.isFinite(n) || n < mn || n > mx) throw Object.assign(new Error(`Valor inválido em ${k.replace(/_/g, ' ')} (de ${mn} a ${mx}).`), { status: 400 });
    ajustes[k] = n;
  }
  await pool.query('UPDATE mesa_config SET motivos = $1, limites = $2, ajustes = $3, usuario_nome = $4, atualizado_em = NOW() WHERE id = 1', [JSON.stringify(motivos), JSON.stringify(limites), JSON.stringify(ajustes), usuario?.nome || null]);
  return config();
}

// A visão em abas. q: aba (qual lista devolver inteira), busca (cliente, nº do pedido, nº do Mercus ou vendedor).
async function abas(req, q = {}) {
  const hoje = hojeSP(); const agora = agoraSP();
  // so_lista (busca no cartão Todos): só a lista achada, sem refazer as abas, os números do topo e os alertas (a tela mantém os
  // da última leitura). Bem mais rápido para quem digita o número do pedido.
  const soLista = q.so_lista === '1' && q.aba === 'todos' && !!String(q.busca || '').trim();
  const r = soLista ? { pedidos: [] } : await require('./pedidos').pedidos(req, { de: somarDias(hoje, -60), ate: hoje });
  const busca = norm(q.busca);
  // Também pelo pedido do Mercus (PEDIDO_CLIENTE; o número, sem o texto) e pelo vendedor.
  const buscaNum = String(q.busca || '').trim().replace(/\D/g, '');
  const mercusDe = (p) => (String(p.pedido_cliente || '').match(/\d+/) || [''])[0];
  const todos = r.pedidos.filter((p) => (!busca || String(p.pedido) === String(q.busca).trim() || norm(p.cliente).includes(busca) || norm(p.nome_curto).includes(busca)
      || (buscaNum && buscaNum === String(q.busca).trim() && mercusDe(p) === buscaNum) || norm(p.vendedor).includes(busca))
    // Só os liberados de novo: mais de um e-mail de liberação do comercial ou mais de uma data de integração no WMS.
    && (q.reint !== '1' || (p.wms_integracoes || []).length > 1 || (p.lib_comercial_qtd || 0) > 1));
  const nums = todos.map((p) => String(p.pedido));
  const cfg = await config();
  const { rows: emis } = await pool.query(`SELECT numero_pedido, to_char(emitido_em, 'YYYY-MM-DD HH24:MI') AS em, usuario_nome FROM mesa_emissoes WHERE numero_pedido = ANY($1::text[])`, [nums]).catch(() => ({ rows: [] }));
  const emitido = new Map(emis.map((e) => [e.numero_pedido, e]));
  const { rows: pend } = await pool.query(`SELECT chave, motivo, motivo_por, to_char(motivo_em, 'YYYY-MM-DD HH24:MI') AS motivo_em,
      resolvido_em IS NOT NULL AND resolvido_em::date = CURRENT_DATE AS resolvido_hoje FROM mesa_pendencias WHERE numero_pedido = ANY($1::text[])`, [nums]).catch(() => ({ rows: [] }));
  const pendencia = new Map(pend.map((x) => [x.chave, x]));
  const { rows: prio } = await pool.query('SELECT numero_pedido, motivo FROM mesa_prioridades WHERE numero_pedido = ANY($1::text[])', [nums]).catch(() => ({ rows: [] }));
  const prioridade = new Map(prio.map((x) => [x.numero_pedido, x]));

  // Controle de volumetria: o pedido passa a contar quando chega ao cartão 3 (a mesa imprimiu as etiquetas e ele entrou em
  // separação no WMS) e só sai quando tem o número da nota fiscal E o número do mapa de carregamento (ou é cancelado).
  // Pode liberar = capacidade configurada − volumes em processo. Conta sempre a lista inteira (a busca não muda o número).
  const caps = await require('./mesaOperacao').capacidades(hoje);
  const capacidade = caps.hoje ?? caps.padrao;
  const etapaVol = (p) => {
    if (p.situacao === 'Cancelado' || (p.nf && p.mapa)) return null;
    if (p.situacao === 'Em separação') return 'separacao';
    if (p.situacao === 'Em conferência' || (p.situacao === 'Separado' && p.sep_fim && !p.conf_fim && !finalizadoWms(p))) return 'conferencia';
    if (p.situacao === 'Separado') return p.nf ? 'mapa' : 'nota';
    // Já com a nota e sem o mapa (ainda na empresa): Faturado, Em embarque, Coleta pedida. Coletado/entregue já saiu.
    if (['Faturado', 'Em embarque', 'Coleta pedida'].includes(p.situacao) && (p.tem_wms || p.sep_inicio || p.etiquetas_em)) return p.nf ? 'mapa' : 'nota';
    return null;
  };
  const ETAPAS_VOL = { separacao: 'Em separação', conferencia: 'Em conferência', nota: 'Aguardando a nota', mapa: 'Com nota, sem mapa' };
  const volumetria = { etapas: Object.fromEntries(Object.keys(ETAPAS_VOL).map((k) => [k, { nome: ETAPAS_VOL[k], volumes: 0, pedidos: 0 }])), pedidos: [] };
  // Faturado sem mapa há mais de N dias (ajuste): sai da contagem e vai para a lista de alerta (não prende a volumetria).
  const semMapa = [];
  const diasSemMapa = Number(cfg.ajustes.dias_sem_mapa) || 0;
  for (const p of r.pedidos) {
    const e = etapaVol(p); if (!e) continue;
    if (e === 'mapa' && diasSemMapa > 0 && p.emissao_nf && p.emissao_nf <= somarDias(hoje, -diasSemMapa)) {
      semMapa.push({ pedido: p.pedido, cliente: p.cliente || p.nome_curto, nf: p.nf, emissao_nf: p.emissao_nf, volumes: volVolumetria(p) || null, transportadora: p.transportadora || null,
        dias: Math.round((Date.parse(`${hoje}T12:00:00Z`) - Date.parse(`${p.emissao_nf}T12:00:00Z`)) / 864e5) });
      continue;
    }
    volumetria.etapas[e].volumes += volVolumetria(p); volumetria.etapas[e].pedidos += 1;
    volumetria.pedidos.push({ pedido: p.pedido, cliente: p.cliente || p.nome_curto, etapa: ETAPAS_VOL[e], volumes: volVolumetria(p) || null, nf: p.nf || null, mapa: p.mapa || null });
  }
  const emAndamento = Object.values(volumetria.etapas).reduce((t, x) => t + x.volumes, 0);
  const naExpedicao = volumetria.pedidos;
  const podeMandar = capacidade == null ? null : capacidade - emAndamento;
  const coletadoHoje = soLista ? { mapas: [], notas: 0, volumes: 0 } : await coletadoNoDia(hoje);

  const linha = (aba, p, desde, extra = {}) => {
    const h = horas(desde, agora); const lim = cfg.limites[aba];
    const pd = pendencia.get(`${aba}:${p.pedido}`);
    return { chave: `${aba}:${p.pedido}`, id: p.id, pedido: p.pedido, // O nome do cliente (NM_CLIENTE); o NM_CURTO da Timeline às vezes é o grupo/rede, vai à parte.
      cliente: p.cliente || p.nome_curto, nome_curto: p.nome_curto || null, cliente_completo: p.cliente, volumes: vol(p) || null, peso: p.peso, valor: p.valor ?? null, vendedor: p.vendedor || null, mercus: (String(p.pedido_cliente || '').match(/\d+/) || [null])[0],
      situacao: p.situacao, status_wms: p.status_wms, desde, horas: h, vermelho: lim > 0 && h != null && h > lim, obs: p.obs || null, obs_por: p.obs_por || null, obs_em: p.obs_em || null, obs_qtd: p.obs_qtd || 0, separador: p.separador, conferente: p.conferente,
      nf: p.nf, prioridade: prioridade.get(String(p.pedido))?.motivo ?? (prioridade.has(String(p.pedido)) ? '' : null), emitido: emitido.get(String(p.pedido)) || null,
      motivo: pd?.motivo || null, motivo_por: pd?.motivo_por || null, motivo_em: pd?.motivo_em || null, resolvido_hoje: !!pd?.resolvido_hoje,
      integracoes: p.wms_integracoes || [], expedicoes: p.wms_expedicoes || [], liberacoes: p.lib_comercial_qtd || 0, liberacoes_lista: p.lib_comercial_lista || [],
      // Liberação do comercial (a última, se liberado de novo) e a impressão das etiquetas no WMS (OS da expedição: data e quem imprimiu).
      lib_comercial: (p.lib_comercial_qtd > 1 && p.lib_comercial_ultima > (p.lib_comercial || '') ? p.lib_comercial_ultima : p.lib_comercial) || null,
      etq_em: p.etiquetas_em || null, etq_por: p.usuario || null, etq_tipo: p.impressao_tipo || null, etq_qtd: p.qtd_etiquetas ?? null,
      transportadora: p.transportadora || null, cidade: p.cidade || null, uf: p.uf || null, agenda: dataAgenda(p.obs, hoje), vol_prev: volVolumetria(p) || null, ...extra };
  };
  const listas = Object.fromEntries(ABAS.map((a) => [a.id, []]));
  for (const p of todos) {
    const em = emitido.get(String(p.pedido));
    if (p.situacao === 'Cancelado') {
      // Cancelado no ERP e ainda ativo no WMS (com Data Inicial Wms e sem cancelamento lá): alerta, em vermelho e no topo.
      if (em || p.tem_wms || p.sep_inicio) {
        const l = linha('cancelados', p, em?.em || p.data_inicial || liberado(p), { onde: p.cancelado_erp && p.cancelado_wms ? 'ERP e WMS' : p.cancelado_erp ? 'ERP' : 'WMS', alerta: !!p.alerta_cancelado });
        if (l.alerta) l.vermelho = true;
        listas.cancelados.push(l);
      }
    } else if (['Aguardando nota', 'Integrado'].includes(p.situacao) && !p.sep_inicio) {
      // Integrados (e os liberados que ainda não chegaram ao WMS): sem e-mail do comercial numa aba, com e-mail na outra.
      const extra = { agendado: /AGEND/.test(norm(p.obs)), no_wms: p.tem_wms };
      if (!p.lib_comercial) listas.sem_lib.push(linha('sem_lib', p, p.data_inicial || liberado(p), extra));
      // Liberado de novo pelo WMS (nova expedição): o tempo conta da expedição nova, se ela for mais recente que a liberação.
      else listas.emitir.push(linha('emitir', p, [liberado(p), (p.wms_expedicoes || []).length > 1 ? p.wms_expedicoes[p.wms_expedicoes.length - 1].em : null].filter(Boolean).sort().pop() || null, { ...extra, bloqueio: BLOQUEIO.test(norm(p.obs)) ? (p.obs || 'Bloqueado') : null }));
    } else if (p.situacao === 'Em separação') {
      // Em separação: sem separador = ninguém deu entrada na separação (apontamento) ainda.
      const aba = p.separador ? 'sep_com' : 'sep_sem';
      // Sem o início lido do WMS, a separação conta da impressão das etiquetas.
      listas[aba].push(linha(aba, p, p.sep_inicio || p.etiquetas_em || p.data_inicial || em?.em, { etapa: 'Em separação' }));
    } else if (p.situacao === 'Em conferência') {
      listas.nao_conferiu.push(linha('nao_conferiu', p, p.conf_inicio || p.sep_fim, { etapa: 'Em conferência' }));
    } else if (p.situacao === 'Separado' && p.sep_fim && !p.conf_fim && !finalizadoWms(p)) {
      listas.nao_conferiu.push(linha('nao_conferiu', p, p.sep_fim, { etapa: 'Separado, sem conferência' }));
    } else if (p.situacao === 'Separado') {
      listas.nao_faturou.push(linha('nao_faturou', p, p.conf_fim || p.sep_fim || p.exp_fim, { etapa: p.nf ? 'Finalizado, NF no ERP sem o XML' : 'Finalizado, sem nota' }));
    }
  }
  // Ordem: emitir = prioritários, agendados, mais antigos (bloqueados no fim); as outras = o mais parado primeiro.
  const porTempo = (a, b) => Number(b.prioridade != null) - Number(a.prioridade != null) || (b.horas ?? -1) - (a.horas ?? -1);
  // Na aba de emitir, os já emitidos (Emiti) vão para o fim e não entram no "cabe".
  listas.emitir.sort((a, b) => Number(!!a.emitido) - Number(!!b.emitido) || Number(!!a.bloqueio) - Number(!!b.bloqueio) || Number(b.prioridade != null) - Number(a.prioridade != null) || Number(b.agendado) - Number(a.agendado) || (b.horas ?? -1) - (a.horas ?? -1));
  ABAS.filter((a) => a.id !== 'emitir').forEach((a) => listas[a.id].sort(porTempo));
  listas.cancelados.sort((a, b) => Number(!!b.alerta) - Number(!!a.alerta) || (b.horas ?? -1) - (a.horas ?? -1));
  // "Até aqui cabe": volumes acumulados dos não bloqueados e não emitidos até o que pode mandar.
  let acum = 0;
  listas.emitir.forEach((l) => { if (!l.bloqueio && !l.emitido) { acum += l.volumes || 0; l.acumulado = acum; l.cabe = podeMandar != null && acum <= podeMandar; } });
  // Resolvido hoje some da lista (volta amanhã se continuar).
  Object.keys(listas).forEach((k) => { listas[k] = listas[k].filter((l) => !l.resolvido_hoje); });
  // Entraram e saíram hoje de cada aba (sem busca nem filtro: com eles a lista não é a aba inteira).
  const mov = await movimento(listas, !busca && q.reint !== '1');
  for (const [aba, ls] of Object.entries(listas)) ls.forEach((l) => { l.entrou_em = mov.entrou.get(`${aba}:${l.pedido}`) || null; });

  // Atrasados de todas as abas (além do limite), o mais parado primeiro: alerta no sino e Modo TV.
  const nomeAba = Object.fromEntries(ABAS.map((a) => [a.id, a.nome]));
  const atrasados = Object.entries(listas).flatMap(([aba, ls]) => ls.filter((l) => l.vermelho).map((l) => ({ aba, aba_nome: nomeAba[aba], pedido: l.pedido, cliente: l.cliente, horas: l.horas, limite: cfg.limites[aba], volumes: l.volumes, obs: l.obs, alerta: !!l.alerta })))
    .sort((a, b) => Number(b.alerta) - Number(a.alerta) || (b.horas ?? 0) - (a.horas ?? 0));
  // Agendados para hoje (ou já vencidos) que ainda não começaram (abas 1 e 2, sem a emissão das etiquetas).
  const agendadosHoje = ['sem_lib', 'emitir'].flatMap((aba) => listas[aba].filter((l) => l.agenda && l.agenda <= hoje && !l.emitido)
    .map((l) => ({ aba, aba_nome: nomeAba[aba], pedido: l.pedido, cliente: l.cliente, agenda: l.agenda, obs: l.obs, vencido: l.agenda < hoje })));
  // Previsão do dia: o ritmo da separação hoje (volumes com a separação terminada hoje ÷ horas desde a primeira separação do dia)
  // contra a fila (em separação + liberados pelo comercial ainda não emitidos, sem os bloqueados).
  const ehHoje = (v) => String(v || '').slice(0, 10) === hoje;
  const sepHoje = r.pedidos.filter((p) => ehHoje(p.sep_fim) && p.situacao !== 'Cancelado');
  const confHoje = r.pedidos.filter((p) => ehHoje(p.conf_fim) && p.situacao !== 'Cancelado');
  const fatHoje = r.pedidos.filter((p) => p.nf && ehHoje(p.emissao_nf) && p.situacao !== 'Cancelado');
  const somaV = (ps) => ps.reduce((t, p) => t + volVolumetria(p), 0);
  const inicioDia = [...r.pedidos.map((p) => p.sep_inicio), ...sepHoje.map((p) => p.sep_fim)].filter(ehHoje).sort()[0] || null;
  const horasDia = inicioDia ? Math.max(0.5, horas(inicioDia, agora) || 0) : null;
  const ritmo = horasDia && somaV(sepHoje) ? Math.round((somaV(sepHoje) / horasDia) * 10) / 10 : null;
  const filaSep = volumetria.etapas.separacao.volumes;
  const filaEmitir = listas.emitir.filter((l) => !l.bloqueio && !l.emitido).reduce((t, l) => t + (l.vol_prev || 0), 0);
  const fila = filaSep + filaEmitir;
  const fim = Number(cfg.ajustes.fim_expediente) || 18;
  const horaAgora = Number(agora.slice(11, 13)) + Number(agora.slice(14, 16)) / 60;
  let terminaEm = null; let sobra = null;
  if (ritmo && fila) {
    const h = fila / ritmo; const fimH = horaAgora + h;
    if (fimH <= fim) terminaEm = `${String(Math.floor(fimH)).padStart(2, '0')}:${String(Math.floor((fimH % 1) * 60)).padStart(2, '0')}`;
    else sobra = Math.max(0, Math.round(fila - ritmo * Math.max(0, fim - horaAgora)));
  }
  const previsao = { ritmo, horas_dia: horasDia, inicio: inicioDia, fila, fila_separacao: filaSep, fila_emitir: filaEmitir, termina_em: terminaEm, sobra, fim_expediente: fim, encerrado: horaAgora >= fim };
  // Fechamento do dia (imagem para o grupo).
  const emitidosHoje = [...emitido.values()].filter((e) => ehHoje(e.em)).length;
  const fechamento = { dia: hoje, emitidos: emitidosHoje, separados: { pedidos: sepHoje.length, volumes: somaV(sepHoje) }, conferidos: { pedidos: confHoje.length, volumes: somaV(confHoje) },
    faturados: { pedidos: fatHoje.length, volumes: somaV(fatHoje), valor: fatHoje.reduce((t, p) => t + (Number(p.valor) || 0), 0) }, coletados: { mapas: coletadoHoje.mapas.length, notas: coletadoHoje.notas, volumes: coletadoHoje.volumes },
    em_processo: emAndamento, fila_emitir: filaEmitir, atrasados: atrasados.length };
  const podeLiberarAviso = podeMandar != null && podeMandar >= (Number(cfg.ajustes.aviso_liberar) || 1) && listas.emitir.some((l) => !l.bloqueio && !l.emitido);
  const extras = { atrasados: atrasados.slice(0, 60), atrasados_total: atrasados.length, agendados_hoje: agendadosHoje, sem_mapa: semMapa.sort((a, b) => b.dias - a.dias), previsao, fechamento,
    ajustes: cfg.ajustes, aviso_liberar: podeLiberarAviso };
  if (!busca && q.reint !== '1') {
    ultimoResumo = { em: Date.now(), atrasados: atrasados.length, atrasados_por_aba: Object.fromEntries(ABAS.map((a) => [a.id, listas[a.id].filter((l) => l.vermelho).length])),
      agendados: agendadosHoje.length, sem_mapa: semMapa.length, pode_mandar: podeMandar, aviso_liberar: podeLiberarAviso,
      livres: listas.emitir.filter((l) => !l.bloqueio && !l.emitido).length, dias_sem_mapa: diasSemMapa };
  }

  // Cartão Todos: todos os pedidos, também os que já saíram das abas (faturados, coletados, entregues), com a etapa de cada um.
  // Sem busca: os últimos 30 dias; com busca: qualquer data, por pedido, Mercus, cliente, CNPJ, NF, cidade, transportadora ou a chave
  // da NF-e/CT-e (44 dígitos, lida pelo leitor). Qualquer status do ERP (o faturado muda de status no Alterdata), com os tipos escolhidos.
  let todosLista = null; let todosTotal = null;
  if (q.aba === 'todos') {
    let termo = String(q.busca || '').trim();
    if (buscaNum.length === 44) {
      const { rows: [c] } = await pool.query(`SELECT numero_pedido FROM fretes WHERE (chave_nfe = $1 OR chave_cte = $1) AND NULLIF(TRIM(numero_pedido), '') IS NOT NULL LIMIT 1`, [buscaNum]).catch(() => ({ rows: [] }));
      termo = c ? String(c.numero_pedido) : buscaNum;
    }
    const rt = await require('./pedidos').pedidos(req, termo ? { busca: termo, de: '2000-01-01', ate: hoje, semFiltroErp: 'status' } : { de: somarDias(hoje, -30), ate: hoje, semFiltroErp: 'status' });
    const lista = rt.pedidos.filter((p) => q.reint !== '1' || (p.wms_integracoes || []).length > 1 || (p.lib_comercial_qtd || 0) > 1)
      .sort((a, b) => String(b.data_pedido || '').localeCompare(String(a.data_pedido || '')) || String(b.pedido).localeCompare(String(a.pedido), 'pt-BR', { numeric: true }));
    todosTotal = lista.length;
    const nt = lista.slice(0, 500).map((p) => String(p.pedido)).filter((n) => !prioridade.has(n) || !emitido.has(n));
    const { rows: pr2 } = await pool.query('SELECT numero_pedido, motivo FROM mesa_prioridades WHERE numero_pedido = ANY($1::text[])', [nt]).catch(() => ({ rows: [] }));
    pr2.forEach((x) => prioridade.set(x.numero_pedido, x));
    const { rows: em2 } = await pool.query(`SELECT numero_pedido, to_char(emitido_em, 'YYYY-MM-DD HH24:MI') AS em, usuario_nome FROM mesa_emissoes WHERE numero_pedido = ANY($1::text[])`, [nt]).catch(() => ({ rows: [] }));
    em2.forEach((e) => emitido.set(e.numero_pedido, e));
    // Em que aba o pedido está (a mesma regra do laço das abas); sem aba = já saiu da mesa (faturado, coletado, entregue...).
    const abaDe = (p) => {
      if (p.situacao === 'Cancelado') return p.tem_wms || p.sep_inicio || emitido.has(String(p.pedido)) ? 'cancelados' : null;
      if (['Aguardando nota', 'Integrado'].includes(p.situacao) && !p.sep_inicio) return p.lib_comercial ? 'emitir' : 'sem_lib';
      if (p.situacao === 'Em separação') return p.separador ? 'sep_com' : 'sep_sem';
      if (p.situacao === 'Em conferência' || (p.situacao === 'Separado' && p.sep_fim && !p.conf_fim && !finalizadoWms(p))) return 'nao_conferiu';
      if (p.situacao === 'Separado') return 'nao_faturou';
      return null;
    };
    todosLista = lista.slice(0, 500).map((p) => linha('todos', p, p.data_pedido ? `${p.data_pedido} 00:00` : null, {
      etapa_aba: abaDe(p), etapa: p.situacao || '—', data_pedido: p.data_pedido || null, tem_nota: !!p.tem_nota, emissao_nf: p.emissao_nf || null,
      data_saida: p.data_saida || null, data_entrega: p.data_entrega || null, previsao: p.previsao || null, numero_cte: p.numero_cte || null }));
  }

  return {
    ...extras,
    volumetria, todos_total: todosTotal, pendentes_total: Object.values(listas).reduce((t, l) => t + l.length, 0), coletado_hoje: coletadoHoje,
    agora, capacidade, capacidade_do_dia: caps.hoje != null, capacidade_motivo: caps.motivo, capacidade_padrao: caps.padrao, capacidade_amanha: caps.amanha, na_expedicao: emAndamento, na_expedicao_pedidos: naExpedicao.length, pode_mandar: podeMandar,
    abas: ABAS.map((a) => ({ ...a, total: listas[a.id].length, vermelhos: listas[a.id].filter((l) => l.vermelho).length, limite: cfg.limites[a.id],
      volumes: listas[a.id].reduce((t, l) => t + (l.volumes || 0), 0),
      entraram_hoje: mov.valido ? mov.entraram[a.id] || 0 : null, sairam_hoje: mov.valido ? mov.sairam[a.id] || 0 : null })),
    vistos_desde: mov.desde,
    linhas: todosLista || listas[ABAS.some((a) => a.id === q.aba) ? q.aba : 'sem_lib'].slice(0, 500), motivos: cfg.motivos, limites: cfg.limites,
  };
}

// Movimento do dia por aba (mesa_vistos): grava o que está em cada aba agora (só a primeira vez que o pedido aparece nela no dia)
// e devolve os que entraram depois da primeira leitura do dia (selo NOVO) e quantos estiveram na aba hoje e já saíram.
async function movimento(listas, gravar) {
  const hoje = hojeSP(); const vazio = { valido: false, entrou: new Map(), entraram: {}, sairam: {}, desde: null };
  try {
    if (gravar) {
      const pares = Object.entries(listas).flatMap(([aba, ls]) => ls.map((l) => [aba, String(l.pedido)]));
      if (pares.length) {
        await pool.query(`INSERT INTO mesa_vistos (dia, aba, numero_pedido) SELECT $1::date, x.a, x.p FROM UNNEST($2::text[], $3::text[]) AS x(a, p)
          ON CONFLICT DO NOTHING`, [hoje, pares.map((x) => x[0]), pares.map((x) => x[1])]);
      }
      await pool.query("DELETE FROM mesa_vistos WHERE dia < $1::date - 7", [hoje]);
    }
    const { rows } = await pool.query(`SELECT aba, numero_pedido, to_char(primeiro_em, 'YYYY-MM-DD HH24:MI') AS em, primeiro_em > MIN(primeiro_em) OVER () AS depois,
        to_char(MIN(primeiro_em) OVER (), 'YYYY-MM-DD HH24:MI') AS desde FROM mesa_vistos WHERE dia = $1::date`, [hoje]);
    const r = { valido: gravar, entrou: new Map(), entraram: {}, sairam: {}, desde: rows[0]?.desde || null };
    const agora = Object.fromEntries(Object.entries(listas).map(([aba, ls]) => [aba, new Set(ls.map((l) => String(l.pedido)))]));
    for (const v of rows) {
      if (v.depois) { r.entrou.set(`${v.aba}:${v.numero_pedido}`, v.em); r.entraram[v.aba] = (r.entraram[v.aba] || 0) + 1; }
      if (agora[v.aba] && !agora[v.aba].has(String(v.numero_pedido))) r.sairam[v.aba] = (r.sairam[v.aba] || 0) + 1;
    }
    return r;
  } catch (e) { return vazio; }
}

// [Emiti]: registra (ou desfaz) a emissão das etiquetas de um ou vários pedidos.
async function emitir(pedidos, desfazer, usuario) {
  const ns = [...new Set((Array.isArray(pedidos) ? pedidos : [pedidos]).map((x) => String(x || '').trim()).filter(Boolean))].slice(0, 500);
  if (!ns.length) throw Object.assign(new Error('Escolha os pedidos.'), { status: 400 });
  if (desfazer) await pool.query('DELETE FROM mesa_emissoes WHERE numero_pedido = ANY($1::text[])', [ns]);
  else await pool.query(`INSERT INTO mesa_emissoes (numero_pedido, usuario_nome) SELECT x, $2 FROM UNNEST($1::text[]) x
    ON CONFLICT (numero_pedido) DO UPDATE SET emitido_em = NOW(), usuario_nome = EXCLUDED.usuario_nome`, [ns, usuario?.nome || null]);
  return { pedidos: ns.length, desfeito: !!desfazer };
}

// Motivo da pendência (chave aba:pedido) e Resolvido / Reabrir.
async function pendencia(chave, b, usuario) {
  const [aba, ...resto] = String(chave || '').split(':'); const numero = resto.join(':');
  if (!ABAS.some((a) => a.id === aba) || !numero) throw Object.assign(new Error('Pendência inválida.'), { status: 400 });
  const nome = usuario?.nome || 'Usuário';
  await pool.query('INSERT INTO mesa_pendencias (chave, aba, numero_pedido) VALUES ($1, $2, $3) ON CONFLICT (chave) DO NOTHING', [chave, aba, numero]);
  if ('motivo' in b) {
    const m = String(b.motivo || '').trim().slice(0, 300) || null;
    await pool.query('UPDATE mesa_pendencias SET motivo = $2, motivo_por = $3, motivo_em = NOW() WHERE chave = $1', [chave, m, m ? nome : null]);
  }
  if (b.resolver) await pool.query('UPDATE mesa_pendencias SET resolvido_em = NOW(), resolvido_por = $2 WHERE chave = $1', [chave, nome]);
  if (b.reabrir) await pool.query('UPDATE mesa_pendencias SET resolvido_em = NULL, resolvido_por = NULL WHERE chave = $1', [chave]);
  return { chave };
}

// Resumo para o sino (Avisos): o da última leitura da Mesa sem busca, se tiver até 5 minutos; senão lê de novo.
let ultimoResumo = null;
async function resumoAvisos(req) {
  if (!ultimoResumo || Date.now() - ultimoResumo.em > 5 * 60000) await abas(req, { aba: 'emitir' });
  return ultimoResumo;
}

module.exports = { resumoAvisos, AJUSTES_PADRAO, dataAgenda, abas, emitir, pendencia, config, salvarConfig, ABAS, MOTIVOS_PADRAO, LIMITES_PADRAO, BLOQUEIO };
