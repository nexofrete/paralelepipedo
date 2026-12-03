const test = require('node:test');
const assert = require('node:assert');
const XLSX = require('xlsx');
const { dataHora, lerPlanilha } = require('../src/pedidosWms');
const { situacaoPedido } = require('../src/pedidos');

const planilha = (linhas) => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(linhas, { cellDates: true }), 'Plan1');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
};

test('data e hora do WMS', () => {
  assert.strictEqual(dataHora(new Date(2026, 10, 13, 18, 23, 5)), '2026-11-13 18:23:05');
  assert.strictEqual(dataHora('13/11/2026 08:05'), '2026-11-13 08:05:00');
  assert.strictEqual(dataHora('13/11/26'), '2026-11-13 00:00:00');
  assert.strictEqual(dataHora('2026-11-13T07:00:00'), '2026-11-13 07:00:00');
  assert.strictEqual(dataHora('177541'), null);
  assert.strictEqual(dataHora('N'), null);
});

test('planilha do WMS com as colunas da planilha de pedidos', () => {
  const r = lerPlanilha(planilha([
    ['Número Pedido', 'CNPJ', 'Cliente', 'Status/WMS', 'Data Inicial', 'Usuário', 'Data/Imp. Etq', 'Qtd. Etiquetas', 'Data Início', 'Data Finalização', 'Cancelado Wms'],
    ['215619', '65.838.805/0001-54', 'MARIA EDUARDA', 'CONFERIDO', new Date(2026, 10, 12, 9, 0), 'JOAO', new Date(2026, 10, 12, 10, 30), 55, new Date(2026, 10, 12, 9, 10), new Date(2026, 10, 12, 10, 20), 'N'],
    ['215620', '', '', 'EM SEPARACAO', '', 'MARIA', '', '', '12/11/2026 11:00', '', ''],
  ]));
  assert.strictEqual(r.linhas.length, 2);
  const [a, b] = r.linhas;
  assert.strictEqual(a.numero_pedido, '215619');
  assert.strictEqual(a.status, 'CONFERIDO');
  assert.strictEqual(a.qtd_etiquetas, 55);
  assert.strictEqual(a.separacao_fim, '2026-11-12 10:20:00');
  assert.strictEqual(a.cancelado, false);
  assert.strictEqual(b.separacao_inicio, '2026-11-12 11:00:00');
  assert.strictEqual(b.separacao_fim, null);
  assert.deepStrictEqual(r.invalidos, {});
});

test('colunas deslocadas: recusa a planilha e não grava nada', () => {
  assert.throws(() => lerPlanilha(planilha([
    ['Número Pedido', 'Status/WMS', 'Qtd. Etiquetas', 'Data Início', 'Cancelado Wms'],
    ['197370', 'EXPEDICAO', new Date(2026, 0, 2, 12, 53), '177541', 'V'],
  ])), /parecem deslocadas.*Qtd\. Etiquetas/);
});

test('um valor estranho aqui e ali só fica vazio e é avisado', () => {
  const r = lerPlanilha(planilha([
    ['Número Pedido', 'Qtd. Etiquetas'], ['1', 5], ['2', 'muitas'], ['3', 7],
  ]));
  assert.strictEqual(r.linhas[1].qtd_etiquetas, null);
  assert.deepStrictEqual(r.invalidos, { qtd_etiquetas: 1 });
});

test('planilha sem número do pedido ou sem coluna do WMS é recusada', () => {
  assert.throws(() => lerPlanilha(planilha([['Cliente', 'Status/WMS'], ['X', 'Y']])), /Número Pedido/);
  assert.throws(() => lerPlanilha(planilha([['Número Pedido', 'Cliente'], ['1', 'X']])), /nenhuma coluna do WMS/);
});

test('situação do pedido com o WMS', () => {
  assert.strictEqual(situacaoPedido({ tem_nota: false }), 'Aguardando nota');
  assert.strictEqual(situacaoPedido({ tem_nota: false, sep_inicio: 'x' }), 'Em separação');
  assert.strictEqual(situacaoPedido({ tem_nota: false, sep_inicio: 'x', sep_fim: 'y' }), 'Separado');
  assert.strictEqual(situacaoPedido({ tem_nota: true, sep_fim: 'y' }), 'Faturado');
  assert.strictEqual(situacaoPedido({ tem_nota: false, cancelado_wms: true }), 'Cancelado');
});

test('filtro da tela Pedidos pelo status/tipo do ERP', () => {
  const { passaFiltro } = require('../src/pedidos');
  const cfg = { filtrar: true, estatus: ['A'], tipos: ['P'] };
  assert.strictEqual(passaFiltro(cfg, 'A', 'P'), true);
  assert.strictEqual(passaFiltro(cfg, 'a', 'p'), true);
  assert.strictEqual(passaFiltro(cfg, 'T', 'P'), false);
  assert.strictEqual(passaFiltro(cfg, 'A', 'B'), false);
  assert.strictEqual(passaFiltro(cfg, null, null), false, 'sem status não aparece com o filtro ligado');
  assert.strictEqual(passaFiltro({ ...cfg, tipos: [] }, 'A', 'X'), true, 'tipo vazio aceita qualquer');
  assert.strictEqual(passaFiltro({ ...cfg, filtrar: false }, null, null), true);
});

test('Carregar planilhas: reconhece a Timeline do ERP e a planilha do WMS pelos títulos', () => {
  const XLSX = require('xlsx');
  const { tipoDaPlanilha, lerPlanilha } = require('../src/pedidosWms');
  const buf = (linhas) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(linhas), 'P'); return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }); };
  assert.deepStrictEqual(tipoDaPlanilha(buf([['NR_PEDIDO', 'NM_CLIENTE', 'EXPEDICAO'], ['1', 'X', 'EXPEDICAO']])), { erp: true, wms: false });
  assert.deepStrictEqual(tipoDaPlanilha(buf([['Número Pedido', 'Situação Wms', 'Conferente'], ['1', 'INTEGRADO', 'FULANO']])), { erp: false, wms: true });
  assert.deepStrictEqual(tipoDaPlanilha(buf([['Produto', 'Preço'], ['X', 1]])), { erp: false, wms: false });
  const r = lerPlanilha(buf([['Número Pedido', 'Conferente', 'Início Conferência', 'Fim Conferência'], ['77', 'FULANO', '29/11/2026 10:10', '29/11/2026 10:30']]));
  assert.strictEqual(r.linhas[0].conferente, 'FULANO');
  assert.strictEqual(r.linhas[0].conferencia_fim, '2026-11-29 10:30:00');
});

test('CSV do WMS: Acompanhamento da Separação (linhas repetidas, Windows-1252) e Dados de Expedição (";" no produto)', () => {
  const { lerPlanilha, dataHora } = require('../src/pedidosWms');
  const latin1 = (t) => Buffer.from(t, 'latin1');
  const acomp = latin1(['Número do Pedido;Número da Carga;Data Integração;Data Inicio Sep.;Data Fim Sep.;Nome Separador;Data Início Conf.;Data Fim Conf.;Nome Conferente;Data Finalizado;Quantidade de Volumes (CXS);Quantidade Itens (Produtos);Peso;Cubagem;Status',
    '900001;900001;23/11/2026;25/11/2026 08:42;25/11/2026 10:32;FULANO UM;25/11/0026 00:00:00;25/11/2026 19:57;APONTAMENTO SEPARAÇÃO;25/11/2026 19:57;10;2;1.234.5;.5;FINALIZADO',
    '900001;900001;23/11/2026;25/11/2026 08:40;25/11/2026 11:00;FULANO DOIS;25/11/0026 00:00:00;25/11/2026 19:57;CICRANA CONFERENTE;25/11/2026 19:57;10;2;1.234.5;.5;FINALIZADO',
    ';;;;;;;;;;;;;;', ''].join('\r\n'));
  const a = lerPlanilha(acomp);
  assert.strictEqual(a.linhas.length, 1);
  const p = a.linhas[0];
  assert.strictEqual(p.separador, 'FULANO UM, FULANO DOIS');
  assert.strictEqual(p.conferente, 'CICRANA CONFERENTE');   // "APONTAMENTO SEPARAÇÃO" não é pessoa
  assert.strictEqual(p.separacao_inicio, '2026-11-25 08:40:00');
  assert.strictEqual(p.separacao_fim, '2026-11-25 11:00:00');
  assert.strictEqual(p.conferencia_fim, '2026-11-25 19:57:00');
  assert.strictEqual(p.conferencia_inicio, '2026-11-25 00:00:00');   // "Data Início Conf." vem quebrada (ano 0026, sem hora): só o dia
  assert.deepStrictEqual(a.invalidos, {});
  assert.strictEqual(dataHora('25/11/0026 00:00:00'), null);
  const exp = latin1(['COD_EXPEDICAO;CARGA;PEDIDO;CLIENTE;NOME_CLIENTE;CPF_CNPJ;COD_PRODUTO;DSC_GRADE;PRODUTO;QTD_PEDIDO;QTD_ATENDIDA;LOTE;DTH_INICIO;DTH_FINALIZACAO;SITUACAO_EXPEDICAO;;',
    '81557;900002;900002;1;CLIENTE X;1;CX1;UNICA;BANDEJA DE MADEIRA;36;36;-;16/10/2026 12:35;21/10/2026 09:11;FINALIZADO;;',
    '81557;900002;900002;1;CLIENTE X;1;CX2;UNICA;BANDEJA; MATERIAL: BAMBU; TAMANHO: 30X17;48;48;-;16/10/2026 12:35;21/10/2026 09:11;FINALIZADO'].join('\r\n'));
  const e = lerPlanilha(exp).linhas[0];
  assert.deepStrictEqual(e, { numero_pedido: '900002', status: 'FINALIZADO', data_inicial: '2026-10-16 12:35:00', expedicao_numero: '81557', expedicao_fim: '2026-10-21 09:11:00', cancelado: false });
  assert.strictEqual(lerPlanilha(latin1('Número do Pedido;Status\r\n900003;CANCELADO')).linhas[0].cancelado, true);
});

test('datas de integração no WMS: só a Data Integração conta (não o DTH_INICIO do Dados de Expedição)', () => {
  const { lerPlanilha } = require('../src/pedidosWms');
  const latin1 = (t) => Buffer.from(t, 'latin1');
  const a = lerPlanilha(latin1('Número do Pedido;Data Integração;Status\r\n900010;24/11/2026;INTEGRADO\r\n900010;26/11/2026;INTEGRADO\r\n900011;25/11/2026;INTEGRADO'));
  assert.deepStrictEqual(a.integracoes.sort(), [['900010', '2026-11-24'], ['900010', '2026-11-26'], ['900011', '2026-11-25']]);
  const e = lerPlanilha(latin1('COD_EXPEDICAO;CARGA;DTH_INICIO;SITUACAO_EXPEDICAO\r\n1;900010;27/11/2026 10:00;FINALIZADO'));
  assert.deepStrictEqual(e.integracoes, []);
});
