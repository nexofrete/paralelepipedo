const test = require('node:test');
const assert = require('node:assert');
const { comAjuste, situacaoAtual, saldoPeriodo } = require('../src/ferias');

const HOJE = '2026-12-02';
const fu = { id: 1, admissao: '2020-03-10', demissao: null };
test('férias: sem a situação do cadastro, todos os períodos completos ficam com saldo (calculado pela admissão)', () => {
  const s = situacaoAtual(fu, [], HOJE);
  assert.strictEqual(s.vencimento, '2021-03-09');
  assert.strictEqual(s.restantes, 30);
  assert.strictEqual(s.ajustado, false);
});
test('férias: situação do cadastro (vencimento, conceder até e dias gozados antes do sistema)', () => {
  const f = { ...fu, ferias_vencimento: '2026-03-09', ferias_conceder_ate: '2027-02-28', ferias_dias_gozados: 10 };
  const s = situacaoAtual(f, [], HOJE);
  assert.deepStrictEqual([s.vencimento, s.conceder_ate, s.gozados, s.restantes, s.ajustado], ['2026-03-09', '2027-02-28', 10, 20, true]);
  // Períodos anteriores contam como gozados.
  const aj = comAjuste(f, [], HOJE);
  const ps = aj.pers.map((p) => saldoPeriodo(p, aj.fer, HOJE));
  assert.ok(ps.filter((p) => p.fim < '2025-03-10').every((p) => p.saldo === 0));
  // Férias já registradas no sistema no mesmo período não somam de novo: gozados é o total do período.
  const reg = [{ id: 5, funcionario_id: 1, aquisitivo_inicio: '2025-03-10', aquisitivo_fim: '2026-03-09', inicio: '2026-06-01', fim: '2026-06-10', dias: 10, abono_dias: 0, status: 'aprovada' }];
  assert.strictEqual(situacaoAtual(f, reg, HOJE).restantes, 20);
});
test('férias: vencimento que não bate com a admissão é ignorado nas contas', () => {
  const s = situacaoAtual({ ...fu, ferias_vencimento: '2026-07-20', ferias_dias_gozados: 30 }, [], HOJE);
  assert.strictEqual(s.vencimento, '2021-03-09');
});
