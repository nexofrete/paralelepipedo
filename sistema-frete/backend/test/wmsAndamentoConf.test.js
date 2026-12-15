const test = require('node:test');
const assert = require('node:assert');
const { lerAndamentoConf, linksEtiquetas, lerEtqPendentes } = require('../src/wms');

// OS fictícia no formato do Imperium: cabeçalho (Expedicao, Box, Status, Inicio, Fim), quadro Etiquetas e o botão Visualizar Etiquetas.
const OS = `<fieldset><legend>Expediçao - placa: SEM TRANSPORTADORA</legend>
<div class="campo"><label>Expedicao</label><br>99001</div><div class="campo"><label>Box</label><br>DOCA 09</div>
<div class="campo"><label>Status</label><br>EM CONFERENCIA</div><div class="campo"><label>Inicio</label><br>10/12/2026 17:45:25</div>
<h4>Etiquetas</h4><table><tr><th></th><th>Qtd. Etiquetas</th><th>Etq. Conferidas</th><th>Etq. Pendentes</th><th>% Conferencia</th></tr>
<tr><td><a href="#" class="menu"><img></a><ul><li><a href="#" onclick="dialogAjax('/expedicao/etiqueta/visualizar-pendentes/id/99001')">Visualizar Etiquetas</a></li>
<li><a href="/expedicao/etiqueta/reimprimir/id/99001">Reimprimir</a></li></ul></td><td>7</td><td>6</td><td>1</td><td>85.71%</td></tr></table></fieldset>`;
const PEND = `<h4>Etiquetas pendentes de conferência</h4><table><tr><th>Pedido</th><th>Etiqueta</th><th>Produto</th><th>Descrição</th><th>Grade</th><th>Volume</th><th>Cliente</th><th>Estoque</th><th>Transbordo</th><th>Carga</th></tr>
<tr><td>990777</td><td>101000098</td><td>REF123</td><td>PRODUTO FICTICIO 3W</td><td>UNICA</td><td>CX</td><td>CLIENTE FICTICIO</td><td>1</td><td>1</td><td>990777</td></tr></table>`;

test('Box e o quadro Etiquetas da OS', () => {
  assert.deepStrictEqual(lerAndamentoConf(OS), { box: 'DOCA 09', etq_total: 7, etq_conferidas: 6, etq_pendentes: 1, conf_pct: 85.71 });
  // Box numa tabela (título em cima, valor embaixo).
  const t = '<table><tr><th>Expedicao</th><th>Box</th><th>Status</th></tr><tr><td>1</td><td>DOCA 3</td><td>EM CONFERENCIA</td></tr></table>';
  assert.strictEqual(lerAndamentoConf(t).box, 'DOCA 3');
  assert.strictEqual(lerAndamentoConf('<p>nada</p>'), null);
});

test('link do Visualizar Etiquetas sem os que imprimem ou gravam', () => {
  const l = linksEtiquetas(OS, 'http://wms.local/expedicao/os/index/id/99001', '99001');
  assert.deepStrictEqual(l, ['http://wms.local/expedicao/etiqueta/visualizar-pendentes/id/99001']);
  // Caminho montado no script com o número depois.
  assert.deepStrictEqual(linksEtiquetas("<script>var u = '/expedicao/os/etiquetas/id/' + id;</script>", 'http://wms.local/x', '5'), ['http://wms.local/expedicao/os/etiquetas/id/5']);
  assert.deepStrictEqual(linksEtiquetas('<a href="http://outro.host/etiqueta">x</a>', 'http://wms.local/x'), []);
});

test('etiquetas pendentes de conferência', () => {
  assert.deepStrictEqual(lerEtqPendentes(PEND), [{ pedido: '990777', etiqueta: '101000098', produto: 'REF123', descricao: 'PRODUTO FICTICIO 3W', grade: 'UNICA', volume: 'CX', carga: '990777' }]);
  assert.strictEqual(lerEtqPendentes('<table><tr><th>Data</th></tr></table>'), null);
});
