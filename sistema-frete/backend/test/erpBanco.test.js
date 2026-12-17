const test = require('node:test');
const assert = require('node:assert');
const XLSX = require('xlsx');

test('ligação com o banco do ERP: nomes de visão e servidor', () => {
  const { lerVisao, lerServidor } = require('../src/erpBanco');
  assert.deepStrictEqual(lerVisao('"IMPORIENTE"."dbo"."vw_IMPO_TIMELINE_PEDIDO"'), { esquema: 'dbo', visao: 'vw_IMPO_TIMELINE_PEDIDO' });
  assert.deepStrictEqual(lerVisao('[dbo].[PEDIDO_ANTECIPACAO]'), { esquema: 'dbo', visao: 'PEDIDO_ANTECIPACAO' });
  assert.deepStrictEqual(lerVisao('PEDIDO_ESTOQUE'), { esquema: 'dbo', visao: 'PEDIDO_ESTOQUE' });
  // Nada além de letras, números e _: não dá para enfiar outro comando no SELECT.
  assert.strictEqual(lerVisao('dbo.x; DROP TABLE y'), null);
  assert.strictEqual(lerVisao("vw'--"), null);
  assert.deepStrictEqual(lerServidor('SERVERALTERDATA\\ALTERDATA'), { host: 'SERVERALTERDATA', instancia: 'ALTERDATA', porta: null });
  assert.deepStrictEqual(lerServidor('10.0.0.5,1433'), { host: '10.0.0.5', instancia: null, porta: 1433 });
});

test('ligação com o banco do ERP: as linhas viram a planilha (datas no relógio do SQL)', () => {
  const { paraPlanilha } = require('../src/erpBanco');
  const buf = paraPlanilha([{ NR_PEDIDO: 218441, DT_PEDIDO_LIBERADO: new Date(Date.UTC(2026, 11, 14, 10, 35, 23)), NM_CLIENTE: 'CLIENTE TESTE', VALOR: 12.5 }]);
  const wb = XLSX.read(buf, { type: 'buffer' });
  const [l] = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
  assert.strictEqual(l.NR_PEDIDO, 218441);
  assert.strictEqual(l.DT_PEDIDO_LIBERADO, '14/12/2026 10:35:23');
  assert.strictEqual(l.VALOR, 12.5);
  const { dataHora } = require('../src/pedidosWms');
  assert.strictEqual(dataHora(l.DT_PEDIDO_LIBERADO), '2026-12-14 10:35:23');
});
