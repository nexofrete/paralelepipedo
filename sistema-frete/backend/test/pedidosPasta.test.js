const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { listar } = require('../src/pedidosPasta');

test('pasta das planilhas: planilhas e PDFs, sem temporários do Excel e sem as que ainda estão sendo gravadas', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pdpasta-'));
  try {
    for (const f of ['TIMELINE.xlsx', 'ACOMP.csv', '~$TIMELINE.xlsx', 'leia-me.txt', 'LIBERACAO.pdf', 'NOVA.xls']) fs.writeFileSync(path.join(d, f), 'x');
    const velho = new Date(Date.now() - 120000);
    ['TIMELINE.xlsx', 'ACOMP.csv', 'LIBERACAO.pdf'].forEach((f) => fs.utimesSync(path.join(d, f), velho, velho));
    const l = listar(d).sort((a, b) => a.nome.localeCompare(b.nome));
    assert.deepStrictEqual(l.map((a) => a.nome), ['ACOMP.csv', 'LIBERACAO.pdf', 'NOVA.xls', 'TIMELINE.xlsx']);
    assert.deepStrictEqual(l.map((a) => a.recente), [false, false, true, false]);
    assert.throws(() => listar(path.join(d, 'nao-existe')), /Pasta não encontrada/);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
