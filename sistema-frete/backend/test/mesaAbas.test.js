const test = require('node:test');
const assert = require('node:assert');
const { ABAS, MOTIVOS_PADRAO, LIMITES_PADRAO, BLOQUEIO } = require('../src/mesaAbas');

test('mesa de operação em abas: as 5 tarefas, motivos e limites padrão', () => {
  assert.deepStrictEqual(ABAS.map((a) => a.id), ['sem_lib', 'emitir', 'sep_sem', 'sep_com', 'nao_conferiu', 'nao_faturou', 'cancelados']);
  ABAS.forEach((a) => { assert.ok(MOTIVOS_PADRAO[a.id].length >= 3, a.id); assert.ok(a.id in LIMITES_PADRAO, a.id); });
});
test('observação que bloqueia a emissão', () => {
  const n = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  assert.ok(BLOQUEIO.test(n('Aguardando pagamento')));
  assert.ok(BLOQUEIO.test(n('Pedido bloqueado')));
  assert.ok(BLOQUEIO.test(n('Cliente pediu para segurar')));
  assert.ok(BLOQUEIO.test(n('Não emitir até sexta')));
  assert.ok(!BLOQUEIO.test(n('Entrega agendada para sexta')));
  assert.ok(!BLOQUEIO.test(n('ROBSON IMPRIMIR')));
});
