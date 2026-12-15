// Mesa de operação (408): /api/mesa. Regras em src/mesaOperacao.js. Aberta a quem abre a tela Pedidos.
const express = require('express');
const { autenticar } = require('../middlewareAuth');
const { registrar } = require('../auditoria');
const m = require('../mesaOperacao');

const router = express.Router();
const rota = (fn) => async (req, res) => {
  try { res.json(await fn(req)); } catch (err) { if (!err.status) console.error('[mesa de operação]', err.message); res.status(err.status || 500).json({ erro: err.status ? err.message : 'Erro na mesa de operação.' }); }
};
router.get('/', autenticar, rota((req) => m.painel(req, req.query)));
router.get('/pedido/:pedido', autenticar, rota((req) => m.ficha(req, req.params.pedido)));
// Ficha: lê na hora, na OS do WMS, o Box, as etiquetas conferidas/pendentes e quais estão pendentes (no máximo 1 vez por minuto por pedido).
router.post('/pedido/:pedido/conferencia', autenticar, rota((req) => require('../wms').conferenciaAgora(req.params.pedido)));
// Exceção: assumir, soltar, comentar, resolver ou reabrir.
router.post('/excecao', autenticar, rota(async (req) => {
  const { chave, acao, texto } = req.body || {};
  const t = await m.tratar(chave, acao, texto, req.usuario);
  if (['assumir', 'resolver', 'reabrir'].includes(acao)) registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'mesa_operacao', detalhes: `Mesa de operação: ${acao} ${chave}${texto ? ` (${String(texto).slice(0, 120)})` : ''}` });
  return t;
}));
// Prioridade do pedido (liga com o motivo ou desliga).
router.post('/prioridade', autenticar, rota(async (req) => {
  const { pedido, ligar, motivo } = req.body || {};
  const r = await m.priorizar(pedido, !!ligar, motivo, req.usuario);
  registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'mesa_operacao', detalhes: `Mesa de operação: pedido ${pedido} ${ligar ? `prioritário${motivo ? ` (${String(motivo).slice(0, 120)})` : ''}` : 'sem prioridade'}` });
  return r;
}));
// Capacidade da expedição (quem edita registros).
router.put('/capacidade', autenticar, rota(async (req) => {
  if (!(req.usuario?.perfil === 'admin' || req.usuario?.pode_editar_registros)) throw Object.assign(new Error('Sem permissão para mudar a capacidade.'), { status: 403 });
  const r = await m.salvarCapacidade(req.body || {}, req.usuario);
  registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'mesa_operacao', detalhes: `Mesa de operação: capacidade da expedição — padrão ${r.padrao ?? '-'}, hoje ${r.hoje ?? '(padrão)'}${r.motivo ? ` (${r.motivo})` : ''}, amanhã ${r.amanha ?? '(padrão)'}` });
  return r;
}));
// Visão em abas (src/mesaAbas.js).
const ab = require('../mesaAbas');
const podeEditar = (req) => req.usuario?.perfil === 'admin' || req.usuario?.pode_editar_registros;
router.get('/abas', autenticar, rota((req) => ab.abas(req, req.query)));
router.post('/emitir', autenticar, rota(async (req) => {
  const r = await ab.emitir(req.body?.pedidos, !!req.body?.desfazer, req.usuario);
  registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'mesa_operacao', detalhes: `Mesa de operação: ${r.desfeito ? 'desfez a emissão' : 'emitiu as etiquetas'} de ${r.pedidos} pedido(s): ${[].concat(req.body?.pedidos || []).slice(0, 30).join(', ')}` });
  return r;
}));
router.post('/pendencia', autenticar, rota(async (req) => {
  const r = await ab.pendencia(req.body?.chave, req.body || {}, req.usuario);
  if (req.body?.resolver || req.body?.reabrir) registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'mesa_operacao', detalhes: `Mesa de operação: ${req.body.resolver ? 'resolveu' : 'reabriu'} ${req.body.chave}` });
  return r;
}));
router.put('/abas/config', autenticar, rota(async (req) => {
  if (!podeEditar(req)) throw Object.assign(new Error('Sem permissão para mudar os motivos e limites.'), { status: 403 });
  const r = await ab.salvarConfig(req.body || {}, req.usuario);
  registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'mesa_operacao', detalhes: 'Mesa de operação: motivos e limites das abas' });
  return r;
}));
module.exports = router;
