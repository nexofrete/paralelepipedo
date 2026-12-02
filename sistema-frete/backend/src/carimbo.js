// Carimbo da versão que está rodando (login, painel e "Sobre o sistema"):
//  - pacote: de quando é o código — o mais novo entre o carimbo do empacotador (pacote.json) e a data do arquivo mais novo
//    do servidor (o pacote baixado e a atualização pela tela mantêm a data dos arquivos);
//  - atualizado_em: quando a última atualização foi aplicada neste computador (dados/ultima-atualizacao.json).
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
function carimboDoPacote() {
  try { return JSON.parse(fs.readFileSync(path.join(RAIZ, 'pacote.json'), 'utf8')).gerado_em || null; } catch { return null; }
}
function dataDoCodigo() {
  let max = 0;
  const olhar = (pasta) => {
    try { for (const n of fs.readdirSync(pasta)) { if (/\.(js|json|html|css)$/.test(n)) { const t = fs.statSync(path.join(pasta, n)).mtimeMs; if (t > max) max = t; } } } catch { /* sem a pasta */ }
  };
  ['src', 'src/routes', 'public', 'public/js', 'public/css', '.'].forEach((p) => olhar(path.join(RAIZ, p)));
  return max ? new Date(max).toISOString() : null;
}
const PACOTE = [carimboDoPacote(), dataDoCodigo()].filter(Boolean).sort().pop() || null;
function ultimaAtualizacao() {
  try { return JSON.parse(fs.readFileSync(path.join(RAIZ, 'dados', 'ultima-atualizacao.json'), 'utf8')).em || null; } catch { return null; }
}
const texto = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).replace(',', '') : null);

module.exports = { pacote: () => texto(PACOTE), atualizadoEm: () => texto(ultimaAtualizacao()), texto, dataDoCodigo };
