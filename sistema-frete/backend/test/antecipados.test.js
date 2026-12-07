const test = require('node:test');
const assert = require('node:assert');
const XLSX = require('xlsx');
const { lerPlanilha, lerTudo, tipo } = require('../src/antecipados');

const CAB = ['NR_PEDIDO', 'CNPJ', 'NM_CLIENTE', 'NM_CURTO', 'ESTATUS_PEDIDO', 'DT_PEDIDO', 'VL_IPI', 'VL_ST', 'VL_ST_INTERNA', 'TOTAL_PRODUTOS', 'TOTAL_PEDIDO', 'CdChamada', 'NmCurto', 'NmPreco', 'PRAZO'];
const planilha = (linhas, cab = CAB) => {
  const ws = XLSX.utils.aoa_to_sheet([cab, ...linhas], { cellDates: true });
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Planilha1');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
};

test('antecipados: lê só os pedidos com PRAZO antecipado, com valores, vendedor e tabela', () => {
  const b = planilha([
    ['900001', '11.222.333/0001-81', 'CLIENTE TESTE COMERCIO LTDA', 'CLIENTE TESTE', 'A', new Date(2026, 11, 1), 85.84, 50.96, 0, 786.8, 923.6, '000123', 'FULANA', '2', 'ANTECIPADO'],
    ['900002', '11.222.333/0001-81', 'OUTRO CLIENTE', 'OUTRO', 'A', new Date(2026, 11, 1), 0, 0, 0, 100, 100, '000124', 'BELTRANO', '1', '30/60 DIAS'],
    ['900003', '22.333.444/0001-05', 'TERCEIRO LTDA', 'TERCEIRO', 'c', new Date(2026, 11, 2), 1, 2, 3, 10, 16, '000123', 'FULANA', '2', 'Antecipado'],
  ]);
  assert.deepStrictEqual(tipo(b), { tem: true, so: true });
  const ls = lerPlanilha(b);
  assert.deepStrictEqual(ls.map((l) => l.numero_pedido), ['900001', '900003']);
  assert.deepStrictEqual(ls[0], {
    antecipado: true, numero_pedido: '900001', cnpj: '11222333000181', cliente: 'CLIENTE TESTE COMERCIO LTDA', nome_curto: 'CLIENTE TESTE', estatus: 'A', data_pedido: '2026-12-01',
    vl_ipi: 85.84, vl_st: 50.96, vl_st_interna: 0, total_produtos: 786.8, total_pedido: 923.6, vendedor_codigo: '000123', vendedor: 'FULANA', tabela_preco: '2', prazo: 'ANTECIPADO',
  });
  assert.strictEqual(ls[1].estatus, 'C');
  // Todos os pedidos (a planilha só dos antecipados grava também os a prazo, para a parte da nota cobrada antes).
  const { todos } = lerTudo(b);
  assert.deepStrictEqual(todos.map((l) => [l.numero_pedido, l.antecipado, l.prazo]), [['900001', true, 'ANTECIPADO'], ['900002', false, '30/60 DIAS'], ['900003', true, 'Antecipado']]);
});

test('antecipados: a Timeline com PRAZO também traz os antecipados, mas continua sendo importada como Timeline', () => {
  const b = planilha([['900004', 'X', 'A', new Date(2026, 11, 1), 50, 'ANTECIPADO']], ['NR_PEDIDO', 'NM_CLIENTE', 'ESTATUS_PEDIDO', 'DT_PEDIDO_LIBERADO', 'TOTAL_PEDIDO', 'PRAZO']);
  assert.deepStrictEqual(tipo(b), { tem: true, so: false });
  assert.strictEqual(lerPlanilha(b)[0].data_pedido, '2026-12-01');
  const sem = planilha([['900005', 'X', 'A']], ['NR_PEDIDO', 'NM_CLIENTE', 'ESTATUS_PEDIDO']);
  assert.deepStrictEqual(tipo(sem), { tem: false, so: false });
});

test('antecipados: colunas com outros nomes (Timeline de outro ERP)', () => {
  const b = planilha([['900006', 'X', 'A', 'PAGTO ANTECIPADO', 250, 230, 20, 3, 'CICRANO', '77', 'ATACADO', 'ATIVO']],
    ['NR_PEDIDO', 'NM_CLIENTE', 'ESTATUS_PEDIDO', 'COND_PAGAMENTO', 'VL_TOTAL_PEDIDO', 'VL_PRODUTOS', 'VL_ICMS_ST', 'VALOR_IPI', 'NM_VENDEDOR', 'CD_VENDEDOR', 'NM_TABELA_PRECO', 'ST']);
  assert.deepStrictEqual(tipo(b), { tem: true, so: true });
  const [l] = lerPlanilha(b);
  assert.deepStrictEqual([l.prazo, l.total_pedido, l.total_produtos, l.vl_st, l.vl_ipi, l.vendedor, l.vendedor_codigo, l.tabela_preco],
    ['PAGTO ANTECIPADO', 250, 230, 20, 3, 'CICRANO', '77', 'ATACADO']);
});

test('antecipados: valores arredondados para centavos', () => {
  const b = planilha([['900007', 'X', 'A', 'ANTECIPADO', 4700.280000000001, 417.5600000001]], ['NR_PEDIDO', 'NM_CLIENTE', 'ESTATUS_PEDIDO', 'PRAZO', 'TOTAL_PEDIDO', 'VL_IPI']);
  const [l] = lerPlanilha(b);
  assert.deepStrictEqual([l.total_pedido, l.vl_ipi], [4700.28, 417.56]);
});
