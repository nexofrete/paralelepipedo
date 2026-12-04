const test = require('node:test');
const assert = require('node:assert');
const XLSX = require('xlsx');
const { tipo, lerPlanilha, caixas, qtd } = require('../src/pedidosReferencia');

const CAB = ['Pessoa', 'Nr. pedido', 'Operação', 'Dt. emissão', 'Cód. produto', 'Qt. pedida', 'Qt. embalagem do cadastro de produto', 'Produto', 'Nome curto da pessoa', 'UF', 'CPF / CNPJ', 'Nr. documento'];
const planilha = (linhas) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([CAB, ...linhas]), 'P'); return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }); };

test('pedidos por referência: quantidade no formato do ERP (1.250 = mil duzentos e cinquenta)', () => {
  assert.deepStrictEqual([qtd('1.250'), qtd('96'), qtd('2,5'), qtd('12.345.678'), qtd(36), qtd('')], [1250, 96, 2.5, 12345678, 36, null]);
});

test('pedidos por referência: caixas fechadas e unidades avulsas', () => {
  assert.deepStrictEqual(caixas(1250, 36), { caixas: 34, avulsas: 26 });
  assert.deepStrictEqual(caixas(96, 96), { caixas: 1, avulsas: 0 });
  assert.deepStrictEqual(caixas(2, 36), { caixas: 0, avulsas: 2 });
  assert.deepStrictEqual(caixas(7, null), { caixas: null, avulsas: 7 });
});

test('pedidos por referência: lê os itens, separa o código do cliente e pula a linha do total', () => {
  const b = planilha([
    ['CLIENTE TESTE LTDA (000123)      ', '900001', 'NOTA FISCAL DE VENDA - NFE  ', '01/12/2026', 'REF01    ', '1.250', 36, 'PRODUTO UM  ', 'TESTE', 'RJ', '11.222.333/0001-81', ''],
    ['CLIENTE TESTE LTDA (000123)', '900001', 'NOTA FISCAL DE VENDA - NFE', '01/12/2026', 'REF02', '96', 96, 'PRODUTO DOIS', 'TESTE', 'RJ', '11.222.333/0001-81', '000197280 '],
    [null, null, null, null, null, 1346, null, null, null, null, null, null],
  ]);
  assert.strictEqual(tipo(b), true);
  const it = lerPlanilha(b);
  assert.strictEqual(it.length, 2);
  assert.deepStrictEqual(it[0], { pedido: '900001', codigo: 'REF01', produto: 'PRODUTO UM', qtd: 1250, embalagem: 36, cliente: 'CLIENTE TESTE LTDA', cliente_codigo: '000123',
    nome_curto: 'TESTE', uf: 'RJ', cnpj: '11222333000181', operacao: 'NOTA FISCAL DE VENDA - NFE', data: '2026-12-01', documento: null });
  assert.strictEqual(it[1].documento, '197280');
});

test('pedidos por referência: a Timeline e a planilha do WMS não são confundidas com os itens', () => {
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['NR_PEDIDO', 'NM_CLIENTE', 'DT_PEDIDO_LIBERADO'], ['1', 'X', '01/12/2026']]), 'P');
  assert.strictEqual(tipo(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })), false);
});
