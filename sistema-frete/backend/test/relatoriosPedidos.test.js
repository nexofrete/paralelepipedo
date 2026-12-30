const test = require('node:test');
const assert = require('node:assert');
const { horas, LIMITE } = require('../src/relatoriosPedidos');
const { RELATORIOS, catalogo } = require('../src/relatoriosEntregas');

test('horas entre dois momentos da tela Pedidos', () => {
  assert.strictEqual(horas('2026-11-25 08:00', '2026-11-25 12:30'), 4.5);
  assert.strictEqual(horas('2026-11-25 08:00', '2026-11-26 08:00'), 24);
  assert.strictEqual(horas(null, '2026-11-25 08:00'), null);
  assert.strictEqual(horas('2026-11-26 08:00', '2026-11-25 08:00'), null); // ordem trocada não vira tempo negativo
});

test('relatórios de pedidos 107 a 116 na tela 407', () => {
  const nums = catalogo('pedidos').map((r) => r.numero).sort((a, b) => a - b);
  assert.deepStrictEqual(nums, [107, 108, 109, 110, 111, 112, 113, 114, 116]);
  assert.ok(RELATORIOS[107].semPeriodo && RELATORIOS[108].semPeriodo && RELATORIOS[109].semPeriodo);
  assert.ok(RELATORIOS[111].detalhe && RELATORIOS[113].detalhe);
  assert.deepStrictEqual(Object.keys(LIMITE), ['Aguardando nota', 'Integrado', 'Em separação', 'Em conferência', 'Separado']);
});

test('107 só traz os pedidos com a conferência finalizada', async () => {
  // Troca a tela Pedidos por uma lista fixa (sem banco): só o fim da separação fica de fora; fim da conferência ou status CONFERIDO/FINALIZADO entram.
  const mod = require('../src/pedidos');
  const orig = mod.pedidos;
  mod.pedidos = async () => ({ pedidos: [
    { pedido: '1', situacao: 'Separado', sep_fim: '2026-12-10 10:00', status_wms: 'EM SEPARACAO' },
    { pedido: '2', situacao: 'Separado', sep_fim: '2026-12-10 10:00', conf_fim: '2026-12-10 12:00', conferente: 'ANA' },
    { pedido: '3', situacao: 'Separado', status_wms: 'FINALIZADO' },
    { pedido: '4', situacao: 'Em separação', conf_fim: '2026-12-10 12:00' },
  ] });
  try {
    const r = await RELATORIOS[107].rodar({ usuario: {} }, {});
    assert.deepStrictEqual(r.linhas.map((l) => l.pedido).sort(), ['2', '3']);
    assert.strictEqual(RELATORIOS[107].titulo, 'Conferidos e ainda sem nota fiscal');
  } finally { mod.pedidos = orig; }
});
