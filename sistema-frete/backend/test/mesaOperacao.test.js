const test = require('node:test');
const assert = require('node:assert');
const { REGRAS, corDoTempo } = require('../src/mesaOperacao');

const regra = (id) => REGRAS.find((r) => r.id === id);
test('mesa de operação: regras das exceções', () => {
  assert.ok(regra('separado_sem_nota').testa({ situacao: 'Separado', nf: null }, 9));
  assert.ok(!regra('separado_sem_nota').testa({ situacao: 'Separado', nf: null }, 5));
  assert.ok(regra('nf_sem_xml').testa({ situacao: 'Separado', nf: '123' }, 1));
  assert.ok(regra('integrado_parado').testa({ situacao: 'Integrado' }, 25));
  assert.ok(regra('sem_separador').testa({ situacao: 'Em separação', separador: null }, 1));
  assert.ok(!regra('sem_separador').testa({ situacao: 'Em separação', separador: 'FULANO' }, 1));
  assert.ok(regra('entrega_atrasada').testa({ situacao: 'Coletado / em trânsito', previsao: '2026-11-30' }, 0, '2026-12-01'));
  assert.ok(!regra('entrega_atrasada').testa({ situacao: 'Coletado / em trânsito', previsao: '2026-12-01' }, 0, '2026-12-01'));
  assert.ok(regra('agendado').testa({ situacao: 'Integrado', obs: 'Entrega agendada sexta' }, 0));
  assert.ok(regra('sem_lib_comercial').testa({ situacao: 'Separado', lib_comercial: null }, 0));
  assert.ok(!regra('sem_lib_comercial').testa({ situacao: 'Faturado', lib_comercial: null }, 0));
});
test('mesa de operação: cor do tempo na etapa', () => {
  assert.strictEqual(corDoTempo(2, 4), 'verde');
  assert.strictEqual(corDoTempo(3.5, 4), 'amarelo');
  assert.strictEqual(corDoTempo(5, 4), 'vermelho');
  assert.strictEqual(corDoTempo(null, 4), 'neutro');
});
