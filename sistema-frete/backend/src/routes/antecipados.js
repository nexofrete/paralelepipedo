// Antecipados (409, Faturamento): /api/antecipados. Regras em src/antecipados.js. Aberta a quem abre a tela Pedidos.
const express = require('express');
const multer = require('multer');
const { autenticar, permitir } = require('../middlewareAuth');
const { registrar } = require('../auditoria');
const a = require('../antecipados');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 60 * 1024 * 1024 } });
const rota = (fn) => async (req, res) => {
  try { res.json(await fn(req)); } catch (err) { if (!err.status) console.error('[antecipados]', err.message); res.status(err.status || 500).json({ erro: err.status ? err.message : 'Erro nos antecipados.' }); }
};
router.get('/', autenticar, rota((req) => a.lista(req.query)));
// Carregar a planilha dos antecipados direto nesta tela (a da Timeline com PRAZO também serve; aqui só os antecipados são gravados).
router.post('/planilha', autenticar, permitir('pode_editar_registros'), upload.single('arquivo'), rota(async (req) => {
  if (!req.file) throw Object.assign(new Error('Nenhum arquivo enviado.'), { status: 400 });
  const r = await a.importar(req.file.buffer);
  await a.registrarLeitura(req.file.buffer, req.file.originalname, r.antecipados);
  registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'importar_antecipados', detalhes: `Antecipados: planilha ${String(req.file.originalname || '').slice(0, 120)}: ${r.antecipados} pedido(s), ${r.novos} novo(s)` });
  return r;
}));
// Copiou o texto para o financeiro (os "a cobrar" passam para "enviado").
router.post('/copiado', autenticar, permitir('pode_editar_registros'), rota(async (req) => {
  const r = await a.copiado(req.body?.pedidos, req.usuario);
  registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'antecipados', detalhes: `Antecipados: copiou para o financeiro ${r.pedidos} pedido(s): ${(req.body?.pedidos || []).slice(0, 20).join(', ')}` });
  return r;
}));
// Situação da cobrança e observação de um pedido.
router.put('/:pedido', autenticar, permitir('pode_editar_registros'), rota(async (req) => {
  const r = await a.salvar(req.params.pedido, req.body || {}, req.usuario);
  if ('valor_cobrar' in (req.body || {})) registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'antecipados', detalhes: `Antecipados: pedido ${req.params.pedido} valor a cobrar antecipado = ${req.body.valor_cobrar ?? 'o total'}` });
  if ('cobranca' in (req.body || {})) registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'antecipados', detalhes: `Antecipados: pedido ${req.params.pedido} cobrança = ${req.body.cobranca}` });
  return r;
}));

module.exports = router;
