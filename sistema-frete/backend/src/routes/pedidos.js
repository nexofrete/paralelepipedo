// Pedidos (405) e Pré-notas fiscais (406), fretes contratados. Regras em src/pedidos.js.
const express = require('express');
const multer = require('multer');
const { autenticar, permitir } = require('../middlewareAuth');
const { registrar } = require('../auditoria');
const p = require('../pedidos');

const router = express.Router();
const rota = (fn) => async (req, res) => {
  try { res.json(await fn(req)); } catch (err) { if (!err.status) console.error('[pedidos]', err.message); res.status(err.status || 500).json({ erro: err.status ? err.message : 'Erro ao carregar os pedidos.' }); }
};
// Buscando por texto e nada achado com o filtro de status do ERP: procura de novo com qualquer status (o pedido faturado no
// Alterdata muda de status e sumiria da busca), em qualquer data, e avisa com fora_do_filtro.
router.get('/', autenticar, rota(async (req) => {
  const q = { ...req.query, semFiltroErp: false };
  const r = await p.pedidos(req, q);
  if (!r.pedidos.length && String(q.busca || '').trim()) {
    const r2 = await p.pedidos(req, { ...q, semFiltroErp: true, de: '2000-01-01', ate: '' });
    if (r2.pedidos.length) return { ...r2, fora_do_filtro: true };
  }
  return r;
}));
router.get('/pre-notas', autenticar, rota((req) => p.prenotas(req, req.query)));
// Filtro da tela Pedidos pelo status/tipo do pedido no ERP (quem edita registros muda).
router.put('/config', autenticar, permitir('pode_editar_registros'), rota(async (req) => {
  const r = await p.salvarConfig(req.body, req.usuario);
  registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'config_pedidos', detalhes: r.filtrar ? `Tela Pedidos: só status ${r.estatus.join(', ')}${r.tipos.length ? ` e tipo ${r.tipos.join(', ')}` : ''}` : 'Tela Pedidos: todos os pedidos (sem filtro de status)' });
  return r;
}));
// POST /api/pedidos/wms  (planilha exportada do WMS: "Número Pedido", "Status/WMS", "Data Início"...)
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 60 * 1024 * 1024 } });
// Liberação comercial: e-mails de liberação em PDF (um ou vários) e a data digitada à mão em um pedido.
router.post('/liberacao-comercial/pdf', autenticar, permitir('pode_editar_registros'), upload.array('arquivos', 20), rota(async (req) => {
  if (!req.files?.length) throw Object.assign(new Error('Nenhum PDF enviado.'), { status: 400 });
  const lc = require('../liberacaoComercial');
  const resultados = [];
  for (const f of req.files) {
    try { resultados.push(await lc.importarPdf(f.buffer, req.usuario, String(f.originalname || '').slice(0, 200))); } catch (e) { resultados.push({ arquivo: f.originalname, erro: e.message }); }
  }
  const ok = resultados.filter((r) => !r.erro);
  registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'liberacao_comercial', detalhes: `Importou ${ok.length} e-mail(s) de liberação comercial: ${ok.reduce((t, r) => t + r.gravados, 0)} pedido(s) gravados` });
  return { resultados };
}));
// Observação do pedido (quem edita registros).
router.put('/observacao/:pedido', autenticar, permitir('pode_editar_registros'), rota(async (req) => {
  const r = await p.salvarObservacao(req.params.pedido, req.body?.texto, req.usuario);
  registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'observacao_pedido', detalhes: `Pedido ${r.numero_pedido}: ${r.texto ? `observação "${r.texto}"` : 'observação apagada'}` });
  return r;
}));
router.put('/liberacao-comercial/:pedido', autenticar, permitir('pode_editar_registros'), rota(async (req) => {
  const r = await require('../liberacaoComercial').salvarManual(req.params.pedido, req.body?.liberado_em, req.usuario);
  registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'liberacao_comercial', detalhes: `Pedido ${r.numero_pedido}: liberação comercial ${r.liberado_em ? `digitada (${r.liberado_em})` : 'apagada'}` });
  return r;
}));
router.post('/wms', autenticar, permitir('pode_editar_registros'), upload.single('arquivo'), rota(async (req) => {
  if (!req.file) throw Object.assign(new Error('Nenhum arquivo enviado.'), { status: 400 });
  const r = await require('../pedidosWms').importar(req.file.buffer);
  registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'importar_wms', detalhes: `Importou a planilha do WMS: ${r.pedidos} pedido(s)` });
  return r;
}));
// POST /api/pedidos/planilhas — "Carregar planilhas" da tela Pedidos: um ou vários arquivos; cada um é reconhecido pelos
// títulos: Timeline de pedidos do ERP (NR_PEDIDO) e/ou planilha do WMS (Número Pedido ou Cargas com colunas do WMS).
router.post('/planilhas', autenticar, permitir('pode_editar_registros'), upload.array('arquivos', 10), rota(async (req) => {
  if (!req.files?.length) throw Object.assign(new Error('Nenhum arquivo enviado.'), { status: 400 });
  const resultados = [];
  for (const f of req.files) {
    const nome = String(f.originalname || '').slice(0, 200);
    try { resultados.push(await require('../pedidosPasta').processar(f.buffer, nome, req.usuario)); } catch (e) { resultados.push({ arquivo: nome, erro: e.message }); }
  }
  return { resultados };
}));
// Pasta das planilhas: configurar (admin: o caminho é uma pasta do servidor) e "Verificar agora" (quem edita registros).
const apenasAdminPasta = (req, res, next) => (req.usuario?.perfil === 'admin' ? next() : res.status(403).json({ erro: 'Só o administrador configura a pasta.' }));
router.get('/pasta', autenticar, permitir('pode_editar_registros'), rota(() => require('../pedidosPasta').config()));
router.put('/pasta', autenticar, apenasAdminPasta, rota(async (req) => {
  const r = await require('../pedidosPasta').salvarConfig(req.body, req.usuario);
  registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'config_pedidos', detalhes: r.ativo ? `Pasta das planilhas de pedidos: ${r.caminho} a cada ${r.intervalo_min} min` : 'Pasta das planilhas de pedidos desligada' });
  return r;
}));
router.get('/pasta/andamento', autenticar, permitir('pode_editar_registros'), rota(() => require('../pedidosPasta').andamento()));
router.post('/pasta/verificar', autenticar, permitir('pode_editar_registros'), rota((req) => require('../pedidosPasta').verificar({ manual: true, todos: !!req.body?.todos })));
// Ligação direta com o banco do ERP (src/erpBanco.js): configurar e testar (admin), "Atualizar do ERP" (quem edita registros).
const apenasAdminErp = (req, res, next) => (req.usuario?.perfil === 'admin' ? next() : res.status(403).json({ erro: 'Só o administrador configura a ligação com o ERP.' }));
router.get('/erp-banco', autenticar, permitir('pode_editar_registros'), rota(() => require('../erpBanco').config()));
router.put('/erp-banco', autenticar, apenasAdminErp, rota(async (req) => {
  const r = await require('../erpBanco').salvarConfig(req.body || {});
  registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'config_erp_banco', detalhes: `Ligação com o ERP (banco): ${r.servidor} / ${r.banco}, usuário ${r.usuario}, visões ${r.visoes.join(', ')}${r.ativo ? `, automático a cada ${r.intervalo_min} min` : ''}` });
  return r;
}));
router.post('/erp-banco/testar', autenticar, apenasAdminErp, rota((req) => require('../erpBanco').testar(req.body || null)));
router.get('/erp-banco/andamento', autenticar, permitir('pode_editar_registros'), rota(() => require('../erpBanco').andamento()));
router.post('/erp-banco/atualizar', autenticar, permitir('pode_editar_registros'), rota((req) => require('../erpBanco').atualizar({ usuario: req.usuario })));
// Frases prontas da observação: todos leem; quem edita registros cadastra.
router.get('/observacao/:pedido/historico', autenticar, rota((req) => p.historicoObservacao(req.params.pedido)));
router.get('/frases', autenticar, rota(async () => ({ frases: await p.obsProntas() })));
router.put('/frases', autenticar, permitir('pode_editar_registros'), rota(async (req) => {
  const frases = await p.salvarObsProntas(req.body?.frases);
  registrar({ usuarioId: req.usuario.id, usuarioNome: req.usuario.nome, acao: 'config_pedidos', detalhes: `Frases prontas da observação: ${frases.length} frase(s)` });
  return { frases };
}));
module.exports = router;
