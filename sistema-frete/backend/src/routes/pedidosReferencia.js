// Pedidos por referência (411, Faturamento): /api/pedidos-referencia. Regras em src/pedidosReferencia.js. Aberta a quem abre a tela Pedidos.
const express = require('express');
const multer = require('multer');
const { autenticar, permitir } = require('../middlewareAuth');
const { registrar } = require('../auditoria');
const r = require('../pedidosReferencia');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 60 * 1024 * 1024 } });
const rota = (fn) => async (req, res) => {
  try { res.json(await fn(req)); } catch (err) { if (!err.status) console.error('[pedidos por referência]', err.message); res.status(err.status || 500).json({ erro: err.status ? err.message : 'Erro nos pedidos por referência.' }); }
};
router.get('/pedidos', autenticar, rota((req) => r.pedidos(req.query)));
router.post('/relatorio', autenticar, rota((req) => r.relatorio(req.body?.pedidos)));
router.post('/planilha', autenticar, permitir('pode_editar_registros'), upload.single('arquivo'), rota(async (req) => {
  if (!req.file) throw Object.assign(new Error('Nenhum arquivo enviado.'), { status: 400 });
  const x = await r.importar(req.file.buffer, req.file.originalname, req.usuario);
  registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'importar_itens_pedidos', detalhes: `Pedidos por referência: planilha ${x.arquivo}: ${x.pedidos} pedido(s), ${x.itens} item(ns)` });
  return x;
}));

module.exports = router;
