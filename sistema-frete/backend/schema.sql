-- ============================================================
-- Banco de dados: Sistema de Acompanhamento de Fretes (PostgreSQL)
-- Esse arquivo é executado automaticamente pelo servidor na
-- primeira vez que ele roda. Você não precisa rodar nada manual.
-- ============================================================

CREATE TABLE IF NOT EXISTS usuarios (
    id              SERIAL PRIMARY KEY,
    nome            VARCHAR(150) NOT NULL,
    email           VARCHAR(150) UNIQUE NOT NULL,
    senha_hash      VARCHAR(255) NOT NULL,
    perfil          VARCHAR(20) NOT NULL DEFAULT 'cliente', -- 'admin' ou 'cliente'
    cliente_nome    VARCHAR(150),
    ativo           BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em       TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fretes (
    id                          SERIAL PRIMARY KEY,

    numero_pedido               VARCHAR(50),
    data_pedido                 DATE,

    data_emissao_nf             DATE,
    numero_nf                   VARCHAR(30),
    chave_nfe                   VARCHAR(44) UNIQUE,

    data_emissao_cte            DATE,
    numero_cte                  VARCHAR(30),
    chave_cte                   VARCHAR(44) UNIQUE,

    data_fatura                 DATE,
    numero_fatura                VARCHAR(30),

    cliente                     VARCHAR(150),
    cidade                      VARCHAR(120),
    bairro                      VARCHAR(120),
    uf                          CHAR(2),

    transportadora              VARCHAR(150),
    frete_cif_fob               VARCHAR(10),
    redespacho                  VARCHAR(600),

    valor_faturado              NUMERIC(14,2),
    qtd_volumes                 INTEGER,
    peso_kg                     NUMERIC(12,3),
    cubagem_m3                  NUMERIC(12,4),

    tabela_frete                VARCHAR(80),
    interior_capital            VARCHAR(20),

    valor_frete_tabelado        NUMERIC(14,2),
    valor_frete_negociado       NUMERIC(14,2),
    tde                         NUMERIC(14,2),
    tda                         NUMERIC(14,2),
    reentrega                   NUMERIC(14,2),
    devolucao                   NUMERIC(14,2),
    outras_despesas             NUMERIC(14,2),
    valor_total_frete           NUMERIC(14,2),
    dif_negociado_tabela        NUMERIC(14,2),
    percent_frete               NUMERIC(12,3),

    status                      VARCHAR(40) DEFAULT 'Pendente',
    observacoes                 TEXT,

    xml_nfe_original            TEXT,
    xml_cte_original            TEXT,

    usuario_upload_id           INTEGER REFERENCES usuarios(id),
    criado_em                   TIMESTAMP NOT NULL DEFAULT NOW(),
    atualizado_em                TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fretes_cliente ON fretes (cliente);
CREATE INDEX IF NOT EXISTS idx_fretes_status ON fretes (status);
CREATE INDEX IF NOT EXISTS idx_fretes_numero_pedido ON fretes (numero_pedido);
CREATE INDEX IF NOT EXISTS idx_fretes_numero_nf ON fretes (numero_nf);
CREATE INDEX IF NOT EXISTS idx_fretes_numero_cte ON fretes (numero_cte);
CREATE INDEX IF NOT EXISTS idx_fretes_criado_em ON fretes (criado_em DESC);

-- Contador de cópias da NF-e: o contador é por número da nota,
-- independentemente de quantos registros/CT-e a mesma NF possua.
CREATE TABLE IF NOT EXISTS copias_nf (
    numero_nf       VARCHAR(30) PRIMARY KEY,
    quantidade      INTEGER NOT NULL DEFAULT 0,
    atualizado_em   TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Auditoria: registra as ações importantes feitas pelos usuários no sistema.
CREATE TABLE IF NOT EXISTS auditoria (
    id              SERIAL PRIMARY KEY,
    usuario_id      INTEGER REFERENCES usuarios(id),
    usuario_nome    VARCHAR(150),
    acao            VARCHAR(50) NOT NULL,
    detalhes        TEXT,
    registro_id     INTEGER,
    criado_em       TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_auditoria_criado_em ON auditoria (criado_em DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_usuario ON auditoria (usuario_id);

-- Cadastro de transportadoras: preenchido automaticamente ao importar CT-e,
-- ou manualmente pela tela de Cadastros.
CREATE TABLE IF NOT EXISTS transportadoras (
    id              SERIAL PRIMARY KEY,
    razao_social    VARCHAR(150) NOT NULL,
    cnpj            VARCHAR(20) UNIQUE,
    ie              VARCHAR(30),
    telefone        VARCHAR(30),
    email           VARCHAR(150),
    endereco        VARCHAR(200),
    bairro          VARCHAR(120),
    municipio       VARCHAR(120),
    uf              CHAR(2),
    cep             VARCHAR(15),
    observacoes     TEXT,
    criado_em       TIMESTAMP NOT NULL DEFAULT NOW(),
    atualizado_em   TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_transportadoras_razao_social ON transportadoras (razao_social);

-- Meta de gasto com frete por mês — geral (transportadora NULL) ou por
-- transportadora específica.
CREATE TABLE IF NOT EXISTS metas_frete (
    id              SERIAL PRIMARY KEY,
    mes_referencia  DATE NOT NULL,
    transportadora  VARCHAR(200),
    valor_meta      NUMERIC(14,2) NOT NULL,
    criado_em       TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_metas_frete_unica
  ON metas_frete (mes_referencia, COALESCE(transportadora, ''));

-- Sinistros: avaria, extravio ou furto de carga, por transportadora.
CREATE TABLE IF NOT EXISTS sinistros (
    id                SERIAL PRIMARY KEY,
    numero_pedido     VARCHAR(50),
    transportadora    VARCHAR(200),
    tipo              VARCHAR(20) NOT NULL DEFAULT 'Avaria',
    descricao         TEXT,
    valor_prejuizo    NUMERIC(14,2),
    data_ocorrencia   DATE,
    ressarcido        BOOLEAN NOT NULL DEFAULT FALSE,
    valor_ressarcido  NUMERIC(14,2),
    status            VARCHAR(20) NOT NULL DEFAULT 'Aberto',
    criado_por        VARCHAR(150),
    criado_em         TIMESTAMP NOT NULL DEFAULT NOW(),
    atualizado_em     TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sinistros_transportadora ON sinistros (transportadora);

-- Dados bancários, pra exportar direto pro financeiro sem precisar digitar de novo.
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS banco VARCHAR(100);
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS agencia VARCHAR(20);
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS conta VARCHAR(30);
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS tipo_conta VARCHAR(20);
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS chave_pix VARCHAR(150);
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS url_rastreamento TEXT;

-- Tabela de preço de frete de cada transportadora (pode ter várias por
-- transportadora, ex: uma pra cada destino/UF).
CREATE TABLE IF NOT EXISTS tabelas_preco (
    id                      SERIAL PRIMARY KEY,
    transportadora_id       INTEGER NOT NULL REFERENCES transportadoras(id) ON DELETE CASCADE,
    nome                    VARCHAR(150) NOT NULL,
    uf_destino              CHAR(2),
    cidade_destino          VARCHAR(120),
    tipo_frete              VARCHAR(10),
    valor_minimo            NUMERIC(14,2),
    excedente_por_kg        NUMERIC(14,4),
    ad_valorem_percentual   NUMERIC(6,3),
    gris_percentual         NUMERIC(6,3),
    pedagio                 NUMERIC(14,2),
    tde                     NUMERIC(14,2),
    prazo_dias              INTEGER,
    ativa                   BOOLEAN NOT NULL DEFAULT TRUE,
    observacoes             TEXT,
    criado_em               TIMESTAMP NOT NULL DEFAULT NOW(),
    atualizado_em           TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tabelas_preco_transportadora ON tabelas_preco (transportadora_id);

-- Campos adicionais de tabela de preço, para cobrir propostas comerciais reais
-- de transportadoras (despacho por CT-e, cubagem, devolução/reentrega, etc).
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS despacho_valor NUMERIC(14,2);
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS cubagem_kg_m3 NUMERIC(10,2);
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS devolucao_percentual NUMERIC(6,3);
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS reentrega_percentual NUMERIC(6,3);
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS seguradora VARCHAR(120);
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS condicao_faturamento VARCHAR(200);
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS indice_correcao VARCHAR(200);
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS validade_meses INTEGER;
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS gris_minimo NUMERIC(14,2);
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS tda NUMERIC(14,2);
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS trt NUMERIC(14,2);
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS valor_pallet NUMERIC(14,2);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS valor_total_calculado NUMERIC(14,2);

-- Guarda uma "foto" da tabela de preço (com todos os trechos) toda vez que
-- ela é editada, antes de aplicar a mudança — assim um frete antigo sempre
-- pode ser conferido com o preço que valia NA ÉPOCA, não o preço de hoje.
CREATE TABLE IF NOT EXISTS tabelas_preco_versoes (
    id                SERIAL PRIMARY KEY,
    tabela_preco_id   INTEGER NOT NULL REFERENCES tabelas_preco(id) ON DELETE CASCADE,
    dados_json        JSONB NOT NULL,
    usuario_nome      VARCHAR(150),
    criado_em         TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tabelas_preco_versoes_tabela ON tabelas_preco_versoes (tabela_preco_id, criado_em DESC);

-- Reajuste em lote (src/reajusteTabelas.js): um % aplicado em várias tabelas, agora ou numa data.
-- versoes = { tabela_id: id da foto em tabelas_preco_versoes } para desfazer.
-- vigencia_desde: a validade (validade_meses) passa a contar daqui quando o reajuste renova a tabela.
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS vigencia_desde DATE;
CREATE TABLE IF NOT EXISTS reajustes_tabela (
    id                SERIAL PRIMARY KEY,
    criado_em         TIMESTAMP NOT NULL DEFAULT NOW(),
    usuario_id        INTEGER,
    usuario_nome      VARCHAR(150),
    percentual        NUMERIC(8,3) NOT NULL,
    campos            JSONB NOT NULL DEFAULT '{}',
    filtros           JSONB NOT NULL DEFAULT '{}',
    excluir           INTEGER[] NOT NULL DEFAULT '{}',
    vigencia          DATE NOT NULL,
    renovar_validade  BOOLEAN NOT NULL DEFAULT TRUE,
    indice            VARCHAR(80),
    observacao        VARCHAR(300),
    previstas         INTEGER,
    status            VARCHAR(12) NOT NULL DEFAULT 'agendado',
    aplicado_em       TIMESTAMP,
    tabelas           INTEGER[],
    versoes           JSONB,
    desfeito_em       TIMESTAMP,
    desfeito_por      VARCHAR(150)
);
CREATE INDEX IF NOT EXISTS idx_reajustes_tabela_status ON reajustes_tabela (status, vigencia);

-- Faixas de peso dentro de cada tabela de preço (ex: de 0 a 100kg = R$1,20/kg;
-- de 100 a 500kg = R$0,95/kg, etc).
CREATE TABLE IF NOT EXISTS tabela_preco_faixas (
    id                  SERIAL PRIMARY KEY,
    tabela_preco_id     INTEGER NOT NULL REFERENCES tabelas_preco(id) ON DELETE CASCADE,
    peso_de             NUMERIC(12,3),
    peso_ate            NUMERIC(12,3),
    valor_por_kg        NUMERIC(14,4) NOT NULL,
    ordem               INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_tabela_preco_faixas_tabela ON tabela_preco_faixas (tabela_preco_id);
ALTER TABLE tabela_preco_faixas ADD COLUMN IF NOT EXISTS modo_calculo VARCHAR(10) NOT NULL DEFAULT 'volume';
ALTER TABLE tabela_preco_faixas ADD COLUMN IF NOT EXISTS valor_kg_excedente NUMERIC(14,4);
ALTER TABLE tabela_preco_faixas ADD COLUMN IF NOT EXISTS regiao VARCHAR(60);

-- Muitas transportadoras cobram por PRAÇA DE DESTINO + TIPO DE CARGA
-- (ex: Caixa, Tapete até 10 volumes, Tapete acima de 10 volumes) em vez de
-- faixa de peso — por isso essas colunas são opcionais e adicionadas depois.
ALTER TABLE tabela_preco_faixas ADD COLUMN IF NOT EXISTS origem VARCHAR(80);
ALTER TABLE tabela_preco_faixas ADD COLUMN IF NOT EXISTS destino VARCHAR(80);
ALTER TABLE tabela_preco_faixas ADD COLUMN IF NOT EXISTS tipo_carga VARCHAR(80);
ALTER TABLE tabela_preco_faixas ADD COLUMN IF NOT EXISTS frete_minimo NUMERIC(14,2);
ALTER TABLE tabela_preco_faixas ADD COLUMN IF NOT EXISTS volume_minimo INTEGER;
ALTER TABLE tabela_preco_faixas ADD COLUMN IF NOT EXISTS prazo_dias INTEGER;
ALTER TABLE tabela_preco_faixas ADD COLUMN IF NOT EXISTS cidades TEXT;

-- Configuração de backup automático do banco de dados (registro único).
CREATE TABLE IF NOT EXISTS configuracao_backup (
    id                      INTEGER PRIMARY KEY DEFAULT 1,
    ativo                   BOOLEAN NOT NULL DEFAULT FALSE,
    frequencia              VARCHAR(20) NOT NULL DEFAULT 'diario',   -- 'diario' ou 'semanal'
    horario                 VARCHAR(5) NOT NULL DEFAULT '02:00',      -- HH:MM, 24h
    dia_semana              INTEGER,                                  -- 0 (domingo) a 6 (sábado), só se semanal
    manter_ultimos          INTEGER NOT NULL DEFAULT 7,
    caminho_pg_dump         VARCHAR(300),                             -- opcional, se pg_dump não estiver no PATH
    ultimo_backup_em        TIMESTAMP,
    ultimo_backup_status    VARCHAR(20),
    ultimo_backup_mensagem  TEXT,
    CONSTRAINT configuracao_backup_unica CHECK (id = 1)
);
-- Senha do backup (opcional, guardada criptografada): protege a chave do sistema
-- (config.json) dentro do .zip — sem ela, uma cópia na nuvem não abre o certificado.
ALTER TABLE configuracao_backup ADD COLUMN IF NOT EXISTS senha_cripto TEXT;

-- Avisos que o admin dispara para todos os usuários logados (ex: manutenção programada).
CREATE TABLE IF NOT EXISTS avisos (
    id                  SERIAL PRIMARY KEY,
    mensagem            TEXT NOT NULL,
    tipo                VARCHAR(20) NOT NULL DEFAULT 'info', -- 'info', 'aviso' ou 'urgente'
    criado_por_nome     VARCHAR(150),
    criado_em           TIMESTAMP NOT NULL DEFAULT NOW(),
    expira_em           TIMESTAMP,
    ativo               BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS idx_avisos_ativo ON avisos (ativo, criado_em DESC);

-- Mensagens internas entre usuários, com anexos.
CREATE TABLE IF NOT EXISTS mensagens (
    id                  SERIAL PRIMARY KEY,
    remetente_id        INTEGER REFERENCES usuarios(id),
    remetente_nome      VARCHAR(150),
    destinatario_id     INTEGER NOT NULL REFERENCES usuarios(id),
    destinatario_nome   VARCHAR(150),
    assunto             VARCHAR(200),
    corpo               TEXT,
    lida                BOOLEAN NOT NULL DEFAULT FALSE,
    criado_em           TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mensagens_destinatario ON mensagens (destinatario_id, criado_em DESC);
CREATE INDEX IF NOT EXISTS idx_mensagens_remetente ON mensagens (remetente_id, criado_em DESC);

CREATE TABLE IF NOT EXISTS mensagens_anexos (
    id                  SERIAL PRIMARY KEY,
    mensagem_id         INTEGER NOT NULL REFERENCES mensagens(id) ON DELETE CASCADE,
    nome_original       VARCHAR(255),
    nome_arquivo        VARCHAR(255),
    tamanho             INTEGER,
    tipo_mime           VARCHAR(120)
);
ALTER TABLE tabela_preco_faixas ALTER COLUMN peso_de DROP NOT NULL;

-- Cadastro da empresa que usa o sistema (um único registro, id fixo = 1).
CREATE TABLE IF NOT EXISTS empresa (
    id              INTEGER PRIMARY KEY DEFAULT 1,
    razao_social    VARCHAR(150),
    nome_fantasia   VARCHAR(150),
    cnpj            VARCHAR(20),
    ie              VARCHAR(30),
    telefone        VARCHAR(30),
    email           VARCHAR(150),
    endereco        VARCHAR(200),
    bairro          VARCHAR(120),
    municipio       VARCHAR(120),
    uf              CHAR(2),
    cep             VARCHAR(15),
    atualizado_em   TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT empresa_unica CHECK (id = 1)
);

-- Colunas adicionadas depois, para bater exatamente com a planilha
-- (ADD COLUMN IF NOT EXISTS não dá erro se a coluna já existir)
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS pedido_mercus VARCHAR(50);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS gris NUMERIC(14,2);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS numero_mapa VARCHAR(50);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS data_coleta DATE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS data_entrega DATE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS tipo_carga VARCHAR(80);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS nf_cancelada BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS auditoria_calculo TEXT;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS carga_direta BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS impostos_nfe TEXT;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS impostos_cte TEXT;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS valor_total_cte NUMERIC(14,2);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS status_aprovacao VARCHAR(20) NOT NULL DEFAULT 'Pendente';
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS aprovado_por_nome VARCHAR(150);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS aprovado_em TIMESTAMP;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS motivo_rejeicao TEXT;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS justificativa_aprovacao TEXT;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cidade_redespacho VARCHAR(150);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS transportadora_nfe VARCHAR(200);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS transportadora_cte VARCHAR(200);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS pedagio NUMERIC(14,2);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS trt NUMERIC(14,2);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS ad_valorem NUMERIC(14,2);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS tabela_preco_id_usada INTEGER REFERENCES tabelas_preco(id) ON DELETE SET NULL;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS glosa_valor NUMERIC(14,2);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS glosa_motivo TEXT;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS glosa_registrada_por VARCHAR(150);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS glosa_registrada_em TIMESTAMP;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS data_vencimento DATE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS prazo_dias_tabela INTEGER;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS data_entrega_prevista DATE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS sla_status VARCHAR(20);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS canhoto_assinatura TEXT;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS canhoto_foto_arquivo VARCHAR(200);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS canhoto_recebido_por VARCHAR(150);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS canhoto_registrado_em TIMESTAMP;

ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS pode_aprovar_pagamento BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS pode_aprovar_valores_altos BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS dois_fatores_ativo BOOLEAN NOT NULL DEFAULT FALSE;

-- Permissões individuais de cada usuário (usadas quando perfil = 'interno')
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS pode_ver_todos BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS pode_enviar_xml BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS pode_editar_registros BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS pode_excluir_registros BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS pode_gerenciar_usuarios BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS pode_gerenciar_transportadoras BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS pode_gerenciar_tabelas_preco BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS ultimo_acesso TIMESTAMP;

-- Aumenta o limite do campo Redespacho (o texto extraído do XML costuma vir
-- com o endereço completo da transportadora de redespacho, que é longo).
ALTER TABLE fretes ALTER COLUMN redespacho TYPE VARCHAR(600);

-- % Frete cabia só até 999,999%: nota de valor baixo (remessa, amostra, R$ 1)
-- com frete de centenas de reais estourava o campo e travava a gravação.
DO $$ BEGIN
  IF (SELECT numeric_precision FROM information_schema.columns
       WHERE table_name = 'fretes' AND column_name = 'percent_frete') < 12 THEN
    ALTER TABLE fretes ALTER COLUMN percent_frete TYPE NUMERIC(12,3);
  END IF;
END $$;

-- Importação automática da planilha do ERP (preenche campos faltantes dos registros).
CREATE TABLE IF NOT EXISTS configuracao_importacao_erp (
    id                          INTEGER PRIMARY KEY DEFAULT 1,
    ativo                       BOOLEAN NOT NULL DEFAULT FALSE,
    caminho_arquivo             VARCHAR(500),
    intervalo_minutos           INTEGER NOT NULL DEFAULT 15,
    ultimo_mtime_importado      BIGINT,
    ultima_importacao_em        TIMESTAMP,
    ultima_importacao_status    VARCHAR(20),
    ultima_importacao_mensagem  TEXT,
    CONSTRAINT configuracao_importacao_erp_unica CHECK (id = 1)
);

-- Auditoria de frete: sempre que o Valor Frete Negociado (vindo do CT-e) e o
-- Valor Frete Tabelado (calculado pela tabela de preço) estiverem preenchidos,
-- calcula sozinho a diferença entre eles — sem precisar de nenhuma rota fazer isso.
-- Transportadora que levou a nota (v1.72.0). Criadas ANTES do trigger abaixo,
-- porque ele já lê essas colunas (e o UPDATE de correção logo depois dispara o trigger).
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_nao_levou BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS alerta_transportadora_diferente BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_cancelado BOOLEAN NOT NULL DEFAULT FALSE;

-- Status "Não cobrado" (v1.72.0): CT-e que não é pago pela empresa (o tomador
-- é outro — ex: o redespacho pago pelo destinatário). Fica só como histórico
-- da nota: a conferência não mexe nele e ele sai das contas de gasto.
-- Entrega agendada (lida da SSW): criada ANTES do trigger, que já usa a coluna.
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS rastreio_entrega_agendada DATE;
-- Nota devolvida + nota refaturada com CT-e de entrega nas duas: possível
-- cobrança em dobro. O frete marcado não é liberado sozinho (usada pelo trigger).
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS alerta_cobranca_dupla BOOLEAN NOT NULL DEFAULT FALSE;
-- Motivo de conferência manual (devolução/refaturamento): criada ANTES do trigger, que já usa a coluna.
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS motivo_conferencia TEXT;

CREATE OR REPLACE FUNCTION calcular_dif_frete() RETURNS TRIGGER AS $$
BEGIN
  -- Valor Total do Frete = base (Valor Frete Negociado se for Carga Direta,
  -- senão Valor Total Calculado pela tabela) + Outras Despesas.
  IF NEW.carga_direta IS TRUE THEN
    IF NEW.valor_frete_negociado IS NOT NULL THEN
      NEW.valor_total_frete := NEW.valor_frete_negociado + COALESCE(NEW.outras_despesas, 0);
    END IF;
  ELSE
    IF NEW.valor_total_calculado IS NOT NULL THEN
      NEW.valor_total_frete := NEW.valor_total_calculado + COALESCE(NEW.outras_despesas, 0);
    END IF;
  END IF;

  -- Dif. Negociado x Tabela = Valor Total do Frete comparado com o Vlr. CT-e.
  IF NEW.valor_total_frete IS NOT NULL AND NEW.valor_total_cte IS NOT NULL THEN
    NEW.dif_negociado_tabela := NEW.valor_total_frete - NEW.valor_total_cte;
  END IF;

  -- % Frete: quanto o frete representa do valor da mercadoria (nota fiscal).
  IF NEW.valor_total_frete IS NOT NULL AND NEW.valor_faturado IS NOT NULL AND NEW.valor_faturado > 0 THEN
    -- Acima do que o campo guarda (nota de centavos) fica vazio, sem travar a gravação.
    NEW.percent_frete := CASE WHEN ABS(NEW.valor_total_frete / NEW.valor_faturado) < 1e7
                              THEN ROUND((NEW.valor_total_frete / NEW.valor_faturado) * 100, 3) END;
  END IF;

  -- SLA: data prevista de entrega = data da coleta (ou emissão do CT-e, se
  -- não tiver coleta) + prazo (dias) do trecho usado no cálculo. Comparando
  -- com a Data de Entrega real, sabe se chegou "No Prazo" ou "Atrasado".
  IF NEW.prazo_dias_tabela IS NOT NULL AND COALESCE(NEW.data_coleta, NEW.data_emissao_cte) IS NOT NULL THEN
    NEW.data_entrega_prevista := COALESCE(NEW.data_coleta, NEW.data_emissao_cte) + (NEW.prazo_dias_tabela || ' days')::INTERVAL;
  END IF;
  -- Entrega AGENDADA (pelo cliente, informada na SSW): o prazo passa a ser a
  -- data agendada — a transportadora não tem como entregar antes dela.
  IF NEW.rastreio_entrega_agendada IS NOT NULL THEN
    NEW.data_entrega_prevista := NEW.rastreio_entrega_agendada;
  END IF;
  IF NEW.data_entrega IS NOT NULL AND NEW.data_entrega_prevista IS NOT NULL THEN
    NEW.sla_status := CASE WHEN NEW.data_entrega <= NEW.data_entrega_prevista THEN 'No Prazo' ELSE 'Atrasado' END;
  ELSE
    NEW.sla_status := NULL;
  END IF;

  -- Se Valor Total do Frete bater com o Vlr. CT-e (dentro da margem de
  -- tolerância configurada), libera o pagamento e aprova sozinho. Se
  -- divergir de verdade (fora da margem), prende como "Frete Retido" —
  -- exceto se já foi aprovado manualmente, cancelado ou faturado. CT-e
  -- cancelado por evento nunca passa pela conferência.
  -- Nota com CT-e de transportadoras diferentes (ainda sem decidir quem
  -- levou) nunca é liberada sozinha: fica retida até alguém decidir.
  IF NEW.valor_total_frete IS NOT NULL AND NEW.valor_total_cte IS NOT NULL
     AND NOT COALESCE(NEW.cte_cancelado, FALSE) AND NOT COALESCE(NEW.cte_nao_levou, FALSE)
     AND COALESCE(NEW.status, '') <> 'Não cobrado' THEN
    -- Carga Direta nunca é liberada sozinha: o "negociado" vem do próprio CT-e,
    -- então a conferência compararia o CT-e com ele mesmo. Precisa de uma pessoa.
    -- Frete REJEITADO por uma pessoa também não é aprovado de novo pelo sistema.
    IF NOT COALESCE(NEW.alerta_transportadora_diferente, FALSE) AND NOT COALESCE(NEW.alerta_cobranca_dupla, FALSE)
       AND NULLIF(NEW.motivo_conferencia, '') IS NULL
       AND NEW.carga_direta IS NOT TRUE
       AND NEW.status_aprovacao IS DISTINCT FROM 'Rejeitado'
       AND ABS(NEW.valor_total_frete - NEW.valor_total_cte) <= COALESCE(
          tolerancia_auditoria(NEW.tabela_preco_id_usada, COALESCE(NEW.transportadora_cte, NEW.transportadora), NEW.valor_total_cte), 0) THEN
      -- Não mexe em frete cancelado/faturado, nem sobrescreve aprovação manual.
      IF COALESCE(NEW.status, 'Pendente') NOT IN ('Cancelado', 'Faturado') THEN
        NEW.status := 'Liberado p/ Pagamento';
        IF NEW.status_aprovacao IS DISTINCT FROM 'Aprovado' THEN
          NEW.status_aprovacao := 'Aprovado';
          NEW.aprovado_por_nome := 'Sistema (conferência automática)';
          NEW.aprovado_em := NOW();
        END IF;
      END IF;
    -- Divergente, Carga Direta ou rejeitado: fica retido até uma pessoa aprovar.
    ELSIF (NEW.status_aprovacao IS DISTINCT FROM 'Aprovado' OR NEW.aprovado_por_nome = 'Sistema (conferência automática)')
          AND COALESCE(NEW.status, 'Pendente') NOT IN ('Cancelado', 'Faturado') THEN
      NEW.status := 'Frete Retido';
      IF NEW.aprovado_por_nome = 'Sistema (conferência automática)' THEN
        NEW.status_aprovacao := 'Pendente';
        NEW.aprovado_por_nome := NULL;
        NEW.aprovado_em := NULL;
      END IF;
    END IF;
  END IF;

  -- CT-e da transportadora que NÃO levou a nota: nunca é pago. Fica retido
  -- (a não ser que já estivesse faturado/cancelado — aí só fica marcado).
  IF COALESCE(NEW.cte_nao_levou, FALSE) AND NEW.status NOT IN ('Cancelado', 'Faturado') THEN
    NEW.status := 'Frete Retido';
    IF NEW.status_aprovacao = 'Aprovado' THEN
      NEW.status_aprovacao := 'Rejeitado';
    END IF;
  END IF;

  -- NF cancelada SEM CT-e: o registro vira Cancelado (sai de "Aguardando CT-e",
  -- das entregas e das contas) — automático, venha o cancelamento do XML da
  -- SEFAZ, do retorno ou da planilha do ERP.
  IF COALESCE(NEW.nf_cancelada, FALSE) AND NEW.chave_cte IS NULL
     AND COALESCE(NEW.status, 'Pendente') NOT IN ('Cancelado', 'Faturado', 'Não cobrado', 'Arquivado') THEN
    NEW.status := 'Cancelado';
  END IF;
  -- Nota ARQUIVADA (histórico sem CT-e) ou FOB/sem frete ("Não cobrado") que
  -- recebe um CT-e depois: volta para a conferência normal.
  IF TG_OP = 'UPDATE' AND OLD.chave_cte IS NULL AND NEW.chave_cte IS NOT NULL AND NEW.frete_principal_id IS NULL
     AND NEW.status IN ('Arquivado', 'Não cobrado') AND NOT COALESCE(NEW.nf_cancelada, FALSE) THEN
    NEW.status := 'Pendente';
  END IF;

  -- Nota cancelada (NF ou pedido) que RECEBE um CT-e depois: a transportadora
  -- está cobrando frete de nota cancelada — não pode sumir calado. Fica retido.
  IF TG_OP = 'UPDATE' AND OLD.chave_cte IS NULL AND NEW.chave_cte IS NOT NULL
     AND NEW.status = 'Cancelado' AND NOT COALESCE(NEW.cte_cancelado, FALSE) THEN
    NEW.status := 'Frete Retido';
  END IF;

  -- NF cancelada que tem CT-e: frete de nota cancelada não é pago sem alguém
  -- conferir (normalmente o frete vai para a nota que substituiu). Fica retido,
  -- a não ser que uma PESSOA já tenha aprovado, ou já esteja faturado/cancelado.
  IF COALESCE(NEW.nf_cancelada, FALSE) AND NEW.chave_cte IS NOT NULL AND NOT COALESCE(NEW.cte_cancelado, FALSE)
     AND COALESCE(NEW.status, 'Pendente') NOT IN ('Cancelado', 'Faturado', 'Não cobrado', 'Arquivado')
     AND (NEW.status_aprovacao IS DISTINCT FROM 'Aprovado' OR NEW.aprovado_por_nome = 'Sistema (conferência automática)') THEN
    NEW.status := 'Frete Retido';
    IF NEW.aprovado_por_nome = 'Sistema (conferência automática)' THEN
      NEW.status_aprovacao := 'Pendente';
      NEW.aprovado_por_nome := NULL;
      NEW.aprovado_em := NULL;
    END IF;
  END IF;

  -- Aprovação acompanha o cancelamento: registro Cancelado não tem pagamento a
  -- aprovar. Se sair do Cancelado (ex.: chegou CT-e), volta a Pendente.
  IF NEW.status = 'Cancelado' THEN
    NEW.status_aprovacao := 'Cancelado';
  ELSIF NEW.status_aprovacao = 'Cancelado' THEN
    NEW.status_aprovacao := 'Pendente';
    NEW.aprovado_por_nome := NULL;
    NEW.aprovado_em := NULL;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_calcular_dif_frete ON fretes;
CREATE TRIGGER trg_calcular_dif_frete
  BEFORE INSERT OR UPDATE ON fretes
  FOR EACH ROW EXECUTE FUNCTION calcular_dif_frete();

-- Correção (v1.64.8): CT-e importados sem vTotDFe ficaram com valor_total_cte
-- vazio e por isso nunca passaram pela conferência automática. Preenche com o
-- valor da prestação (vTPrest); o UPDATE dispara o trigger acima e confere.
-- Só atinge registros ainda vazios, então rodar de novo a cada início é inofensivo.
UPDATE fretes
   SET valor_total_cte = valor_frete_negociado
 WHERE valor_total_cte IS NULL
   AND valor_frete_negociado IS NOT NULL
   AND chave_cte IS NOT NULL;

-- Trava de segurança: mesmo que alguém tente pular a interface e mexer direto
-- no banco, não deixa marcar "Liberado p/ Pagamento" sem aprovação registrada.
CREATE OR REPLACE FUNCTION validar_liberacao_pagamento() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'Liberado p/ Pagamento' AND NEW.status_aprovacao IS DISTINCT FROM 'Aprovado' THEN
    RAISE EXCEPTION 'Só é possível liberar pagamento de fretes aprovados.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validar_liberacao_pagamento ON fretes;
CREATE TRIGGER trg_validar_liberacao_pagamento
  BEFORE INSERT OR UPDATE ON fretes
  FOR EACH ROW EXECUTE FUNCTION validar_liberacao_pagamento();

-- Configuração de segurança: tempo de inatividade até deslogar sozinho.
CREATE TABLE IF NOT EXISTS configuracao_seguranca (
    id                          INTEGER PRIMARY KEY DEFAULT 1,
    tempo_inatividade_minutos   INTEGER,
    CONSTRAINT configuracao_seguranca_unica CHECK (id = 1)
);

-- Configuração de envio de email (SMTP), pra mandar o espelho do cálculo
-- direto pra transportadora quando tem divergência.
CREATE TABLE IF NOT EXISTS configuracao_email (
    id              INTEGER PRIMARY KEY DEFAULT 1,
    ativo           BOOLEAN NOT NULL DEFAULT FALSE,
    smtp_host       VARCHAR(200),
    smtp_porta      INTEGER DEFAULT 587,
    smtp_seguro     BOOLEAN NOT NULL DEFAULT FALSE,
    smtp_usuario    VARCHAR(200),
    smtp_senha      VARCHAR(300),
    email_remetente VARCHAR(200),
    nome_remetente  VARCHAR(150),
    resumo_semanal_ativo BOOLEAN NOT NULL DEFAULT FALSE,
    resumo_semanal_email VARCHAR(200),
    CONSTRAINT configuracao_email_unica CHECK (id = 1)
);

CREATE TABLE IF NOT EXISTS configuracao_whatsapp (
    id                     INTEGER PRIMARY KEY DEFAULT 1,
    ativo                  BOOLEAN NOT NULL DEFAULT FALSE,
    twilio_account_sid     VARCHAR(200),
    twilio_auth_token      VARCHAR(200),
    twilio_numero_whatsapp VARCHAR(30),
    numero_destino         VARCHAR(30),
    CONSTRAINT configuracao_whatsapp_unica CHECK (id = 1)
);
INSERT INTO configuracao_whatsapp (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- Margem de tolerância da auditoria: diferenças pequenas (arredondamento) não
-- devem travar o frete como "Frete Retido" sozinho.
CREATE TABLE IF NOT EXISTS configuracao_auditoria (
    id                    INTEGER PRIMARY KEY DEFAULT 1,
    tolerancia_valor      NUMERIC(14,2) NOT NULL DEFAULT 0,
    tolerancia_percentual NUMERIC(6,3) NOT NULL DEFAULT 0,
    CONSTRAINT configuracao_auditoria_unica CHECK (id = 1)
);
INSERT INTO configuracao_auditoria (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
ALTER TABLE configuracao_auditoria ADD COLUMN IF NOT EXISTS limite_alcada_aprovacao NUMERIC(14,2);

-- Tolerância por transportadora e por componente (src/toleranciaAuditoria.js). transportadora_id NULL = todas;
-- componente 'total' = o frete inteiro. Sem regra, vale a tolerância geral acima.
CREATE TABLE IF NOT EXISTS auditoria_tolerancias (
    id                SERIAL PRIMARY KEY,
    transportadora_id INTEGER REFERENCES transportadoras(id) ON DELETE CASCADE,
    componente        VARCHAR(20) NOT NULL DEFAULT 'total',
    valor             NUMERIC(14,2) NOT NULL DEFAULT 0,
    percentual        NUMERIC(6,3) NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_auditoria_tolerancias_unica ON auditoria_tolerancias (COALESCE(transportadora_id, 0), componente);
-- Tolerância (R$) do TOTAL do frete para a conferência automática: a da transportadora (pela tabela usada
-- no cálculo ou pelo nome) ou a geral. Vale o maior entre o valor fixo e o % da base.
CREATE OR REPLACE FUNCTION tolerancia_auditoria(p_tabela INTEGER, p_nome TEXT, p_base NUMERIC) RETURNS NUMERIC AS $$
  SELECT COALESCE(
    (SELECT GREATEST(a.valor, a.percentual / 100 * COALESCE(p_base, 0)) FROM auditoria_tolerancias a
      WHERE a.componente = 'total' AND a.transportadora_id = COALESCE(
        (SELECT tp.transportadora_id FROM tabelas_preco tp WHERE tp.id = p_tabela),
        (SELECT tr.id FROM transportadoras tr WHERE UPPER(TRIM(tr.razao_social)) = UPPER(TRIM(p_nome)) LIMIT 1))
      LIMIT 1),
    (SELECT GREATEST(COALESCE(c.tolerancia_valor, 0), COALESCE(c.tolerancia_percentual, 0) / 100 * COALESCE(p_base, 0)) FROM configuracao_auditoria c WHERE c.id = 1),
    0)
$$ LANGUAGE sql STABLE;

-- Conferência de Fatura (v1.66.0): cada fatura da transportadora conferida
-- no sistema, com a "foto" dos CT-e no momento da conferência (itens).
CREATE TABLE IF NOT EXISTS faturas_frete (
    id                  SERIAL PRIMARY KEY,
    numero              VARCHAR(30) NOT NULL,
    transportadora      VARCHAR(200) NOT NULL,
    data_emissao        DATE,
    data_vencimento     DATE,
    valor_informado     NUMERIC(14,2),
    valor_ctes          NUMERIC(14,2) NOT NULL,
    qtd_ctes            INTEGER NOT NULL,
    total_icms          NUMERIC(14,2),
    total_tabela        NUMERIC(14,2),
    parecer             VARCHAR(40) NOT NULL,
    observacoes         TEXT,
    itens               JSONB NOT NULL,
    codigo_verificacao  VARCHAR(20) NOT NULL,
    conferido_por_id    INTEGER,
    conferido_por_nome  VARCHAR(150),
    conferido_em        TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT faturas_frete_unica UNIQUE (numero, transportadora)
);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS fatura_id INTEGER REFERENCES faturas_frete(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_fretes_fatura_id ON fretes (fatura_id);

-- Permissões por tela (v1.67.0). Na primeira vez que a coluna é criada,
-- os usuários que já existiam ganham a permissão (pra ninguém perder acesso
-- de repente); usuários novos começam sem ela.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'usuarios' AND column_name = 'pode_ver_auditoria') THEN
    ALTER TABLE usuarios ADD COLUMN pode_ver_auditoria BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE usuarios ALTER COLUMN pode_ver_auditoria SET DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'usuarios' AND column_name = 'pode_ver_financeiro') THEN
    ALTER TABLE usuarios ADD COLUMN pode_ver_financeiro BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE usuarios ALTER COLUMN pode_ver_financeiro SET DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'usuarios' AND column_name = 'pode_ver_relatorios') THEN
    ALTER TABLE usuarios ADD COLUMN pode_ver_relatorios BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE usuarios ALTER COLUMN pode_ver_relatorios SET DEFAULT FALSE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'usuarios' AND column_name = 'pode_ver_sinistros') THEN
    ALTER TABLE usuarios ADD COLUMN pode_ver_sinistros BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE usuarios ALTER COLUMN pode_ver_sinistros SET DEFAULT FALSE;
  END IF;
  -- Conferir fatura: quem já aprovava pagamento continua podendo conferir.
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'usuarios' AND column_name = 'pode_conferir_fatura') THEN
    ALTER TABLE usuarios ADD COLUMN pode_conferir_fatura BOOLEAN NOT NULL DEFAULT FALSE;
    UPDATE usuarios SET pode_conferir_fatura = pode_aprovar_pagamento;
  END IF;
END $$;

-- Senha provisória (v1.67.0): quando TRUE, o usuário precisa cadastrar a
-- própria senha no próximo acesso antes de usar o sistema.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS trocar_senha BOOLEAN NOT NULL DEFAULT FALSE;

-- Agenda compartilhada (v1.68.0)
CREATE TABLE IF NOT EXISTS agenda_eventos (
    id               SERIAL PRIMARY KEY,
    titulo           VARCHAR(200) NOT NULL,
    descricao        TEXT,
    local            VARCHAR(200),
    inicio           TIMESTAMP NOT NULL,
    fim              TIMESTAMP,
    dia_inteiro      BOOLEAN NOT NULL DEFAULT FALSE,
    cor              VARCHAR(20),
    lembrete_1dia    BOOLEAN NOT NULL DEFAULT FALSE,
    lembrete_1hora   BOOLEAN NOT NULL DEFAULT FALSE,
    criado_por_id    INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    criado_por_nome  VARCHAR(150),
    criado_em        TIMESTAMP NOT NULL DEFAULT NOW(),
    atualizado_em    TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_agenda_eventos_inicio ON agenda_eventos (inicio);

CREATE TABLE IF NOT EXISTS agenda_participantes (
    evento_id   INTEGER NOT NULL REFERENCES agenda_eventos(id) ON DELETE CASCADE,
    usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    PRIMARY KEY (evento_id, usuario_id)
);
CREATE INDEX IF NOT EXISTS idx_agenda_participantes_usuario ON agenda_participantes (usuario_id);

-- Avisos da agenda pra cada usuário (convite, alteração, cancelamento e
-- lembretes). "referencia" guarda o horário do evento no momento do lembrete:
-- se o evento mudar de horário, o lembrete do novo horário sai de novo.
CREATE TABLE IF NOT EXISTS agenda_notificacoes (
    id          SERIAL PRIMARY KEY,
    usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    evento_id   INTEGER REFERENCES agenda_eventos(id) ON DELETE SET NULL,
    tipo        VARCHAR(20) NOT NULL,
    titulo      VARCHAR(200),
    texto       TEXT,
    referencia  TIMESTAMP,
    lida        BOOLEAN NOT NULL DEFAULT FALSE,
    criado_em   TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_agenda_notificacoes_usuario ON agenda_notificacoes (usuario_id, lida);
CREATE UNIQUE INDEX IF NOT EXISTS idx_agenda_lembrete_unico
  ON agenda_notificacoes (evento_id, usuario_id, tipo, referencia)
  WHERE tipo IN ('lembrete_1dia', 'lembrete_1hora');

-- Tabela de Preço no Frete Mínimo (v1.69.0): nos fretes já calculados pelo
-- mínimo (modo volume), a coluna passa a mostrar Frete Mínimo ÷ Volume Mínimo
-- (o valor por volume) em vez do Frete Mínimo inteiro. Só atinge linhas que
-- ainda estão com o valor antigo, então rodar de novo não muda nada. Qualquer
-- detalhe de cálculo que não dê pra ler é simplesmente pulado.
DO $$
DECLARE r RECORD; a JSONB; minimo NUMERIC; vol_min NUMERIC; qtd NUMERIC;
BEGIN
  FOR r IN SELECT id, tabela_frete, auditoria_calculo FROM fretes
            WHERE auditoria_calculo IS NOT NULL AND tabela_frete ~ '^[0-9]+(\.[0-9]+)?$' LOOP
    BEGIN
      a := r.auditoria_calculo::jsonb;
      minimo := (a->>'frete_minimo')::numeric;
      vol_min := (a->>'volume_minimo')::numeric;
      qtd := (a->>'qtd_volumes_usada')::numeric;
      IF COALESCE(a->>'modo_calculo', 'volume') = 'volume' AND minimo IS NOT NULL AND vol_min > 1
         AND qtd IS NOT NULL AND qtd <= vol_min AND r.tabela_frete::numeric = minimo THEN
        UPDATE fretes SET tabela_frete = TO_CHAR(ROUND(minimo / vol_min, 2), 'FM999999990.00') WHERE id = r.id;
      END IF;
    EXCEPTION WHEN OTHERS THEN NULL;
    END;
  END LOOP;
END $$;

-- Sinistros (v1.69.0): nota fiscal e data do ressarcimento.
ALTER TABLE sinistros ADD COLUMN IF NOT EXISTS numero_nf VARCHAR(50);
ALTER TABLE sinistros ADD COLUMN IF NOT EXISTS data_ressarcimento DATE;
CREATE INDEX IF NOT EXISTS idx_sinistros_numero_nf ON sinistros (numero_nf);

-- Função (cargo) do usuário (v1.69.0), ex: "Analista de Fretes".
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS funcao VARCHAR(100);

-- Sinistros (v1.69.0): data para cobrar a transportadora, com lembrete na agenda.
ALTER TABLE sinistros ADD COLUMN IF NOT EXISTS data_cobranca DATE;
ALTER TABLE sinistros ADD COLUMN IF NOT EXISTS agenda_evento_id INTEGER REFERENCES agenda_eventos(id) ON DELETE SET NULL;

-- Vários CT-e na mesma nota (v1.70.0): o primeiro CT-e é o "principal" e os
-- outros ficam vinculados a ele (complementar, reentrega, devolução ou
-- redespacho por outra transportadora).
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS frete_principal_id INTEGER REFERENCES fretes(id) ON DELETE SET NULL;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS vinculo_cte VARCHAR(20);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS tipo_cte SMALLINT;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS transportadora_cnpj_cte VARCHAR(20);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS alerta_transportadora_diferente BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS idx_fretes_principal ON fretes (frete_principal_id);
CREATE INDEX IF NOT EXISTS idx_fretes_numero_nf ON fretes (numero_nf);
ALTER TABLE configuracao_auditoria ADD COLUMN IF NOT EXISTS percentual_reentrega NUMERIC(5,2) NOT NULL DEFAULT 50;

-- Instalações antigas criaram a tabela de email antes destas colunas existirem.
ALTER TABLE configuracao_email ADD COLUMN IF NOT EXISTS resumo_semanal_ativo BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE configuracao_email ADD COLUMN IF NOT EXISTS resumo_semanal_email VARCHAR(200);

-- CT-e cancelado por evento (v1.70.4): o CT-e cancelado fica guardado como
-- histórico da nota e sai das contas; a nota volta a esperar um CT-e válido
-- (ou o CT-e que veio depois assume o lugar dele).
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_cancelado BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_cancelado_em DATE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_cancelado_motivo TEXT;

-- CNPJ da transportadora dos CT-e importados antes da v1.71.0, lido do XML
-- (pra achar a tabela de preço pelo CNPJ). Só preenche o que está vazio.
UPDATE fretes
   SET transportadora_cnpj_cte = SUBSTRING(xml_cte_original FROM '<emit>[^<]*<CNPJ>([0-9]{14})</CNPJ>')
 WHERE transportadora_cnpj_cte IS NULL AND xml_cte_original IS NOT NULL
   AND xml_cte_original ~ '<emit>[^<]*<CNPJ>[0-9]{14}</CNPJ>';

-- Pasta monitorada de XML (v1.71.0): o sistema importa sozinho os XML de NF-e,
-- CT-e e eventos que aparecerem numa pasta.
CREATE TABLE IF NOT EXISTS configuracao_pasta_xml (
    id                 INTEGER PRIMARY KEY DEFAULT 1,
    ativo              BOOLEAN NOT NULL DEFAULT FALSE,
    caminho            VARCHAR(500),
    intervalo_minutos  INTEGER NOT NULL DEFAULT 5,
    mover_processados  BOOLEAN NOT NULL DEFAULT TRUE,
    ultima_execucao_em TIMESTAMP,
    ultima_mensagem    TEXT,
    CONSTRAINT configuracao_pasta_xml_unica CHECK (id = 1)
);
-- Cada arquivo lido fica anotado (pelo conteúdo), pra nunca ser importado duas vezes.
CREATE TABLE IF NOT EXISTS xml_pasta_processados (
    hash          VARCHAR(64) PRIMARY KEY,
    nome_arquivo  VARCHAR(300),
    tipo          VARCHAR(10),
    ok            BOOLEAN NOT NULL,
    mensagem      TEXT,
    processado_em TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_xml_pasta_processados_em ON xml_pasta_processados (processado_em DESC);

-- UF de início e fim da prestação do CT-e (v1.71.0), pra conferir a alíquota de ICMS.
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS uf_inicio_cte VARCHAR(2);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS uf_fim_cte VARCHAR(2);
UPDATE fretes
   SET uf_inicio_cte = SUBSTRING(xml_cte_original FROM '<UFIni>([A-Z]{2})</UFIni>'),
       uf_fim_cte = SUBSTRING(xml_cte_original FROM '<UFFim>([A-Z]{2})</UFFim>')
 WHERE uf_inicio_cte IS NULL AND xml_cte_original LIKE '%<UFIni>%';

-- Glosas na Conferência de Fatura (v1.71.0): quanto de glosa combinada havia
-- nos CT-e da fatura, pra conferir se foi descontada no valor cobrado.
ALTER TABLE faturas_frete ADD COLUMN IF NOT EXISTS total_glosas NUMERIC(14,2);

-- Cópia do backup fora do servidor (v1.71.0): pasta de rede / outro computador.
ALTER TABLE configuracao_backup ADD COLUMN IF NOT EXISTS pasta_copia VARCHAR(500);

-- Planilha do ERP aguardando o XML (v1.71.0): linhas da planilha de pedidos
-- que ainda não têm nota no sistema ficam aqui, e são aplicadas quando o XML
-- da NF-e chegar — a planilha não cria mais registros sozinha.
CREATE TABLE IF NOT EXISTS erp_pendentes (
    numero_pedido  VARCHAR(50) PRIMARY KEY,
    numero_nf      VARCHAR(50),
    dados          JSONB NOT NULL,
    recebido_em    TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_erp_pendentes_nf ON erp_pendentes (numero_nf);
-- Tela Pedidos (405): nome curto do cliente, tipo de expedição e a hora da liberação do pedido (Timeline de pedidos).
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cliente_nome_curto VARCHAR(120);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS expedicao VARCHAR(60);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS pedido_liberado_em TIMESTAMP;
-- Dados do WMS por pedido (planilha do WMS hoje; ligação direta depois): src/pedidosWms.js.
CREATE TABLE IF NOT EXISTS pedidos_wms (
    numero_pedido          VARCHAR(50) PRIMARY KEY,
    status                 VARCHAR(120),
    data_inicial           TIMESTAMP,
    usuario                VARCHAR(120),
    etiquetas_impressas_em TIMESTAMP,
    qtd_etiquetas          INTEGER,
    separacao_inicio       TIMESTAMP,
    separacao_fim          TIMESTAMP,
    cancelado              BOOLEAN,
    liberacao              TIMESTAMP,
    expedicao              VARCHAR(120),
    origem                 VARCHAR(20) NOT NULL DEFAULT 'planilha',
    atualizado_em          TIMESTAMP NOT NULL DEFAULT NOW()
);
-- Status e tipo do pedido no ERP (ESTATUS_PEDIDO e TIPO_PEDIDO da Timeline) e o filtro da tela Pedidos por eles.
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS erp_estatus_pedido VARCHAR(10);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS erp_tipo_pedido VARCHAR(10);
CREATE TABLE IF NOT EXISTS pedidos_config (
    id            INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    filtrar       BOOLEAN NOT NULL DEFAULT TRUE,
    estatus       TEXT[] NOT NULL DEFAULT ARRAY['A'],
    tipos         TEXT[] NOT NULL DEFAULT ARRAY['P'],
    atualizado_em TIMESTAMP,
    usuario_nome  VARCHAR(150)
);
INSERT INTO pedidos_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
-- Frases prontas da observação dos pedidos (cadastradas na própria janela da observação).
ALTER TABLE pedidos_config ADD COLUMN IF NOT EXISTS obs_prontas TEXT[] NOT NULL DEFAULT ARRAY['Pedido agendando', 'Entrega agendada', 'Aguardando pagamento', 'Aguardando o cliente', 'Cliente vai retirar', 'Pedido bloqueado', 'Faturar junto com outro pedido'];
-- Impressão digital da última linha da Timeline aplicada em cada pedido (src/importacaoErp.js): a linha igual não é aplicada de novo.
CREATE TABLE IF NOT EXISTS erp_linhas_vistas (
    numero_pedido VARCHAR(50) PRIMARY KEY,
    assinatura    TEXT NOT NULL,
    frete_id      INTEGER,
    visto_em      TIMESTAMP NOT NULL DEFAULT NOW()
);
-- Antecipados (src/antecipados.js, tela 409): pedidos com PRAZO antecipado para o financeiro cobrar antes de faturar.
CREATE TABLE IF NOT EXISTS pedidos_antecipados (
    numero_pedido VARCHAR(50) PRIMARY KEY,
    dados         JSONB NOT NULL,
    estatus       VARCHAR(5),
    data_pedido   DATE,
    cobranca      VARCHAR(12) NOT NULL DEFAULT 'a_cobrar',
    cobranca_em   TIMESTAMP,
    cobranca_por  VARCHAR(150),
    copiado_em    TIMESTAMP,
    copiado_por   VARCHAR(150),
    obs           VARCHAR(300),
    criado_em     TIMESTAMP NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pedidos_antecipados_data ON pedidos_antecipados (data_pedido);
ALTER TABLE pedidos_config ADD COLUMN IF NOT EXISTS antecipados_leitura JSONB;
-- Pedido a prazo com parte cobrada antes (cobranca 'a_prazo' = veio da planilha dos antecipados sem prazo ANTECIPADO): o valor a cobrar
-- antecipado, quando não é o total do pedido.
ALTER TABLE pedidos_antecipados ADD COLUMN IF NOT EXISTS valor_cobrar NUMERIC(14,2);
-- Pedidos por referência (src/pedidosReferencia.js, tela 411): os itens de cada pedido da planilha "Pedido grupo por referência".
CREATE TABLE IF NOT EXISTS pedidos_itens (
    id             SERIAL PRIMARY KEY,
    numero_pedido  VARCHAR(50) NOT NULL,
    seq            INTEGER,
    codigo         VARCHAR(60) NOT NULL,
    produto        VARCHAR(300),
    qtd            NUMERIC(14,3) NOT NULL DEFAULT 0,
    embalagem      NUMERIC(14,3),
    cliente        VARCHAR(200),
    cliente_codigo VARCHAR(20),
    nome_curto     VARCHAR(120),
    uf             VARCHAR(5),
    cnpj           VARCHAR(20),
    operacao       VARCHAR(120),
    data_emissao   DATE,
    documento      VARCHAR(30),
    importado_em   TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pedidos_itens_pedido ON pedidos_itens (numero_pedido);
CREATE INDEX IF NOT EXISTS idx_pedidos_itens_data ON pedidos_itens (data_emissao);
ALTER TABLE pedidos_config ADD COLUMN IF NOT EXISTS itens_leitura JSONB;
-- O PRAZO de cada pedido da última planilha com a coluna (para a tela Antecipados explicar por que um pedido não é antecipado).
CREATE TABLE IF NOT EXISTS pedidos_prazo (
    numero_pedido VARCHAR(50) PRIMARY KEY,
    prazo         VARCHAR(120),
    visto_em      TIMESTAMP NOT NULL DEFAULT NOW()
);
-- Mesa de operação (src/mesaOperacao.js): tratativa de cada exceção (chave = regra:pedido) e os pedidos prioritários.
CREATE TABLE IF NOT EXISTS mesa_tratativas (
    chave            VARCHAR(120) PRIMARY KEY,
    regra            VARCHAR(40) NOT NULL,
    numero_pedido    VARCHAR(50) NOT NULL,
    status           VARCHAR(12) NOT NULL DEFAULT 'aberta',
    responsavel_id   INTEGER,
    responsavel_nome VARCHAR(150),
    assumido_em      TIMESTAMP,
    resolvido_em     TIMESTAMP,
    resolvido_por    VARCHAR(150),
    comentarios      JSONB NOT NULL DEFAULT '[]',
    criado_em        TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mesa_tratativas_pedido ON mesa_tratativas (numero_pedido);
-- Mesa de operação: capacidade da expedição (volumes = etiquetas, uma por caixa, que podem estar em separação/conferência ao mesmo tempo).
CREATE TABLE IF NOT EXISTS mesa_config (
    id                  INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    capacidade_volumes  INTEGER,
    usuario_nome        VARCHAR(150),
    atualizado_em       TIMESTAMP
);
INSERT INTO mesa_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
-- Capacidade de um dia específico (ex.: dia de muito recebimento, menos separação); sem o dia, vale a padrão (mesa_config).
CREATE TABLE IF NOT EXISTS mesa_capacidade_dia (
    data          DATE PRIMARY KEY,
    volumes       INTEGER NOT NULL,
    motivo        VARCHAR(200),
    usuario_nome  VARCHAR(150),
    atualizado_em TIMESTAMP NOT NULL DEFAULT NOW()
);
-- Mesa de operação em abas (src/mesaAbas.js): motivos prontos e limites (horas) por aba; emissão das etiquetas ([Emiti]) e o motivo /
-- Resolvido de cada pendência (chave = aba:pedido).
ALTER TABLE mesa_config ADD COLUMN IF NOT EXISTS motivos JSONB;
ALTER TABLE mesa_config ADD COLUMN IF NOT EXISTS limites JSONB;
-- Ajustes da Mesa em abas: dias para o faturado sem mapa sair da volumetria, fim do expediente (previsão do dia) e o aviso de "pode liberar".
ALTER TABLE mesa_config ADD COLUMN IF NOT EXISTS ajustes JSONB;
CREATE TABLE IF NOT EXISTS mesa_emissoes (
    numero_pedido VARCHAR(50) PRIMARY KEY,
    emitido_em    TIMESTAMP NOT NULL DEFAULT NOW(),
    usuario_nome  VARCHAR(150)
);
CREATE TABLE IF NOT EXISTS mesa_pendencias (
    chave         VARCHAR(120) PRIMARY KEY,
    aba           VARCHAR(20) NOT NULL,
    numero_pedido VARCHAR(50) NOT NULL,
    motivo        VARCHAR(300),
    motivo_por    VARCHAR(150),
    motivo_em     TIMESTAMP,
    resolvido_em  TIMESTAMP,
    resolvido_por VARCHAR(150)
);
CREATE INDEX IF NOT EXISTS idx_mesa_pendencias_pedido ON mesa_pendencias (numero_pedido);
CREATE TABLE IF NOT EXISTS mesa_prioridades (
    numero_pedido VARCHAR(50) PRIMARY KEY,
    motivo        VARCHAR(200),
    usuario_nome  VARCHAR(150),
    criado_em     TIMESTAMP NOT NULL DEFAULT NOW()
);
-- Pasta das planilhas da tela Pedidos (src/pedidosPasta.js): arquivos = { nome: "mtime:tamanho" } já carregados.
CREATE TABLE IF NOT EXISTS pedidos_pasta (
    id              INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    ativo           BOOLEAN NOT NULL DEFAULT FALSE,
    caminho         TEXT,
    intervalo_min   INTEGER NOT NULL DEFAULT 10,
    arquivos        JSONB NOT NULL DEFAULT '{}',
    ultima_em       TIMESTAMP,
    ultima_status   VARCHAR(10),
    ultima_mensagem TEXT,
    usuario_nome    VARCHAR(150)
);
INSERT INTO pedidos_pasta (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
-- Observações dos pedidos (tela Pedidos): anotação livre da equipe ("pedido agendando"...), também de pedido ainda sem nota.
CREATE TABLE IF NOT EXISTS pedidos_observacoes (
    numero_pedido  VARCHAR(50) PRIMARY KEY,
    texto          VARCHAR(500) NOT NULL,
    usuario_nome   VARCHAR(150),
    atualizado_em  TIMESTAMP NOT NULL DEFAULT NOW()
);
-- Liberação comercial dos pedidos (src/liberacaoComercial.js): do e-mail de liberação em PDF ou digitada à mão.
CREATE TABLE IF NOT EXISTS liberacoes_comerciais (
    numero_pedido  VARCHAR(50) PRIMARY KEY,
    liberado_em    TIMESTAMP NOT NULL,
    origem         VARCHAR(10) NOT NULL DEFAULT 'email',   -- 'email' | 'manual'
    email_de       VARCHAR(200),
    email_assunto  VARCHAR(300),
    arquivo        VARCHAR(200),
    cliente        VARCHAR(200),
    usuario_nome   VARCHAR(150),
    atualizado_em  TIMESTAMP NOT NULL DEFAULT NOW()
);
-- Todas as liberações comerciais de cada pedido (um pedido pode ser liberado de novo: "2ª liberação").
CREATE TABLE IF NOT EXISTS liberacoes_comerciais_hist (
    numero_pedido  VARCHAR(50) NOT NULL,
    liberado_em    TIMESTAMP NOT NULL,
    email_de       VARCHAR(200),
    email_assunto  VARCHAR(300),
    arquivo        VARCHAR(200),
    criado_em      TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (numero_pedido, liberado_em)
);
INSERT INTO liberacoes_comerciais_hist (numero_pedido, liberado_em, email_de, email_assunto, arquivo)
  SELECT numero_pedido, liberado_em, email_de, email_assunto, arquivo FROM liberacoes_comerciais WHERE origem = 'email'
  ON CONFLICT DO NOTHING;
-- Ligação com o WMS (src/wms.js): endereço, usuário e senha (criptografada como a dos portais das transportadoras).
CREATE TABLE IF NOT EXISTS wms_config (
    id              INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    url             VARCHAR(300),
    usuario         VARCHAR(120),
    senha           TEXT,
    atualizado_em   TIMESTAMP,
    ultimo_teste_em TIMESTAMP,
    ultimo_teste_ok BOOLEAN
);
ALTER TABLE wms_config ADD COLUMN IF NOT EXISTS url_expedicao VARCHAR(500);
-- Consulta automática do WMS (Imperium, tela Expedição Mercadorias): liga/pausa, intervalo, horário e quantos dias olhar.
ALTER TABLE wms_config ADD COLUMN IF NOT EXISTS ativo BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE wms_config ADD COLUMN IF NOT EXISTS intervalo_min INTEGER NOT NULL DEFAULT 60;
ALTER TABLE wms_config ADD COLUMN IF NOT EXISTS hora_inicio INTEGER NOT NULL DEFAULT 7;
ALTER TABLE wms_config ADD COLUMN IF NOT EXISTS hora_fim INTEGER NOT NULL DEFAULT 19;
ALTER TABLE wms_config ADD COLUMN IF NOT EXISTS dias INTEGER NOT NULL DEFAULT 7;
ALTER TABLE wms_config ADD COLUMN IF NOT EXISTS ultima_consulta_em TIMESTAMP;
ALTER TABLE wms_config ADD COLUMN IF NOT EXISTS ultima_consulta_ok BOOLEAN;
ALTER TABLE wms_config ADD COLUMN IF NOT EXISTS ultima_consulta_msg TEXT;
ALTER TABLE wms_config ADD COLUMN IF NOT EXISTS ultima_consulta_qtd INTEGER;
ALTER TABLE wms_config ADD COLUMN IF NOT EXISTS ultima_consulta_ms INTEGER;
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS expedicao_numero VARCHAR(40);
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS tipo_pedido VARCHAR(60);
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS placa VARCHAR(120);
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS motorista VARCHAR(120);
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS itinerario VARCHAR(120);
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS expedicao_fim TIMESTAMP;
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS conferencia_pct NUMERIC(6,2);
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS imprimir BOOLEAN;
-- Consulta carga por carga no WMS (complemento da busca por período): quando cada pedido foi procurado e se o WMS tinha.
CREATE TABLE IF NOT EXISTS wms_cargas_consultadas (
    numero_pedido VARCHAR(50) PRIMARY KEY,
    consultado_em TIMESTAMP NOT NULL DEFAULT NOW(),
    achado        BOOLEAN NOT NULL DEFAULT FALSE
);
ALTER TABLE wms_config ADD COLUMN IF NOT EXISTS por_carga_max INTEGER NOT NULL DEFAULT 40;
-- OS da expedição (quem imprimiu as etiquetas e quando): quando foi olhada por último.
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS os_consultada_em TIMESTAMP;
-- Leitura da OS pela linha "Etiquetas Impressas" do histórico (versão 2). As lidas antes (que podiam pegar outra linha
-- do histórico, outra pessoa) voltam a ser lidas: só as que vieram da OS, não as da planilha do WMS.
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS os_leitura INTEGER;
UPDATE pedidos_wms SET usuario = NULL, etiquetas_impressas_em = NULL, os_consultada_em = NULL
 WHERE os_consultada_em IS NOT NULL AND os_leitura IS NULL;
-- Separador (quem separou) com o início e o fim da separação, lidos da OS (versão 3): as OS lidas antes voltam a ser lidas.
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS separador VARCHAR(200);
UPDATE pedidos_wms SET os_consultada_em = NULL WHERE os_leitura = 2;
-- Versão 4: o separador da versão 3 podia vir de uma linha do histórico que é da conferência (o conferente). Limpa o
-- separador e as datas da separação lidas da OS e relê.
UPDATE pedidos_wms SET separador = NULL, separacao_inicio = NULL, separacao_fim = NULL, os_consultada_em = NULL WHERE os_leitura = 3;
-- Separador gravado com "true"/"false" junto (campos ativo/lider da busca de separação): tira.
UPDATE pedidos_wms SET separador = NULLIF(BTRIM(REGEXP_REPLACE(separador, '(,\s*)?\m(true|false)\M', '', 'gi'), ' ,'), '')
 WHERE separador ~* '\m(true|false)\M';
-- Conferência (OS da expedição: atividade "CONF. EXPEDIÇÃO" e o "Conferencia finalizada" do histórico). Versão 5 da leitura
-- da OS: as já lidas são lidas de novo para trazer o conferente.
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS conferente VARCHAR(200);
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS conferencia_inicio TIMESTAMP;
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS conferencia_fim TIMESTAMP;
UPDATE pedidos_wms SET os_consultada_em = NULL WHERE os_leitura = 4;
-- O que foi impresso no WMS: 'etiquetas' ("Etiquetas Impressas") ou 'mapa' ("Mapas Impressos", pedido separado por mapa, sem etiqueta).
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS impressao_tipo VARCHAR(20);
-- Última busca da expedição na tela de apontamento de separação (fila das que estão em separação sem o início gravado).
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS apont_consultado_em TIMESTAMP;

-- Transportadora que levou a nota (v1.72.0): quando a mesma nota tem CT-e de
-- transportadoras diferentes, alguém define qual delas levou de fato. Fica
-- guardado no registro principal da nota; os CT-e das outras ficam marcados
-- como "não levou" (cte_nao_levou) e não são pagos.
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_que_levou_id INTEGER REFERENCES fretes(id) ON DELETE SET NULL;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS transportadora_definida_por VARCHAR(150);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS transportadora_definida_em TIMESTAMP;

-- Notas com transportadoras diferentes que a conferência automática já tinha
-- liberado sozinha voltam a ficar retidas até alguém decidir quem levou.
-- (Aprovação feita por uma pessoa e frete faturado não são mexidos.)
UPDATE fretes SET atualizado_em = atualizado_em
 WHERE alerta_transportadora_diferente AND NOT cte_cancelado
   AND aprovado_por_nome = 'Sistema (conferência automática)'
   AND status = 'Liberado p/ Pagamento' AND fatura_id IS NULL;

-- Redespacho previsto na nota (v1.72.0): o CT-e da transportadora de
-- redespacho (a 2ª perna da entrega) não é cobrança duplicada. Guardamos o
-- tipo de serviço do CT-e e o tomador (quem paga o frete), lidos do XML.
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS tp_serv_cte SMALLINT;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS tomador_cte_papel VARCHAR(20);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS tomador_cte_cnpj VARCHAR(20);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS tomador_cte_nome VARCHAR(200);

-- CNPJ da transportadora de redespacho citada na NF-e ("REDESPACHO: ... CNPJ:
-- 12.360.920/0001-08"). O nome na nota pode ser a razão social e o do CT-e o
-- nome fantasia — o CNPJ é o que liga os dois com segurança.
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS redespacho_cnpj VARCHAR(14);
UPDATE fretes
   SET redespacho_cnpj = REGEXP_REPLACE(SUBSTRING(xml_nfe_original FROM 'REDESPACHO\s*:[^<]*?CNPJ\s*:?\s*(\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2})'), '[^0-9]', '', 'g')
 WHERE redespacho_cnpj IS NULL AND xml_nfe_original ~* 'REDESPACHO\s*:[^<]*CNPJ';

-- Relatório de Auditoria de Frete (v1.72.0): procura CT-e/NF duplicados linha a
-- linha — com índice, isso continua rápido mesmo com dezenas de milhares de fretes.
CREATE INDEX IF NOT EXISTS idx_fretes_numero_cte ON fretes (numero_cte);
CREATE INDEX IF NOT EXISTS idx_fretes_nf_sem_zeros ON fretes (LTRIM(numero_nf, '0'));

-- Rastreamento automático pela SSW (v1.72.0).
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS rastreamento_ssw BOOLEAN DEFAULT FALSE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS data_entrega_final DATE;           -- entrega ao cliente (quando houve redespacho)
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS rastreio_ultima_ocorrencia TEXT;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS rastreio_ultima_em TIMESTAMP;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS rastreio_problema BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS rastreio_entrega_agendada DATE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS rastreio_consultado_em TIMESTAMP;
CREATE TABLE IF NOT EXISTS ocorrencias_rastreio (
    id          SERIAL PRIMARY KEY,
    frete_id    INTEGER NOT NULL REFERENCES fretes(id) ON DELETE CASCADE,
    data_hora   TIMESTAMP,
    cidade      VARCHAR(120),
    ocorrencia  VARCHAR(200),
    descricao   TEXT,
    tipo        VARCHAR(40),
    codigo      VARCHAR(10) NOT NULL DEFAULT '',
    dominio     VARCHAR(10) NOT NULL DEFAULT '',
    recebedor   VARCHAR(150),
    fonte       VARCHAR(20) NOT NULL DEFAULT 'SSW',
    criado_em   TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (frete_id, data_hora, codigo, dominio)
);
CREATE INDEX IF NOT EXISTS idx_ocorrencias_rastreio_frete ON ocorrencias_rastreio (frete_id, data_hora);
-- Código (domínio) da transportadora na SSW, aprendido das notas sem
-- redespacho (ex.: FAST-X = XAR). Só eventos com esse código contam como dela.
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS ssw_dominio VARCHAR(10);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS rastreio_dominio VARCHAR(10);

-- Portal de rastreamento da transportadora (v1.72.0) — ex.: Lonngren (Andrade e Abreu).
-- A senha fica criptografada (portal_senha) e nunca volta para a tela.
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS portal_tipo VARCHAR(20);
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS portal_chave VARCHAR(200);
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS portal_empresa VARCHAR(50);
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS portal_usuario VARCHAR(150);
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS portal_senha TEXT;

-- De onde veio a Data da Entrega: manual (tela/canhoto), ssw, portal, sefaz.
-- Serve para "Refazer entregas automáticas" sem mexer nas lançadas à mão.
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS data_entrega_origem VARCHAR(20);

-- NF cancelada com CT-e que a conferência tinha liberado sozinha: volta a ficar retida.
UPDATE fretes SET atualizado_em = atualizado_em
 WHERE nf_cancelada AND chave_cte IS NOT NULL AND NOT cte_cancelado AND fatura_id IS NULL
   AND COALESCE(status, 'Pendente') NOT IN ('Cancelado', 'Faturado', 'Não cobrado', 'Frete Retido')
   AND (status_aprovacao IS DISTINCT FROM 'Aprovado' OR aprovado_por_nome = 'Sistema (conferência automática)');

-- Cancelamento de NF-e que chegou antes da própria nota (ou de nota que nunca
-- entrou no sistema). Fica guardado e é aplicado se a NF-e for importada depois.
CREATE TABLE IF NOT EXISTS nfe_canceladas_pendentes (
    chave_nfe   VARCHAR(44) PRIMARY KEY,
    data        DATE,
    motivo      TEXT,
    protocolo   VARCHAR(30),
    criado_em   TIMESTAMP NOT NULL DEFAULT NOW()
);

-- NF cancelada sem CT-e que ainda estava como Pendente: passa a Cancelado.
UPDATE fretes SET atualizado_em = atualizado_em
 WHERE nf_cancelada AND chave_cte IS NULL AND COALESCE(status, 'Pendente') NOT IN ('Cancelado', 'Faturado', 'Não cobrado', 'Arquivado');

-- Registros já Cancelados: aprovação passa a Cancelado também.
UPDATE fretes SET atualizado_em = atualizado_em
 WHERE status = 'Cancelado' AND status_aprovacao IS DISTINCT FROM 'Cancelado';

-- Modalidade do frete que ficou vazia: lê do XML da NF-e guardado (<modFrete>).
UPDATE fretes SET frete_cif_fob = CASE SUBSTRING(xml_nfe_original FROM '<modFrete>\s*(\d)\s*</modFrete>')
    WHEN '0' THEN 'CIF' WHEN '1' THEN 'FOB' WHEN '2' THEN 'Terceiros' WHEN '3' THEN 'Próprio remetente'
    WHEN '4' THEN 'Próprio destinatário' WHEN '9' THEN 'Sem frete' END
 WHERE frete_cif_fob IS NULL AND xml_nfe_original ~ '<modFrete>';

-- Devolução / troca de nota informada por e-mail (v1.72.0).
CREATE TABLE IF NOT EXISTS trocas_nota (
    id                  SERIAL PRIMARY KEY,
    tipo                VARCHAR(20),
    nf_original         VARCHAR(20) NOT NULL,
    nf_substituta       VARCHAR(20),
    nf_retorno          VARCHAR(20),
    pedido              VARCHAR(30),
    cliente             VARCHAR(200),
    cnpj_cliente        VARCHAR(14),
    motivo              TEXT,
    representante       VARCHAR(120),
    movimentacao        TEXT,
    mercadoria_com_transportador BOOLEAN NOT NULL DEFAULT FALSE,
    texto               TEXT,
    origem              VARCHAR(20) NOT NULL DEFAULT 'email-colado',
    registrado_por      VARCHAR(150),
    aplicado_original   BOOLEAN NOT NULL DEFAULT FALSE,
    aplicado_substituta BOOLEAN NOT NULL DEFAULT FALSE,
    aplicado_retorno    BOOLEAN NOT NULL DEFAULT FALSE,
    criado_em           TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (nf_original, nf_substituta, nf_retorno)
);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS nf_devolvida BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS nf_substituida_por VARCHAR(20);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS nf_substitui VARCHAR(20);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS troca_id INTEGER;

-- Leitura automática da caixa de e-mail (IMAP): as caixas ficam em contas_email.
CREATE TABLE IF NOT EXISTS emails_processados (
    message_id   VARCHAR(500) PRIMARY KEY,
    assunto      VARCHAR(300),
    remetente    VARCHAR(300),
    recebido_em  TIMESTAMP,
    processado_em TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Notas de ENTRADA (tpNF 0) e de DEVOLUÇÃO (finNFe 4) que versões antigas
-- importaram como frete de venda: não têm CT-e a esperar -> "Não cobrado".
UPDATE fretes SET status = 'Não cobrado',
       observacoes = CONCAT_WS(E'\n', NULLIF(observacoes, ''), 'Nota de entrada/devolução: não gera frete de venda a acompanhar.')
 WHERE chave_cte IS NULL AND frete_principal_id IS NULL
   AND COALESCE(status, 'Pendente') NOT IN ('Cancelado', 'Faturado', 'Não cobrado', 'Arquivado')
   AND (xml_nfe_original ~ '<tpNF>\s*0\s*</tpNF>' OR xml_nfe_original ~ '<finNFe>\s*4\s*</finNFe>');
-- (Uma versão de teste chegou a pôr "remetentes" na tabela de ENVIO de e-mail; tira.)
ALTER TABLE configuracao_email DROP COLUMN IF EXISTS remetentes;

-- Várias caixas de e-mail (cada pessoa que envia devoluções pode ter a sua).
CREATE TABLE IF NOT EXISTS contas_email (
    id                  SERIAL PRIMARY KEY,
    nome                VARCHAR(100),
    ativo               BOOLEAN NOT NULL DEFAULT TRUE,
    servidor            VARCHAR(200),
    porta               INTEGER NOT NULL DEFAULT 993,
    usuario             VARCHAR(200),
    senha               TEXT,
    pasta               VARCHAR(200) NOT NULL DEFAULT 'INBOX',
    remetentes          TEXT,
    intervalo_minutos   INTEGER NOT NULL DEFAULT 15,
    ultima_execucao     TIMESTAMP,
    ultimo_resultado    TEXT,
    ultimo_erro         TEXT,
    criado_em           TIMESTAMP NOT NULL DEFAULT NOW()
);
-- auditoria: devoluções e XML para a auditoria de frete (embarcador);
-- cte: NF-e dos clientes da transportadora viram rascunho de CT-e.
ALTER TABLE contas_email ADD COLUMN IF NOT EXISTS finalidade VARCHAR(12) NOT NULL DEFAULT 'auditoria';

-- Descarga e ICMS na tabela de preço (v1.72.0).
--   descarga_modo: fixo (por entrega) | volume | kg | tonelada
--   descarga_aplicar: todos | lista (só os clientes de descarga_clientes: nome ou CNPJ, um por linha)
--   icms_incluir: a transportadora cobra o frete da tabela + ICMS
--   icms_aliquota: vazio = usa a do CT-e, ou a da rota (7%/12% entre estados)
--   icms_modo: dentro (padrão do CT-e: frete ÷ (1 - alíquota)) | fora (frete × alíquota)
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS descarga_valor NUMERIC(12,4);
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS descarga_modo VARCHAR(10) NOT NULL DEFAULT 'fixo';
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS descarga_minimo NUMERIC(12,2);
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS descarga_aplicar VARCHAR(10) NOT NULL DEFAULT 'lista';
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS descarga_clientes TEXT;
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS icms_incluir BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS icms_aliquota NUMERIC(5,2);
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS icms_modo VARCHAR(10) NOT NULL DEFAULT 'dentro';

-- Cadastro de clientes (destinatários das NF-e), montado sozinho pelo XML da
-- nota. editado_manual = alguém corrigiu à mão: as notas seguintes só
-- preenchem campos vazios, nunca desfazem a correção.
CREATE TABLE IF NOT EXISTS clientes (
    id              SERIAL PRIMARY KEY,
    documento       VARCHAR(20) UNIQUE,          -- CNPJ ou CPF (só números)
    tipo_pessoa     CHAR(1),                     -- J, F ou E (estrangeiro)
    razao_social    VARCHAR(200),
    nome_fantasia   VARCHAR(200),
    ie              VARCHAR(30),
    ind_ie          VARCHAR(2),
    email           VARCHAR(250),
    telefone        VARCHAR(30),
    logradouro      VARCHAR(200),
    numero          VARCHAR(30),
    complemento     VARCHAR(150),
    bairro          VARCHAR(120),
    cod_municipio   VARCHAR(10),
    municipio       VARCHAR(120),
    uf              CHAR(2),
    cep             VARCHAR(10),
    pais            VARCHAR(60),
    observacoes     TEXT,
    origem          VARCHAR(10) NOT NULL DEFAULT 'nfe',
    editado_manual  BOOLEAN NOT NULL DEFAULT FALSE,
    primeira_nf_em  DATE,
    ultima_nf       VARCHAR(20),
    ultima_nf_em    DATE,
    criado_em       TIMESTAMP NOT NULL DEFAULT NOW(),
    atualizado_em   TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_clientes_razao ON clientes (razao_social);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cliente_documento VARCHAR(20);
CREATE INDEX IF NOT EXISTS idx_fretes_cliente_documento ON fretes (cliente_documento);

-- Fretes antigos "Liberado p/ Pagamento" SEM aprovação registrada (de antes da
-- trava de segurança): qualquer atualização neles era recusada pelo banco e
-- derrubava, por exemplo, o "Recalcular todos". Voltam para a conferência,
-- que decide de novo (libera e aprova se bater com a tabela, ou retém).
UPDATE fretes SET status = 'Pendente'
 WHERE status = 'Liberado p/ Pagamento' AND status_aprovacao IS DISTINCT FROM 'Aprovado';

-- ---------- Segurança: textos vindos de fora não viram código na tela ----------
-- XML de transportadora, e-mail, SSW e portais escrevem nestas tabelas. Um texto
-- com "<script>" ou aspas poderia rodar no navegador de quem abrisse a tela e
-- roubar a sessão (XSS). Toda gravação troca os caracteres usados para montar
-- código por equivalentes visuais inofensivos: < > " ' viram ‹ › ” ’.
CREATE OR REPLACE FUNCTION nf_limpar_texto(t TEXT) RETURNS TEXT AS $$
  SELECT translate(t, '<>"''', '‹›”’')
$$ LANGUAGE sql IMMUTABLE;

CREATE OR REPLACE FUNCTION nf_sanitizar_fretes() RETURNS TRIGGER AS $$
BEGIN
  NEW.cliente := nf_limpar_texto(NEW.cliente);
  NEW.cidade := nf_limpar_texto(NEW.cidade);
  NEW.bairro := nf_limpar_texto(NEW.bairro);
  NEW.transportadora := nf_limpar_texto(NEW.transportadora);
  NEW.transportadora_cte := nf_limpar_texto(NEW.transportadora_cte);
  NEW.redespacho := nf_limpar_texto(NEW.redespacho);
  NEW.cidade_redespacho := nf_limpar_texto(NEW.cidade_redespacho);
  NEW.observacoes := nf_limpar_texto(NEW.observacoes);
  NEW.tipo_carga := nf_limpar_texto(NEW.tipo_carga);
  NEW.rastreio_ultima_ocorrencia := nf_limpar_texto(NEW.rastreio_ultima_ocorrencia);
  NEW.motivo_rejeicao := nf_limpar_texto(NEW.motivo_rejeicao);
  NEW.tomador_cte_nome := nf_limpar_texto(NEW.tomador_cte_nome);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_a_sanitizar_fretes ON fretes;
CREATE TRIGGER trg_a_sanitizar_fretes BEFORE INSERT OR UPDATE ON fretes
  FOR EACH ROW EXECUTE FUNCTION nf_sanitizar_fretes();

ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS nome_fantasia VARCHAR(150);
CREATE OR REPLACE FUNCTION nf_sanitizar_transportadoras() RETURNS TRIGGER AS $$
BEGIN
  NEW.razao_social := nf_limpar_texto(NEW.razao_social);
  NEW.nome_fantasia := nf_limpar_texto(NEW.nome_fantasia);
  NEW.observacoes := nf_limpar_texto(NEW.observacoes);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_a_sanitizar_transportadoras ON transportadoras;
CREATE TRIGGER trg_a_sanitizar_transportadoras BEFORE INSERT OR UPDATE ON transportadoras
  FOR EACH ROW EXECUTE FUNCTION nf_sanitizar_transportadoras();

CREATE OR REPLACE FUNCTION nf_sanitizar_clientes() RETURNS TRIGGER AS $$
BEGIN
  NEW.razao_social := nf_limpar_texto(NEW.razao_social);
  NEW.nome_fantasia := nf_limpar_texto(NEW.nome_fantasia);
  NEW.logradouro := nf_limpar_texto(NEW.logradouro);
  NEW.complemento := nf_limpar_texto(NEW.complemento);
  NEW.bairro := nf_limpar_texto(NEW.bairro);
  NEW.municipio := nf_limpar_texto(NEW.municipio);
  NEW.email := nf_limpar_texto(NEW.email);
  NEW.observacoes := nf_limpar_texto(NEW.observacoes);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_a_sanitizar_clientes ON clientes;
CREATE TRIGGER trg_a_sanitizar_clientes BEFORE INSERT OR UPDATE ON clientes
  FOR EACH ROW EXECUTE FUNCTION nf_sanitizar_clientes();

CREATE OR REPLACE FUNCTION nf_sanitizar_ocorrencias() RETURNS TRIGGER AS $$
BEGIN
  NEW.cidade := nf_limpar_texto(NEW.cidade);
  NEW.ocorrencia := nf_limpar_texto(NEW.ocorrencia);
  NEW.descricao := nf_limpar_texto(NEW.descricao);
  NEW.recebedor := nf_limpar_texto(NEW.recebedor);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_a_sanitizar_ocorrencias ON ocorrencias_rastreio;
CREATE TRIGGER trg_a_sanitizar_ocorrencias BEFORE INSERT OR UPDATE ON ocorrencias_rastreio
  FOR EACH ROW EXECUTE FUNCTION nf_sanitizar_ocorrencias();

CREATE OR REPLACE FUNCTION nf_sanitizar_trocas() RETURNS TRIGGER AS $$
BEGIN
  NEW.cliente := nf_limpar_texto(NEW.cliente);
  NEW.motivo := nf_limpar_texto(NEW.motivo);
  NEW.representante := nf_limpar_texto(NEW.representante);
  NEW.movimentacao := nf_limpar_texto(NEW.movimentacao);
  NEW.texto := nf_limpar_texto(NEW.texto);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_a_sanitizar_trocas ON trocas_nota;
CREATE TRIGGER trg_a_sanitizar_trocas BEFORE INSERT OR UPDATE ON trocas_nota
  FOR EACH ROW EXECUTE FUNCTION nf_sanitizar_trocas();

-- Limpa o que já está gravado (só as linhas que têm algum desses caracteres).
UPDATE fretes SET id = id
 WHERE CONCAT(cliente, cidade, bairro, transportadora, transportadora_cte, redespacho, cidade_redespacho, observacoes,
               tipo_carga, rastreio_ultima_ocorrencia, motivo_rejeicao, tomador_cte_nome) ~ '[<>"'']';
UPDATE transportadoras SET id = id WHERE CONCAT(razao_social, observacoes) ~ '[<>"'']';
UPDATE clientes SET id = id WHERE CONCAT(razao_social, nome_fantasia, logradouro, complemento, bairro, municipio, email, observacoes) ~ '[<>"'']';
UPDATE ocorrencias_rastreio SET id = id WHERE CONCAT(cidade, ocorrencia, descricao, recebedor) ~ '[<>"'']';
UPDATE trocas_nota SET id = id WHERE CONCAT(cliente, motivo, representante, movimentacao, texto) ~ '[<>"'']';

-- O nome do cliente do usuário (perfil Cliente) passa pela mesma limpeza, pra
-- continuar igual ao "cliente" gravado nos fretes.
CREATE OR REPLACE FUNCTION nf_sanitizar_usuarios() RETURNS TRIGGER AS $$
BEGIN
  NEW.cliente_nome := nf_limpar_texto(NEW.cliente_nome);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_a_sanitizar_usuarios ON usuarios;
CREATE TRIGGER trg_a_sanitizar_usuarios BEFORE INSERT OR UPDATE ON usuarios
  FOR EACH ROW EXECUTE FUNCTION nf_sanitizar_usuarios();
UPDATE usuarios SET id = id WHERE cliente_nome ~ '[<>"'']';

-- HTTPS na rede da empresa (opcional): cadeado no navegador.
ALTER TABLE configuracao_seguranca ADD COLUMN IF NOT EXISTS https_ativo BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE configuracao_seguranca ADD COLUMN IF NOT EXISTS https_porta INTEGER NOT NULL DEFAULT 3443;

-- Mapa de carregamento: dados completos da planilha do mapa (v1.72.0).
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS mapa_descricao VARCHAR(200);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS mapa_data_referencia DATE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS mapa_ajudante VARCHAR(150);
-- Transportadora que de fato coletou (TRANSPORTADORA_MAPA da Timeline de pedidos): vira a transportadora da nota
-- (a da NF-e fica em transportadora_nfe), dá o prazo antes do CT-e e é comparada com a do CT-e.
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS mapa_transportadora VARCHAR(200);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS mapa_transportadora_cnpj VARCHAR(14);
-- A transportadora do mapa não tem tabela para o destino: aviso "sem tabela: carga direta?" (não marca sozinho).
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS mapa_sem_tabela BOOLEAN NOT NULL DEFAULT FALSE;
-- Nota de entrada / devolução (não sai do estoque como venda): marcada pra ficar fora do relatório de notas sem mapa.
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS nf_entrada BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE fretes SET nf_entrada = TRUE
 WHERE nf_entrada IS NOT TRUE AND status = 'Não cobrado'
   AND (xml_nfe_original ~ '<tpNF>\s*0\s*</tpNF>' OR xml_nfe_original ~ '<finNFe>\s*4\s*</finNFe>');
-- Prazo (dias corridos após a emissão) para alertar nota sem mapa de carregamento.
ALTER TABLE configuracao_auditoria ADD COLUMN IF NOT EXISTS mapa_dias_alerta INTEGER NOT NULL DEFAULT 3;

-- Devolução e refaturamento (v1.72.0).
--   motivo_conferencia: CT-e que precisa de conferência manual antes de pagar
--   (ex.: CT-e da nota refaturada quando a nota devolvida já tinha CT-e, ou CT-e
--   emitido sobre a nota depois de devolvida). Enquanto houver motivo, a
--   conferência automática não libera o pagamento.
ALTER TABLE trocas_nota ADD COLUMN IF NOT EXISTS data_retorno DATE;

-- Retorno de remessa (feira / exposição / demonstração / conserto), v1.72.0.
-- Na tabela de preço: % do CT-e da ida que a transportadora cobra pela volta
-- (vazio = 100%). Na nota de origem: marcada como "retornou".
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS retorno_percentual NUMERIC(6,2);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS nf_retornou BOOLEAN NOT NULL DEFAULT FALSE;

-- Cidade do redespacho gravada com texto a mais ("GUARULHOS FRETE POR CONTA DO
-- DESTINO..."): fica só a cidade (sem a frase e sem a UF no fim).
UPDATE fretes
   SET cidade_redespacho = NULLIF(TRIM(REGEXP_REPLACE(
         REGEXP_REPLACE(cidade_redespacho, '\s+(FRETE|POR\s+CONTA|CEP|CNPJ|INSCR|FONE|TEL|E-?MAIL|ESTADO|[0-9]).*$', '', 'i'),
         '\s+[-/]?\s*(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\s*$', '')), '')
 WHERE cidade_redespacho ~* '\s(FRETE|POR\s+CONTA|CEP|CNPJ|INSCR|FONE|TEL|E-?MAIL|ESTADO|[0-9])'
    OR cidade_redespacho ~ '\s[-/]?\s*(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\s*$';

-- Sobra do "I.E" (inscrição estadual) colada na cidade do redespacho: "SAO PAULO I".
UPDATE fretes SET cidade_redespacho = TRIM(REGEXP_REPLACE(cidade_redespacho, '\s+I\.?\s*$', ''))
 WHERE cidade_redespacho ~ '\s+I\.?\s*$';

-- Transportadora de redespacho cadastrada sozinha pelo CNPJ que vem na NF-e (v1.72.0).
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS eh_redespacho BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS cadastro_consultado_em TIMESTAMP;
-- Motivo da última falha ao completar a transportadora pelo CNPJ (mostrado no cadastro).
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS cadastro_erro TEXT;
-- CNPJs errados (vindos de notas) que pertencem a esta transportadora: a nota
-- continua ligada ao cadastro certo. Só números, separados por vírgula.
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS cnpj_alternativos TEXT;

-- CNPJ do redespacho escrito SEM o rótulo "CNPJ:" ("REDESPACHO: FULANO - ME - 02.765.172/0002-62 - RUA ..."):
-- pega o número no formato de CNPJ dentro do texto do redespacho.
UPDATE fretes
   SET redespacho_cnpj = REGEXP_REPLACE(COALESCE(
         (REGEXP_MATCH(xml_nfe_original, 'REDESPACHO\s*:[^<]{0,250}?(?:CNPJ\s*:?\s*(\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2})|(\d{2}\.\d{3}\.\d{3}/\d{4}-\d{2}))', 'i'))[1],
         (REGEXP_MATCH(xml_nfe_original, 'REDESPACHO\s*:[^<]{0,250}?(?:CNPJ\s*:?\s*(\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2})|(\d{2}\.\d{3}\.\d{3}/\d{4}-\d{2}))', 'i'))[2]), '[^0-9]', '', 'g')
 WHERE redespacho_cnpj IS NULL AND NULLIF(TRIM(COALESCE(redespacho, '')), '') IS NOT NULL
   AND xml_nfe_original ~* 'REDESPACHO\s*:[^<]{0,250}?\d{2}\.\d{3}\.\d{3}/\d{4}-\d{2}';

-- NF-e complementar / de ajuste (finNFe 2 ou 3): complementa imposto ou valor de
-- outra nota, sem mercadoria — não gera frete, não entra em mapa, entrega nem
-- "Aguardando CT-e". As importadas antes ficam marcadas (lê só o começo do XML).
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS nf_complementar BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE fretes
   SET nf_complementar = TRUE,
       status = CASE WHEN chave_cte IS NULL AND COALESCE(status, 'Pendente') NOT IN ('Cancelado', 'Faturado') THEN 'Não cobrado' ELSE status END,
       observacoes = CONCAT_WS(E'\n', NULLIF(observacoes, ''), 'NF-e complementar (sem mercadoria): não gera frete a acompanhar.')
 WHERE nf_complementar IS NOT TRUE AND xml_nfe_original IS NOT NULL
   AND SUBSTRING(xml_nfe_original FROM 1 FOR 4000) ~ '<finNFe>\s*[23]\s*</finNFe>';

-- NF-e SEM CIRCULAÇÃO de mercadoria: destinatário com o MESMO CNPJ do emitente
-- (ex.: baixa de estoque, CFOP 5927) ou só CFOPs que não movimentam mercadoria.
-- Não gera frete; as importadas antes ficam marcadas.
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS nf_sem_circulacao BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE fretes
   SET nf_sem_circulacao = TRUE,
       status = CASE WHEN chave_cte IS NULL AND COALESCE(status, 'Pendente') NOT IN ('Cancelado', 'Faturado') THEN 'Não cobrado' ELSE status END,
       observacoes = CONCAT_WS(E'\n', NULLIF(observacoes, ''), 'NF-e sem circulação de mercadoria (ex.: baixa de estoque, destinatário é a própria empresa): não gera frete.')
 WHERE nf_sem_circulacao IS NOT TRUE AND xml_nfe_original IS NOT NULL AND chave_cte IS NULL
   AND (
     -- mesmo CNPJ no emitente e no destinatário
     (REGEXP_MATCH(SUBSTRING(xml_nfe_original FROM 1 FOR 8000), '<emit>\s*<CNPJ>([0-9]{14})</CNPJ>'))[1]
       = (REGEXP_MATCH(SUBSTRING(xml_nfe_original FROM 1 FOR 8000), '<dest>\s*<CNPJ>([0-9]{14})</CNPJ>'))[1]
     -- ou só CFOPs sem circulação de mercadoria
     OR (xml_nfe_original ~ '<CFOP>(5926|5927|6927|5929|6929|5601|5602|5603|6603|5605|5606)</CFOP>'
         AND xml_nfe_original !~ '<CFOP>(?!(5926|5927|6927|5929|6929|5601|5602|5603|6603|5605|5606)</CFOP>)[0-9]{4}</CFOP>')
   );

-- Venda + frete por conta do destinatário (modFrete 1) + SEM transportadora
-- informada: o frete é por conta do CLIENTE (ele contrata ou vem buscar).
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS frete_por_conta_cliente BOOLEAN NOT NULL DEFAULT FALSE;
-- Desfaz a marcação de uma versão de teste que marcava as notas COM transportadora.
UPDATE fretes
   SET frete_por_conta_cliente = FALSE,
       observacoes = NULLIF(TRIM(REGEXP_REPLACE(observacoes, '\n?Frete por conta do cliente \(FOB\) — transportadora [^\n]* contratada pelo cliente\.', '', 'g')), '')
 WHERE observacoes ~ 'Frete por conta do cliente \(FOB\) — transportadora [^\n]* contratada pelo cliente\.';
UPDATE fretes
   SET frete_por_conta_cliente = TRUE,
       observacoes = CONCAT_WS(E'\n', NULLIF(observacoes, ''),
         'Frete por conta do cliente (FOB) — transportadora não informada na nota: o cliente contrata a transportadora ou vem buscar.')
 WHERE frete_por_conta_cliente IS NOT TRUE AND xml_nfe_original IS NOT NULL
   AND SUBSTRING(xml_nfe_original FROM 1 FOR 4000) ~* '<natOp>[^<]*VENDA[^<]*</natOp>'
   AND xml_nfe_original ~ '<modFrete>\s*1\s*</modFrete>'
   AND xml_nfe_original !~ '<transporta>(?:[^<]|<(?!/transporta>))*?<xNome>[^<]*[^<\s][^<]*</xNome>';

-- Capacidades dos veículos (peso e m³) para indicar o veículo de cada carga no
-- relatório "Juntar notas". Vazio = valores típicos de mercado (editáveis na tela).
ALTER TABLE configuracao_auditoria ADD COLUMN IF NOT EXISTS veiculos_capacidade JSONB;

-- Leitura de comprovantes (canhotos) por IA — opcional, desligada até informar a chave.
ALTER TABLE configuracao_auditoria ADD COLUMN IF NOT EXISTS ia_ativa BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE configuracao_auditoria ADD COLUMN IF NOT EXISTS ia_chave TEXT;            -- criptografada (AES-256-GCM)
ALTER TABLE configuracao_auditoria ADD COLUMN IF NOT EXISTS ia_modelo VARCHAR(80);

-- Itens do pedido sem medida (cubagem incompleta), da planilha do ERP (ITENS_SEM_MEDIDA).
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS itens_sem_medida INTEGER;

-- Logo da empresa (imagem em data URL), usada no cabeçalho dos relatórios impressos.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS logo TEXT;

-- Correção da conferência automática: Carga Direta que o sistema tinha liberado
-- sozinho (comparava o CT-e com ele mesmo) volta a ficar retida, esperando uma
-- pessoa aprovar. Aprovação feita por pessoa e frete faturado não são mexidos.
UPDATE fretes SET atualizado_em = atualizado_em
 WHERE carga_direta IS TRUE AND NOT cte_cancelado AND fatura_id IS NULL
   AND aprovado_por_nome = 'Sistema (conferência automática)'
   AND status = 'Liberado p/ Pagamento';

-- ===================== Emissão de CT-e (modo transportadora) =====================
-- Dados fiscais do emitente (a própria transportadora), no cadastro da empresa.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS numero VARCHAR(60);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS complemento VARCHAR(60);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS codigo_municipio VARCHAR(7);          -- código IBGE (7 dígitos)
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS rntrc VARCHAR(8);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS crt SMALLINT NOT NULL DEFAULT 3;       -- 1 Simples, 2 Simples excesso, 3 Normal, 4 MEI
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_ambiente SMALLINT NOT NULL DEFAULT 2;  -- 1 produção, 2 homologação
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_serie INTEGER NOT NULL DEFAULT 1;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_proximo_numero INTEGER NOT NULL DEFAULT 1;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_cst_padrao VARCHAR(3) NOT NULL DEFAULT '00';
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_aliquota_interna NUMERIC(5,2);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_verificar_servidor BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_ibscbs_ativo BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_ibscbs_cst VARCHAR(3);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_ibscbs_class_trib VARCHAR(6);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_ibs_uf_aliquota NUMERIC(7,4);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_ibs_mun_aliquota NUMERIC(7,4);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_cbs_aliquota NUMERIC(7,4);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS resp_tec_cnpj VARCHAR(14);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS resp_tec_contato VARCHAR(60);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS resp_tec_email VARCHAR(60);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS resp_tec_fone VARCHAR(14);
-- Certificado A1: o .pfx e a senha ficam criptografados (AES-256-GCM) e nunca voltam para a tela.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS certificado_pfx TEXT;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS certificado_senha TEXT;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS certificado_titular VARCHAR(200);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS certificado_cnpj VARCHAR(14);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS certificado_validade TIMESTAMP;
-- Modo demonstração: a SEFAZ é simulada no próprio servidor (sem certificado ICP-Brasil, nada é enviado).
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_demonstracao BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS certificado_demonstracao BOOLEAN NOT NULL DEFAULT FALSE;

-- CT-e emitidos pela transportadora. "dados" guarda o que foi preenchido na tela;
-- o número é reservado na primeira transmissão e não muda mais (o código cCT
-- também, pra chave continuar a mesma se for preciso reenviar).
CREATE TABLE IF NOT EXISTS ctes_emitidos (
    id                  SERIAL PRIMARY KEY,
    ambiente            SMALLINT NOT NULL DEFAULT 2,
    serie               INTEGER,
    numero              INTEGER,
    codigo_numerico     VARCHAR(8),
    chave               VARCHAR(44),
    status              VARCHAR(20) NOT NULL DEFAULT 'rascunho',  -- rascunho, enviando, autorizado, rejeitado, erro, cancelado
    dados               JSONB NOT NULL DEFAULT '{}'::jsonb,
    xml_assinado        TEXT,          -- último CT-e assinado enviado
    xml_autorizado      TEXT,          -- cteProc (CT-e + protocolo da SEFAZ)
    protocolo           VARCHAR(20),
    autorizado_em       TIMESTAMP,
    cstat               VARCHAR(5),
    motivo              TEXT,
    valor_total         NUMERIC(14,2),
    tomador_nome        VARCHAR(150),
    remetente_nome      VARCHAR(150),
    destinatario_nome   VARCHAR(150),
    cidade_fim          VARCHAR(120),
    uf_fim              CHAR(2),
    cce_sequencia       INTEGER NOT NULL DEFAULT 0,
    eventos             JSONB NOT NULL DEFAULT '[]'::jsonb,
    criado_por_nome     VARCHAR(150),
    criado_em           TIMESTAMP NOT NULL DEFAULT NOW(),
    atualizado_em       TIMESTAMP NOT NULL DEFAULT NOW()
);
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS demonstracao BOOLEAN NOT NULL DEFAULT FALSE;
-- Acompanhamento da entrega (estilo SSW): previsão, situação e ocorrências.
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS prazo_dias INTEGER;
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS previsao_original DATE;      -- a do dia da emissão (mede o atraso)
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS previsao_entrega DATE;       -- a atual (muda com agendamento/reentrega)
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS situacao_entrega VARCHAR(20) NOT NULL DEFAULT 'pendente';
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS data_entrega TIMESTAMP;
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS recebedor_nome VARCHAR(120);
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS recebedor_documento VARCHAR(30);
-- Complementar/substituto (o tipo fica em dados->>'tpCTe'), contingência (SVC) e
-- o CT-e que substituiu este (status 'substituido').
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS tp_emis SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS substituido_por INTEGER;
-- Chave enviada à SEFAZ de origem que ficou sem resposta antes de reemitir na SVC:
-- se a origem tiver autorizado, ela precisa ser cancelada.
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS chave_pendente_origem VARCHAR(44);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_contingencia BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_contingencia_motivo VARCHAR(256);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_contingencia_inicio TIMESTAMPTZ;
-- Averbação do seguro de carga (AT&M ou AverbePorto) e a apólice que vai no MDF-e.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS averbacao_provedor VARCHAR(10);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS averbacao_usuario VARCHAR(120);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS averbacao_senha TEXT;          -- criptografada
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS averbacao_codigo VARCHAR(40);  -- código AT&M
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS averbacao_automatica BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS seguro_seguradora VARCHAR(60);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS seguro_cnpj VARCHAR(14);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS seguro_apolice VARCHAR(20);
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS averbacao JSONB;
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS averbacao_status VARCHAR(12);
CREATE TABLE IF NOT EXISTS cte_ocorrencias (
    id                  SERIAL PRIMARY KEY,
    cte_id              INTEGER NOT NULL REFERENCES ctes_emitidos(id) ON DELETE CASCADE,
    tipo_id             VARCHAR(30) NOT NULL,     -- item do catálogo (src/cte/ocorrencias.js)
    codigo              SMALLINT NOT NULL,        -- código PROCEDA (vai no OCOREN)
    descricao           VARCHAR(120) NOT NULL,
    tipo                VARCHAR(20) NOT NULL,     -- transito, em_rota, agendada, entrega, problema, devolucao, informativo
    data_hora           TIMESTAMP NOT NULL,
    cidade              VARCHAR(120),
    uf                  CHAR(2),
    recebedor_nome      VARCHAR(120),
    recebedor_documento VARCHAR(30),
    nova_previsao       DATE,
    observacao          TEXT,
    comprovante_arquivo VARCHAR(200),
    usuario_nome        VARCHAR(150),
    criado_em           TIMESTAMP NOT NULL DEFAULT NOW(),
    enviada_edi_em      TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_cte_ocorrencias_cte ON cte_ocorrencias (cte_id, data_hora);
CREATE INDEX IF NOT EXISTS idx_ctes_emitidos_situacao ON ctes_emitidos (situacao_entrega, previsao_entrega) WHERE status = 'autorizado';
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_prazo_padrao INTEGER;
-- MDF-e (Manifesto Eletrônico de Documentos Fiscais, modelo 58, rodoviário).
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS mdfe_serie INTEGER NOT NULL DEFAULT 1;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS mdfe_proximo_numero INTEGER NOT NULL DEFAULT 1;
CREATE TABLE IF NOT EXISTS mdfes (
    id                  SERIAL PRIMARY KEY,
    ambiente            SMALLINT NOT NULL DEFAULT 2,
    serie               INTEGER,
    numero              INTEGER,
    codigo_numerico     VARCHAR(8),
    chave               VARCHAR(44),
    status              VARCHAR(20) NOT NULL DEFAULT 'rascunho',   -- rascunho, enviando, autorizado, rejeitado, erro, encerrado, cancelado
    dados               JSONB NOT NULL DEFAULT '{}'::jsonb,
    xml_assinado        TEXT,
    xml_autorizado      TEXT,      -- mdfeProc
    protocolo           VARCHAR(20),
    autorizado_em       TIMESTAMP,
    encerrado_em        TIMESTAMP,
    cstat               VARCHAR(5),
    motivo              TEXT,
    eventos             JSONB NOT NULL DEFAULT '[]'::jsonb,
    seq_condutor        INTEGER NOT NULL DEFAULT 1,
    demonstracao        BOOLEAN NOT NULL DEFAULT FALSE,
    romaneio_id         INTEGER,
    placa               VARCHAR(10),
    uf_ini              CHAR(2),
    uf_fim              CHAR(2),
    qtd_documentos      INTEGER,
    valor_carga         NUMERIC(14,2),
    criado_por_nome     VARCHAR(150),
    criado_em           TIMESTAMP NOT NULL DEFAULT NOW(),
    atualizado_em       TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_mdfes_numero ON mdfes (ambiente, serie, numero) WHERE numero IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_mdfes_chave ON mdfes (chave) WHERE chave IS NOT NULL;
ALTER TABLE mdfes ADD COLUMN IF NOT EXISTS averbacao JSONB;
ALTER TABLE mdfes ADD COLUMN IF NOT EXISTS averbacao_status VARCHAR(12);
CREATE INDEX IF NOT EXISTS idx_mdfes_status ON mdfes (status, criado_em DESC);
-- Cadastro de veículos e motoristas (MDF-e e romaneio).
CREATE TABLE IF NOT EXISTS veiculos (
    id          SERIAL PRIMARY KEY,
    placa       VARCHAR(10) NOT NULL UNIQUE,
    tipo        VARCHAR(10) NOT NULL DEFAULT 'tracao',   -- tracao, reboque
    renavam     VARCHAR(11),
    tara        INTEGER,
    cap_kg      INTEGER,
    cap_m3      INTEGER,
    tp_rod      CHAR(2),
    tp_car      CHAR(2),
    uf          CHAR(2),
    descricao   VARCHAR(60),
    proprietario JSONB,           -- veículo de terceiro: { doc, xNome, rntrc, ie, uf, tpProp }
    ativo       BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE IF NOT EXISTS motoristas (
    id          SERIAL PRIMARY KEY,
    nome        VARCHAR(120) NOT NULL,
    cpf         VARCHAR(11) NOT NULL UNIQUE,
    telefone    VARCHAR(30),
    cnh         VARCHAR(20),
    cnh_validade DATE,
    ativo       BOOLEAN NOT NULL DEFAULT TRUE
);

-- Romaneio (manifesto de saída para entrega) e o app do motorista.
CREATE TABLE IF NOT EXISTS romaneios (
    id                  SERIAL PRIMARY KEY,
    data                DATE NOT NULL DEFAULT CURRENT_DATE,
    motorista_nome      VARCHAR(120) NOT NULL,
    motorista_documento VARCHAR(30),
    motorista_telefone  VARCHAR(30),
    placa               VARCHAR(10),
    veiculo             VARCHAR(60),
    observacao          TEXT,
    status              VARCHAR(12) NOT NULL DEFAULT 'aberto',   -- aberto, em_rota, fechado
    codigo_acesso       VARCHAR(12) UNIQUE,                       -- o motorista entra no app com ele
    criado_por_nome     VARCHAR(150),
    criado_em           TIMESTAMP NOT NULL DEFAULT NOW(),
    saiu_em             TIMESTAMP,
    fechado_em          TIMESTAMP
);
CREATE TABLE IF NOT EXISTS romaneio_itens (
    romaneio_id INTEGER NOT NULL REFERENCES romaneios(id) ON DELETE CASCADE,
    cte_id      INTEGER NOT NULL REFERENCES ctes_emitidos(id) ON DELETE CASCADE,
    ordem       INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (romaneio_id, cte_id)
);
CREATE INDEX IF NOT EXISTS idx_romaneio_itens_cte ON romaneio_itens (cte_id);
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS romaneio_id INTEGER;
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS assinatura_arquivo VARCHAR(200);
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS latitude NUMERIC(9,6);
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS longitude NUMERIC(9,6);
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS origem VARCHAR(12) NOT NULL DEFAULT 'sistema';   -- sistema, motorista
-- Avisos automáticos da entrega para o cliente (e-mail / WhatsApp).
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS aviso_entrega_ativo BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS aviso_entrega_eventos TEXT NOT NULL DEFAULT 'em_rota,entrega,problema,devolucao';
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS aviso_entrega_email BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS aviso_entrega_whatsapp BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS endereco_publico VARCHAR(200);   -- https://... para os links de rastreio
CREATE TABLE IF NOT EXISTS avisos_entrega (
    id              SERIAL PRIMARY KEY,
    ocorrencia_id   INTEGER REFERENCES cte_ocorrencias(id) ON DELETE SET NULL,
    cte_id          INTEGER REFERENCES ctes_emitidos(id) ON DELETE CASCADE,
    canal           VARCHAR(10) NOT NULL,     -- email, whatsapp
    destino         VARCHAR(150) NOT NULL,
    situacao        VARCHAR(10) NOT NULL,     -- enviado, erro
    detalhe         TEXT,
    criado_em       TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_avisos_entrega_cte ON avisos_entrega (cte_id);

-- Feriados estaduais/municipais e folgas (os nacionais o sistema já sabe).
CREATE TABLE IF NOT EXISTS feriados (
    id          SERIAL PRIMARY KEY,
    data        DATE NOT NULL,
    descricao   VARCHAR(120) NOT NULL,
    uf          CHAR(2),          -- vazio = todo o país
    cidade      VARCHAR(120),     -- vazio = a UF inteira
    anual       BOOLEAN NOT NULL DEFAULT TRUE,   -- repete todo ano no mesmo dia
    criado_em   TIMESTAMP NOT NULL DEFAULT NOW()
);       -- dias úteis, quando a tabela não diz
CREATE UNIQUE INDEX IF NOT EXISTS idx_ctes_emitidos_numero ON ctes_emitidos (ambiente, serie, numero) WHERE numero IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_ctes_emitidos_chave ON ctes_emitidos (chave) WHERE chave IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ctes_emitidos_status ON ctes_emitidos (status, criado_em DESC);

-- Permissão de emitir CT-e (transmitir, cancelar, carta de correção).
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS pode_emitir_cte BOOLEAN NOT NULL DEFAULT FALSE;

-- ===================== Roteirização de entregas =====================
CREATE TABLE IF NOT EXISTS configuracao_roteirizacao (
    id                      INTEGER PRIMARY KEY DEFAULT 1,
    provedor                VARCHAR(10) NOT NULL DEFAULT 'osrm',   -- osrm, ors (OpenRouteService), estimado
    osrm_url                VARCHAR(200),
    ors_url                 VARCHAR(200),
    ors_chave               TEXT,
    nominatim_url           VARCHAR(200),
    geocodificar_endereco   BOOLEAN NOT NULL DEFAULT TRUE,
    fator_caminhao          NUMERIC(4,2) NOT NULL DEFAULT 1.25,    -- OSRM calcula para carro: caminhão leva mais tempo
    velocidade_estimada     INTEGER NOT NULL DEFAULT 55,           -- km/h na estimativa sem serviço de rotas
    tempo_parada_min        INTEGER NOT NULL DEFAULT 30,
    CONSTRAINT configuracao_roteirizacao_unica CHECK (id = 1)
);
INSERT INTO configuracao_roteirizacao (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
-- Horário em que os clientes recebem (padrão de toda rota; a tela pode mudar por rota).
ALTER TABLE configuracao_roteirizacao ADD COLUMN IF NOT EXISTS recebimento_inicio VARCHAR(5) NOT NULL DEFAULT '08:00';
ALTER TABLE configuracao_roteirizacao ADD COLUMN IF NOT EXISTS recebimento_fim VARCHAR(5) NOT NULL DEFAULT '18:00';
ALTER TABLE configuracao_roteirizacao ADD COLUMN IF NOT EXISTS recebimento_sabado BOOLEAN NOT NULL DEFAULT FALSE;
-- Imagens do mapa de fundo ({z}/{x}/{y}); vazio = OpenStreetMap. O servidor busca e guarda cópia (dados/mapa-cache).
ALTER TABLE configuracao_roteirizacao ADD COLUMN IF NOT EXISTS mapa_url VARCHAR(300);

-- Endereços já procurados no mapa (não consulta de novo; "achado = false" evita repetir o que não existe).
CREATE TABLE IF NOT EXISTS geocodificacao_cache (
    chave       TEXT PRIMARY KEY,
    lat         NUMERIC(10,6),
    lon         NUMERIC(10,6),
    achado      BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em   TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Restrições de circulação de caminhões por cidade (horário de Brasília).
-- categorias: utilitario, vuc, tres_quartos, toco, truck, carreta (vazio = todas).
-- dias: 0 = domingo ... 6 = sábado. tipo "rodizio": finais = {"1": "1,2", ...} por dia.
-- efeito: "esperar" (o veículo aguarda a janela acabar) ou "avisar" (só alerta).
CREATE TABLE IF NOT EXISTS restricoes_circulacao (
    id          SERIAL PRIMARY KEY,
    cidade      VARCHAR(120) NOT NULL,
    uf          CHAR(2) NOT NULL,
    bairros     TEXT,
    descricao   VARCHAR(200) NOT NULL,
    categorias  TEXT,
    dias        VARCHAR(20) NOT NULL,
    inicio      VARCHAR(5) NOT NULL,
    fim         VARCHAR(5) NOT NULL,
    tipo        VARCHAR(10) NOT NULL DEFAULT 'proibido',
    finais      JSONB,
    efeito      VARCHAR(10) NOT NULL DEFAULT 'esperar',
    observacao  TEXT,
    ativo       BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em   TIMESTAMP NOT NULL DEFAULT NOW()
);
-- Regras iniciais (só na primeira vez). A ZMRC vale no centro expandido de São
-- Paulo: fica como "avisar" para a cidade toda até alguém listar os bairros.
INSERT INTO restricoes_circulacao (cidade, uf, descricao, categorias, dias, inicio, fim, tipo, finais, efeito, observacao)
SELECT * FROM (VALUES
  ('SAO PAULO', 'SP', 'ZMRC — caminhões (exceto VUC) na Zona de Máxima Restrição', 'tres_quartos,toco,truck,carreta', '1,2,3,4,5', '05:00', '21:00', 'proibido', NULL::jsonb, 'avisar',
   'Centro expandido. Confira as regras atuais na CET/Prefeitura de São Paulo e liste os bairros para o sistema esperar a janela.'),
  ('SAO PAULO', 'SP', 'ZMRC — caminhões (exceto VUC) aos sábados', 'tres_quartos,toco,truck,carreta', '6', '10:00', '14:00', 'proibido', NULL::jsonb, 'avisar',
   'Confira as regras atuais na CET/Prefeitura de São Paulo.'),
  ('SAO PAULO', 'SP', 'Rodízio municipal (final de placa)', '', '1,2,3,4,5', '07:00', '10:00', 'rodizio', '{"1":"1,2","2":"3,4","3":"5,6","4":"7,8","5":"9,0"}'::jsonb, 'avisar',
   'Vale no centro expandido. Confira as regras atuais na CET/Prefeitura de São Paulo.'),
  ('SAO PAULO', 'SP', 'Rodízio municipal (final de placa) — tarde', '', '1,2,3,4,5', '17:00', '20:00', 'rodizio', '{"1":"1,2","2":"3,4","3":"5,6","4":"7,8","5":"9,0"}'::jsonb, 'avisar',
   'Vale no centro expandido. Confira as regras atuais na CET/Prefeitura de São Paulo.')
) AS v(cidade, uf, descricao, categorias, dias, inicio, fim, tipo, finais, efeito, observacao)
WHERE NOT EXISTS (SELECT 1 FROM restricoes_circulacao);

-- Faturamento da transportadora (contas a receber): fatura com os CT-e de um
-- tomador, recebimentos (baixas) e cobrança por PIX.
CREATE TABLE IF NOT EXISTS faturas_transporte (
    id                  SERIAL PRIMARY KEY,
    numero              INTEGER NOT NULL UNIQUE,
    tomador_doc         VARCHAR(14) NOT NULL,
    tomador_nome        VARCHAR(120),
    tomador_email       VARCHAR(160),
    emissao             DATE NOT NULL DEFAULT CURRENT_DATE,
    vencimento          DATE NOT NULL,
    valor_bruto         NUMERIC(14,2) NOT NULL,
    desconto            NUMERIC(14,2) NOT NULL DEFAULT 0,
    valor_pago          NUMERIC(14,2) NOT NULL DEFAULT 0,
    status              VARCHAR(12) NOT NULL DEFAULT 'aberta',   -- aberta, parcial, paga, cancelada
    observacoes         TEXT,
    demonstracao        BOOLEAN NOT NULL DEFAULT FALSE,
    enviada_em          TIMESTAMPTZ,
    cancelada_em        TIMESTAMPTZ,
    motivo_cancelamento VARCHAR(255),
    criado_por_nome     VARCHAR(120),
    criado_em           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_faturas_transporte_status ON faturas_transporte (status, vencimento);
CREATE INDEX IF NOT EXISTS idx_faturas_transporte_tomador ON faturas_transporte (tomador_doc);
CREATE TABLE IF NOT EXISTS faturas_transporte_pagamentos (
    id          SERIAL PRIMARY KEY,
    fatura_id   INTEGER NOT NULL REFERENCES faturas_transporte(id) ON DELETE CASCADE,
    data        DATE NOT NULL,
    valor       NUMERIC(14,2) NOT NULL,
    forma       VARCHAR(20) NOT NULL DEFAULT 'pix',   -- pix, boleto, deposito, dinheiro, outro
    observacao  VARCHAR(255),
    usuario_nome VARCHAR(120),
    criado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS fatura_id INTEGER REFERENCES faturas_transporte(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_ctes_emitidos_fatura ON ctes_emitidos (fatura_id);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS fatura_proximo_numero INTEGER NOT NULL DEFAULT 1;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS fatura_prazo_dias INTEGER NOT NULL DEFAULT 15;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS fatura_instrucoes TEXT;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS pix_chave VARCHAR(80);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS pix_cidade VARCHAR(40);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS banco_nome VARCHAR(60);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS banco_codigo VARCHAR(3);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS banco_agencia VARCHAR(10);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS banco_conta VARCHAR(20);

-- Custos da viagem (no MDF-e) para o resultado por viagem do painel:
-- { combustivel, pedagio, motorista, terceiro, outros } em R$.
ALTER TABLE mdfes ADD COLUMN IF NOT EXISTS custos JSONB;

-- Coletas (pedido do cliente → programação no romaneio → baixa pelo motorista → CT-e).
-- status: pendente, programada (num romaneio que ainda não saiu), em_coleta (o
-- caminhão saiu), coletada, nao_coletada (pode reprogramar) e cancelada.
CREATE TABLE IF NOT EXISTS coletas (
    id                  SERIAL PRIMARY KEY,
    status              VARCHAR(14) NOT NULL DEFAULT 'pendente',
    canal               VARCHAR(12) NOT NULL DEFAULT 'telefone',   -- telefone, whatsapp, email, presencial, edi
    solicitante_nome    VARCHAR(120),
    solicitante_telefone VARCHAR(30),
    solicitante_email   VARCHAR(250),
    remetente_doc       VARCHAR(20),
    remetente_nome      VARCHAR(200) NOT NULL,
    remetente_ie        VARCHAR(30),
    logradouro          VARCHAR(200),
    numero              VARCHAR(30),
    complemento         VARCHAR(150),
    bairro              VARCHAR(120),
    cidade              VARCHAR(120) NOT NULL,
    uf                  CHAR(2) NOT NULL,
    cep                 VARCHAR(10),
    cod_municipio       VARCHAR(10),
    contato_nome        VARCHAR(120),
    contato_telefone    VARCHAR(30),
    destinatario_doc    VARCHAR(20),
    destinatario_nome   VARCHAR(200),
    destino_cidade      VARCHAR(120),
    destino_uf          CHAR(2),
    tomador             VARCHAR(12) NOT NULL DEFAULT 'remetente',   -- remetente, destinatario
    data_coleta         DATE NOT NULL,
    hora_de             VARCHAR(5),
    hora_ate            VARCHAR(5),
    volumes             INTEGER,
    peso_kg             NUMERIC(12,3),
    cubagem_m3          NUMERIC(10,3),
    valor_mercadoria    NUMERIC(14,2),
    produto             VARCHAR(120),
    notas               VARCHAR(250),          -- números das NF, se o cliente já informou
    observacao          TEXT,
    motivo              VARCHAR(250),          -- não coletada / cancelada
    romaneio_id         INTEGER REFERENCES romaneios(id) ON DELETE SET NULL,
    ordem               INTEGER NOT NULL DEFAULT 0,
    coletado_em         TIMESTAMPTZ,
    volumes_coletados   INTEGER,
    peso_coletado       NUMERIC(12,3),
    entregue_por        VARCHAR(120),          -- quem entregou a mercadoria ao motorista
    foto_arquivo        VARCHAR(200),
    assinatura_arquivo  VARCHAR(200),
    latitude            NUMERIC(9,6),
    longitude           NUMERIC(9,6),
    obs_motorista       TEXT,
    cte_id              INTEGER REFERENCES ctes_emitidos(id) ON DELETE SET NULL,
    criado_por_nome     VARCHAR(150),
    criado_em           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_coletas_status ON coletas (status, data_coleta);
CREATE INDEX IF NOT EXISTS idx_coletas_romaneio ON coletas (romaneio_id);
CREATE INDEX IF NOT EXISTS idx_coletas_remetente ON coletas (remetente_doc);

-- Cotações de frete: calculada pela tabela de preço da empresa, enviada ao
-- cliente (e-mail/WhatsApp/PDF) e, aprovada, vira coleta → CT-e com o preço combinado.
-- status: aberta, enviada, aprovada, recusada, cancelada (vencida = validade passou e não foi aprovada).
CREATE TABLE IF NOT EXISTS cotacoes (
    id                  SERIAL PRIMARY KEY,
    status              VARCHAR(10) NOT NULL DEFAULT 'aberta',
    cliente_doc         VARCHAR(20),
    cliente_nome        VARCHAR(200) NOT NULL,
    cliente_papel       VARCHAR(12) NOT NULL DEFAULT 'remetente',   -- o cliente é o remetente (CIF) ou o destinatário (FOB)
    contato_nome        VARCHAR(120),
    email               VARCHAR(250),
    telefone            VARCHAR(30),
    origem_cidade       VARCHAR(120) NOT NULL,
    origem_uf           CHAR(2) NOT NULL,
    destino_cidade      VARCHAR(120) NOT NULL,
    destino_uf          CHAR(2) NOT NULL,
    destino_bairro      VARCHAR(120),
    volumes             INTEGER,
    peso_kg             NUMERIC(12,3),
    cubagem_m3          NUMERIC(10,3),
    valor_mercadoria    NUMERIC(14,2),
    produto             VARCHAR(120),
    componentes         JSONB NOT NULL DEFAULT '[]',     -- [{ xNome, vComp }]
    valor_total         NUMERIC(14,2) NOT NULL DEFAULT 0,
    valor_tabela        NUMERIC(14,2),                   -- o que a tabela deu (para ver o desconto concedido)
    prazo_dias          INTEGER,
    tabela_nome         VARCHAR(150),
    explicacao          TEXT,
    validade            DATE NOT NULL,
    observacao          TEXT,
    motivo              VARCHAR(250),
    coleta_id           INTEGER REFERENCES coletas(id) ON DELETE SET NULL,
    enviada_em          TIMESTAMPTZ,
    decidida_em         TIMESTAMPTZ,
    criado_por_nome     VARCHAR(150),
    criado_em           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cotacoes_status ON cotacoes (status, validade);
CREATE INDEX IF NOT EXISTS idx_cotacoes_cliente ON cotacoes (cliente_doc);
ALTER TABLE coletas ADD COLUMN IF NOT EXISTS cotacao_id INTEGER REFERENCES cotacoes(id) ON DELETE SET NULL;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cotacao_validade_dias INTEGER NOT NULL DEFAULT 10;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cotacao_condicoes TEXT;

-- Etiquetas de volume e conferência por código de barras (bipagem).
-- Código do volume: 77 + id do CT-e (8 dígitos) + nº do volume (4 dígitos).
-- tipo: carga (saída do romaneio) ou descarga (recebimento no armazém).
CREATE TABLE IF NOT EXISTS conferencias (
    id              SERIAL PRIMARY KEY,
    tipo            VARCHAR(10) NOT NULL DEFAULT 'carga',
    romaneio_id     INTEGER REFERENCES romaneios(id) ON DELETE SET NULL,
    status          VARCHAR(10) NOT NULL DEFAULT 'aberta',   -- aberta, concluida
    observacao      TEXT,
    resumo          JSONB,
    usuario_nome    VARCHAR(150),
    criado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    concluida_em    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_conferencias_romaneio ON conferencias (romaneio_id);
CREATE TABLE IF NOT EXISTS conferencia_leituras (
    id              SERIAL PRIMARY KEY,
    conferencia_id  INTEGER NOT NULL REFERENCES conferencias(id) ON DELETE CASCADE,
    codigo          VARCHAR(60) NOT NULL,
    cte_id          INTEGER REFERENCES ctes_emitidos(id) ON DELETE SET NULL,
    volume          INTEGER,                 -- 0 = CT-e inteiro (leu a chave do DACTE)
    resultado       VARCHAR(12) NOT NULL,    -- ok, sobra
    usuario_nome    VARCHAR(150),
    lido_em         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_conferencia_leituras ON conferencia_leituras (conferencia_id);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS etiqueta_formato VARCHAR(10) NOT NULL DEFAULT '100x100';

-- Filiais (unidades) e transferência entre elas (estilo SSW).
-- Cada CT-e sabe onde a mercadoria está (unidade_atual_id; NULL + em_transferencia
-- = no caminhão entre filiais) e qual unidade entrega (unidade_destino_id, pela
-- lista de cidades atendidas de cada unidade).
CREATE TABLE IF NOT EXISTS unidades (
    id          SERIAL PRIMARY KEY,
    sigla       VARCHAR(6) NOT NULL UNIQUE,
    nome        VARCHAR(120) NOT NULL,
    cidade      VARCHAR(120),
    uf          CHAR(2),
    endereco    VARCHAR(250),
    telefone    VARCHAR(30),
    responsavel VARCHAR(120),
    cidades     TEXT,                     -- cidades que esta unidade entrega (uma por linha ou separadas por vírgula; "Cidade/UF")
    matriz      BOOLEAN NOT NULL DEFAULT FALSE,
    ativa       BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS unidade_origem_id INTEGER REFERENCES unidades(id) ON DELETE SET NULL;
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS unidade_atual_id INTEGER REFERENCES unidades(id) ON DELETE SET NULL;
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS unidade_destino_id INTEGER REFERENCES unidades(id) ON DELETE SET NULL;
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS em_transferencia_id INTEGER;
CREATE INDEX IF NOT EXISTS idx_ctes_unidade_atual ON ctes_emitidos (unidade_atual_id);
ALTER TABLE romaneios ADD COLUMN IF NOT EXISTS unidade_id INTEGER REFERENCES unidades(id) ON DELETE SET NULL;

-- Manifesto de transferência: status aberta (carregando), em_transito, recebida.
CREATE TABLE IF NOT EXISTS transferencias (
    id                  SERIAL PRIMARY KEY,
    origem_id           INTEGER NOT NULL REFERENCES unidades(id),
    destino_id          INTEGER NOT NULL REFERENCES unidades(id),
    status              VARCHAR(12) NOT NULL DEFAULT 'aberta',
    motorista_nome      VARCHAR(120),
    motorista_documento VARCHAR(30),
    placa               VARCHAR(10),
    veiculo             VARCHAR(60),
    lacre               VARCHAR(60),
    observacao          TEXT,
    resumo_chegada      JSONB,            -- faltas/sobras do recebimento
    criado_por_nome     VARCHAR(150),
    criado_em           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    saiu_em             TIMESTAMPTZ,
    chegou_em           TIMESTAMPTZ,
    recebido_por_nome   VARCHAR(150)
);
CREATE TABLE IF NOT EXISTS transferencia_itens (
    transferencia_id INTEGER NOT NULL REFERENCES transferencias(id) ON DELETE CASCADE,
    cte_id           INTEGER NOT NULL REFERENCES ctes_emitidos(id) ON DELETE CASCADE,
    PRIMARY KEY (transferencia_id, cte_id)
);
CREATE INDEX IF NOT EXISTS idx_transferencia_itens_cte ON transferencia_itens (cte_id);
ALTER TABLE conferencias ADD COLUMN IF NOT EXISTS transferencia_id INTEGER REFERENCES transferencias(id) ON DELETE SET NULL;

-- Contas a pagar (combustível, pedágio, manutenção, frete de terceiro, salários...).
-- status: aberta, paga, cancelada (parcial = aberta com valor_pago > 0).
CREATE TABLE IF NOT EXISTS contas_pagar (
    id              SERIAL PRIMARY KEY,
    descricao       VARCHAR(200) NOT NULL,
    categoria       VARCHAR(20) NOT NULL DEFAULT 'outros',
    fornecedor_nome VARCHAR(200),
    fornecedor_doc  VARCHAR(20),
    documento       VARCHAR(60),          -- nº da NF, boleto, recibo
    vencimento      DATE NOT NULL,
    valor           NUMERIC(14,2) NOT NULL,
    valor_pago      NUMERIC(14,2) NOT NULL DEFAULT 0,
    status          VARCHAR(10) NOT NULL DEFAULT 'aberta',
    parcela         VARCHAR(10),          -- "2/6"
    grupo           VARCHAR(40),          -- parcelas do mesmo lançamento
    acerto_id       INTEGER,
    unidade_id      INTEGER REFERENCES unidades(id) ON DELETE SET NULL,
    observacao      TEXT,
    pago_em         DATE,
    criado_por_nome VARCHAR(150),
    criado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_contas_pagar_venc ON contas_pagar (status, vencimento);
CREATE INDEX IF NOT EXISTS idx_contas_pagar_acerto ON contas_pagar (acerto_id);
CREATE TABLE IF NOT EXISTS contas_pagar_pagamentos (
    id          SERIAL PRIMARY KEY,
    conta_id    INTEGER NOT NULL REFERENCES contas_pagar(id) ON DELETE CASCADE,
    data        DATE NOT NULL,
    valor       NUMERIC(14,2) NOT NULL,
    forma       VARCHAR(20) NOT NULL DEFAULT 'pix',
    observacao  VARCHAR(255),
    usuario_nome VARCHAR(120),
    criado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Acerto de viagem: motorista próprio (adiantamento − despesas comprovadas) ou
-- terceiro/agregado (frete contratado − adiantamento − impostos retidos ± ajustes),
-- com CIOT e vale-pedágio. status: aberto, acertado, cancelado.
CREATE TABLE IF NOT EXISTS acertos (
    id                  SERIAL PRIMARY KEY,
    tipo                VARCHAR(10) NOT NULL DEFAULT 'proprio',   -- proprio, terceiro
    status              VARCHAR(10) NOT NULL DEFAULT 'aberto',
    motorista_nome      VARCHAR(120) NOT NULL,
    motorista_cpf       VARCHAR(14),
    proprietario_nome   VARCHAR(200),         -- terceiro: quem recebe o frete (TAC ou empresa)
    proprietario_doc    VARCHAR(20),
    rntrc               VARCHAR(20),
    placa               VARCHAR(10),
    descricao           VARCHAR(200),         -- rota / viagem
    data_saida          DATE NOT NULL,
    mdfe_id             INTEGER REFERENCES mdfes(id) ON DELETE SET NULL,
    romaneio_id         INTEGER REFERENCES romaneios(id) ON DELETE SET NULL,
    transferencia_id    INTEGER REFERENCES transferencias(id) ON DELETE SET NULL,
    valor_frete         NUMERIC(14,2) NOT NULL DEFAULT 0,   -- terceiro: frete contratado
    adiantamento        NUMERIC(14,2) NOT NULL DEFAULT 0,
    reter_impostos      BOOLEAN NOT NULL DEFAULT FALSE,     -- TAC pessoa física: INSS, SEST/SENAT, IRRF
    inss                NUMERIC(14,2) NOT NULL DEFAULT 0,
    sest_senat          NUMERIC(14,2) NOT NULL DEFAULT 0,
    irrf                NUMERIC(14,2) NOT NULL DEFAULT 0,
    ciot                VARCHAR(20),
    vale_pedagio_valor  NUMERIC(14,2) NOT NULL DEFAULT 0,
    vale_pedagio_cnpj   VARCHAR(20),          -- fornecedora do vale-pedágio
    vale_pedagio_compra VARCHAR(30),          -- nº do comprovante de compra
    prazo_saldo_dias    INTEGER NOT NULL DEFAULT 0,
    observacao          TEXT,
    saldo               NUMERIC(14,2),        -- gravado no acerto (+ empresa paga / − motorista devolve)
    acertado_em         TIMESTAMPTZ,
    acertado_por_nome   VARCHAR(150),
    criado_por_nome     VARCHAR(150),
    criado_em           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS acerto_lancamentos (
    id          SERIAL PRIMARY KEY,
    acerto_id   INTEGER NOT NULL REFERENCES acertos(id) ON DELETE CASCADE,
    tipo        VARCHAR(10) NOT NULL,     -- despesa (próprio), desconto, acrescimo
    categoria   VARCHAR(20) NOT NULL DEFAULT 'outros',
    descricao   VARCHAR(200),
    valor       NUMERIC(14,2) NOT NULL,
    data        DATE,
    criado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_acerto_lancamentos ON acerto_lancamentos (acerto_id);

-- Boleto registrado (CNAB 240): configuração do banco, boleto de cada fatura,
-- arquivos de remessa e de retorno.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS boleto_config JSONB;   -- { banco, agencia, agencia_dv, conta, conta_dv, carteira, convenio, ... }
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS boleto_proximo_nn BIGINT NOT NULL DEFAULT 1;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS boleto_proximo_nsa INTEGER NOT NULL DEFAULT 1;
-- boleto_status: gerado, remetido, registrado, rejeitado, pago, baixar (pedido de baixa a enviar), baixado
ALTER TABLE faturas_transporte ADD COLUMN IF NOT EXISTS boleto_banco VARCHAR(3);
ALTER TABLE faturas_transporte ADD COLUMN IF NOT EXISTS boleto_nosso_numero VARCHAR(25);
ALTER TABLE faturas_transporte ADD COLUMN IF NOT EXISTS boleto_nn_exibir VARCHAR(30);
ALTER TABLE faturas_transporte ADD COLUMN IF NOT EXISTS boleto_linha VARCHAR(47);
ALTER TABLE faturas_transporte ADD COLUMN IF NOT EXISTS boleto_codigo VARCHAR(44);
ALTER TABLE faturas_transporte ADD COLUMN IF NOT EXISTS boleto_valor NUMERIC(14,2);
ALTER TABLE faturas_transporte ADD COLUMN IF NOT EXISTS boleto_vencimento DATE;
ALTER TABLE faturas_transporte ADD COLUMN IF NOT EXISTS boleto_status VARCHAR(12);
ALTER TABLE faturas_transporte ADD COLUMN IF NOT EXISTS boleto_mensagem VARCHAR(250);
ALTER TABLE faturas_transporte ADD COLUMN IF NOT EXISTS boleto_remessa_id INTEGER;
CREATE UNIQUE INDEX IF NOT EXISTS idx_faturas_boleto_nn ON faturas_transporte (boleto_banco, boleto_nosso_numero) WHERE boleto_nosso_numero IS NOT NULL;
CREATE TABLE IF NOT EXISTS boleto_arquivos (
    id              SERIAL PRIMARY KEY,
    tipo            VARCHAR(8) NOT NULL,       -- remessa, retorno
    banco           VARCHAR(3),
    nsa             INTEGER,
    nome_arquivo    VARCHAR(120),
    conteudo        TEXT NOT NULL,
    qtd             INTEGER NOT NULL DEFAULT 0,
    valor_total     NUMERIC(14,2) NOT NULL DEFAULT 0,
    resultado       JSONB,                     -- retorno: o que foi feito em cada título
    usuario_nome    VARCHAR(150),
    criado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Portal do cliente (embarcador): acesso próprio, separado dos usuários do
-- sistema, ligado aos CNPJ/CPF do cliente. Ele vê as cargas em que aparece
-- (remetente, destinatário, expedidor, recebedor ou pagador), baixa DACTE/XML
-- e comprovante, vê as faturas/boletos em que é o pagador, pede coleta e cotação.
CREATE TABLE IF NOT EXISTS portal_usuarios (
    id              SERIAL PRIMARY KEY,
    nome            VARCHAR(120) NOT NULL,
    email           VARCHAR(250) NOT NULL,
    senha_hash      TEXT NOT NULL,
    cliente_nome    VARCHAR(200),
    documentos      TEXT[] NOT NULL DEFAULT '{}',     -- CNPJ/CPF do cliente (só números)
    por_raiz        BOOLEAN NOT NULL DEFAULT FALSE,    -- vale para todas as filiais (8 primeiros dígitos do CNPJ)
    pode_financeiro BOOLEAN NOT NULL DEFAULT TRUE,     -- vê valores, faturas e boletos
    ativo           BOOLEAN NOT NULL DEFAULT TRUE,
    trocar_senha    BOOLEAN NOT NULL DEFAULT TRUE,
    sessao_versao   INTEGER NOT NULL DEFAULT 1,        -- muda ao trocar a senha / desativar: derruba os acessos abertos
    reset_hash      VARCHAR(64),
    reset_expira    TIMESTAMPTZ,
    ultimo_acesso   TIMESTAMPTZ,
    criado_por_nome VARCHAR(150),
    criado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_portal_usuarios_email ON portal_usuarios (LOWER(email));
ALTER TABLE coletas ADD COLUMN IF NOT EXISTS portal_usuario_id INTEGER REFERENCES portal_usuarios(id) ON DELETE SET NULL;
ALTER TABLE cotacoes ADD COLUMN IF NOT EXISTS portal_usuario_id INTEGER REFERENCES portal_usuarios(id) ON DELETE SET NULL;
-- Endereço público do portal (vai nos e-mails de acesso e de "esqueci a senha")
-- e se a cotação pedida no portal já sai com o preço da tabela.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS portal_endereco VARCHAR(250);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS portal_cotacao_automatica BOOLEAN NOT NULL DEFAULT FALSE;
-- NFS-e Padrão Nacional (frete municipal: início e fim no mesmo município é
-- serviço com ISS, não CT-e). Emitida pela API do Sistema Nacional da NFS-e.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS inscricao_municipal VARCHAR(15);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS nfse_ambiente SMALLINT NOT NULL DEFAULT 2;   -- 1 produção, 2 produção restrita (homologação)
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS nfse_serie INTEGER NOT NULL DEFAULT 1;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS nfse_proximo_dps BIGINT NOT NULL DEFAULT 1;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS nfse_config JSONB;   -- { cTribNac, cTribMun, cNBS, aliquota, informar_aliquota, regApTribSN, regEspTrib, pTotTribSN, descricao_padrao }
CREATE TABLE IF NOT EXISTS nfse_emitidas (
    id              SERIAL PRIMARY KEY,
    ambiente        SMALLINT NOT NULL DEFAULT 2,
    serie           INTEGER,
    numero_dps      BIGINT,
    id_dps          VARCHAR(45),
    chave           VARCHAR(50),
    numero_nfse     BIGINT,
    status          VARCHAR(12) NOT NULL DEFAULT 'rascunho',   -- rascunho, enviando, autorizada, rejeitada, erro, cancelada
    dados           JSONB NOT NULL DEFAULT '{}'::jsonb,         -- { competencia, tomador, servico, valores, cte_origem }
    valor           NUMERIC(14,2),
    iss_aliquota    NUMERIC(5,2),
    iss_valor       NUMERIC(14,2),
    iss_retido      BOOLEAN NOT NULL DEFAULT FALSE,
    valor_liquido   NUMERIC(14,2),
    tomador_doc     VARCHAR(14),
    tomador_nome    VARCHAR(200),
    xml_dps         TEXT,
    xml_nfse        TEXT,
    xml_cancelamento TEXT,
    erros           JSONB,
    motivo          TEXT,
    autorizada_em   TIMESTAMPTZ,
    cancelada_em    TIMESTAMPTZ,
    demonstracao    BOOLEAN NOT NULL DEFAULT FALSE,
    fatura_id       INTEGER REFERENCES faturas_transporte(id) ON DELETE SET NULL,
    coleta_id       INTEGER REFERENCES coletas(id) ON DELETE SET NULL,
    criado_por_nome VARCHAR(150),
    criado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_nfse_dps ON nfse_emitidas (ambiente, serie, numero_dps) WHERE numero_dps IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_nfse_status ON nfse_emitidas (status, autorizada_em);
CREATE INDEX IF NOT EXISTS idx_nfse_fatura ON nfse_emitidas (fatura_id);
CREATE INDEX IF NOT EXISTS idx_nfse_tomador ON nfse_emitidas (tomador_doc);
-- Frota: abastecimentos (consumo km/l), manutenções (preventiva/corretiva,
-- peças e serviços) e planos de manutenção preventiva por km e/ou por tempo.
ALTER TABLE veiculos ADD COLUMN IF NOT EXISTS km_atual INTEGER;
ALTER TABLE veiculos ADD COLUMN IF NOT EXISTS km_atualizado_em DATE;
ALTER TABLE veiculos ADD COLUMN IF NOT EXISTS consumo_referencia NUMERIC(6,2);   -- km/l esperado (alerta de consumo alto)
CREATE TABLE IF NOT EXISTS abastecimentos (
    id              SERIAL PRIMARY KEY,
    veiculo_id      INTEGER NOT NULL REFERENCES veiculos(id) ON DELETE CASCADE,
    data            DATE NOT NULL,
    km              INTEGER,
    combustivel     VARCHAR(12) NOT NULL DEFAULT 'diesel_s10',   -- diesel_s10, diesel_s500, arla32, gasolina, etanol, gnv
    litros          NUMERIC(10,3) NOT NULL,
    valor_total     NUMERIC(12,2) NOT NULL,
    tanque_cheio    BOOLEAN NOT NULL DEFAULT TRUE,
    posto_nome      VARCHAR(150),
    posto_doc       VARCHAR(14),
    documento       VARCHAR(60),             -- cupom / NF
    motorista_nome  VARCHAR(120),
    pagamento       VARCHAR(10) NOT NULL DEFAULT 'a_vista',   -- a_vista, a_prazo, motorista (acerto de viagem), nenhum
    conta_pagar_id  INTEGER REFERENCES contas_pagar(id) ON DELETE SET NULL,
    acerto_id       INTEGER REFERENCES acertos(id) ON DELETE SET NULL,
    acerto_lancamento_id INTEGER REFERENCES acerto_lancamentos(id) ON DELETE SET NULL,
    observacao      TEXT,
    criado_por_nome VARCHAR(150),
    criado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_abastecimentos_veiculo ON abastecimentos (veiculo_id, data, km);
CREATE TABLE IF NOT EXISTS manutencoes (
    id              SERIAL PRIMARY KEY,
    veiculo_id      INTEGER NOT NULL REFERENCES veiculos(id) ON DELETE CASCADE,
    tipo            VARCHAR(10) NOT NULL DEFAULT 'corretiva',   -- preventiva, corretiva
    status          VARCHAR(12) NOT NULL DEFAULT 'concluida',   -- agendada, em_andamento (na oficina), concluida, cancelada
    data            DATE NOT NULL,            -- agendada para / entrada na oficina
    data_saida      DATE,                     -- quando o veículo voltou
    km              INTEGER,
    descricao       VARCHAR(250) NOT NULL,
    itens           JSONB NOT NULL DEFAULT '[]'::jsonb,   -- [{ tipo: peca|servico, descricao, qtd, valor_unit }]
    valor_total     NUMERIC(12,2) NOT NULL DEFAULT 0,
    oficina_nome    VARCHAR(150),
    oficina_doc     VARCHAR(14),
    documento       VARCHAR(60),
    planos          INTEGER[] NOT NULL DEFAULT '{}',      -- planos preventivos que esta manutenção cumpre
    pagamento       VARCHAR(10) NOT NULL DEFAULT 'a_vista',   -- a_vista, a_prazo, nenhum
    vencimento      DATE,
    parcelas        INTEGER NOT NULL DEFAULT 1,
    contas_ids      INTEGER[] NOT NULL DEFAULT '{}',
    planos_antes    JSONB,                -- como os planos estavam antes (volta se a manutenção for excluída)
    observacao      TEXT,
    criado_por_nome VARCHAR(150),
    criado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE manutencoes ADD COLUMN IF NOT EXISTS planos_antes JSONB;
CREATE INDEX IF NOT EXISTS idx_manutencoes_veiculo ON manutencoes (veiculo_id, data);
CREATE INDEX IF NOT EXISTS idx_manutencoes_status ON manutencoes (status);
CREATE TABLE IF NOT EXISTS manutencao_planos (
    id              SERIAL PRIMARY KEY,
    veiculo_id      INTEGER NOT NULL REFERENCES veiculos(id) ON DELETE CASCADE,
    item            VARCHAR(120) NOT NULL,
    a_cada_km       INTEGER,
    a_cada_dias     INTEGER,
    aviso_km        INTEGER NOT NULL DEFAULT 1000,
    aviso_dias      INTEGER NOT NULL DEFAULT 15,
    ultima_km       INTEGER,
    ultima_data     DATE,
    ativo           BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_manutencao_planos_veiculo ON manutencao_planos (veiculo_id);
-- Resultado por CT-e e por cliente: % de impostos sobre o frete (PIS/COFINS/IR/CSLL),
-- % do seguro da carga sobre o valor da mercadoria e a meta de margem.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS resultado_config JSONB;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS contabil_config JSONB;
-- Tabela de frete por cliente (como no SSW): a tabela com cliente só vale para
-- quem paga o frete (tomador) com esse CNPJ/CPF — ou qualquer filial, com a raiz.
-- Sem trecho para o destino na tabela do cliente, vale a tabela geral.
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS cliente_doc VARCHAR(14);
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS cliente_nome VARCHAR(200);
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS cliente_por_raiz BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE tabelas_preco ADD COLUMN IF NOT EXISTS copiada_de INTEGER;
CREATE INDEX IF NOT EXISTS idx_tabelas_preco_cliente ON tabelas_preco (cliente_doc) WHERE cliente_doc IS NOT NULL;

-- ===== Caixa e bancos: contas, extrato (OFX), conciliação e lançamentos avulsos =====
CREATE TABLE IF NOT EXISTS contas_bancarias (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(80) NOT NULL,
  tipo VARCHAR(10) NOT NULL DEFAULT 'banco',          -- banco | caixa
  banco_codigo VARCHAR(5),
  agencia VARCHAR(12),
  numero VARCHAR(25),
  saldo_inicial NUMERIC(14,2) NOT NULL DEFAULT 0,
  saldo_inicial_data DATE NOT NULL DEFAULT CURRENT_DATE,
  padrao BOOLEAN NOT NULL DEFAULT FALSE,              -- recebe os lançamentos sem conta escolhida
  conta_contabil VARCHAR(40),
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE faturas_transporte_pagamentos ADD COLUMN IF NOT EXISTS conta_bancaria_id INTEGER REFERENCES contas_bancarias(id);
ALTER TABLE contas_pagar_pagamentos ADD COLUMN IF NOT EXISTS conta_bancaria_id INTEGER REFERENCES contas_bancarias(id);

-- Lançamentos que não são fatura nem conta a pagar: tarifa, rendimento, aporte, transferência...
CREATE TABLE IF NOT EXISTS movimentos_bancarios (
  id SERIAL PRIMARY KEY,
  conta_id INTEGER NOT NULL REFERENCES contas_bancarias(id),
  data DATE NOT NULL,
  valor NUMERIC(14,2) NOT NULL,                       -- + entrada, − saída
  categoria VARCHAR(20) NOT NULL DEFAULT 'outros',
  descricao VARCHAR(200),
  transferencia_id INTEGER,                           -- as duas pontas de uma transferência
  usuario_nome VARCHAR(120),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mov_bancarios_conta ON movimentos_bancarios (conta_id, data);

CREATE TABLE IF NOT EXISTS extrato_importacoes (
  id SERIAL PRIMARY KEY,
  conta_id INTEGER NOT NULL REFERENCES contas_bancarias(id),
  arquivo VARCHAR(200),
  de DATE, ate DATE,
  saldo_banco NUMERIC(14,2), saldo_banco_data DATE,
  linhas INTEGER NOT NULL DEFAULT 0, novas INTEGER NOT NULL DEFAULT 0,
  usuario_nome VARCHAR(120),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS extrato_linhas (
  id SERIAL PRIMARY KEY,
  conta_id INTEGER NOT NULL REFERENCES contas_bancarias(id),
  importacao_id INTEGER REFERENCES extrato_importacoes(id),
  fitid VARCHAR(120) NOT NULL,
  data DATE NOT NULL,
  valor NUMERIC(14,2) NOT NULL,
  tipo VARCHAR(20),
  descricao VARCHAR(255),
  documento VARCHAR(60),
  conciliado_tipo VARCHAR(12),                        -- recebimento | pagamento | movimento | ignorado
  conciliado_id INTEGER,
  conciliado_acao VARCHAR(10),                        -- vinculou | baixou | lancou (desfazer sabe o que reverter)
  conciliado_em TIMESTAMPTZ,
  conciliado_por VARCHAR(120),
  UNIQUE (conta_id, fitid)
);
CREATE INDEX IF NOT EXISTS idx_extrato_pendentes ON extrato_linhas (conta_id, data) WHERE conciliado_tipo IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_extrato_um_vinculo ON extrato_linhas (conciliado_tipo, conciliado_id) WHERE conciliado_id IS NOT NULL;

-- ===== Régua de cobrança: lembretes automáticos antes e depois do vencimento =====
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS regua_config JSONB;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS cobranca_pausada BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS cobranca_motivo VARCHAR(200);
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS cobranca_email VARCHAR(250);
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS cobranca_whatsapp VARCHAR(30);
-- Pausa só desta fatura (ex.: o cliente prometeu pagar dia X).
ALTER TABLE faturas_transporte ADD COLUMN IF NOT EXISTS cobranca_pausada_ate DATE;
ALTER TABLE faturas_transporte ADD COLUMN IF NOT EXISTS cobranca_motivo VARCHAR(200);
CREATE TABLE IF NOT EXISTS cobranca_envios (
  id SERIAL PRIMARY KEY,
  fatura_id INTEGER NOT NULL REFERENCES faturas_transporte(id) ON DELETE CASCADE,
  etapa INTEGER,                                      -- dias em relação ao vencimento (−3, 0, 3...); NULL = envio avulso
  canal VARCHAR(10) NOT NULL,                         -- email | whatsapp | nenhum
  destino VARCHAR(250),
  status VARCHAR(12) NOT NULL,                        -- enviado | erro | sem_contato
  erro VARCHAR(300),
  automatico BOOLEAN NOT NULL DEFAULT TRUE,
  usuario_nome VARCHAR(120),
  enviado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cobranca_envios_fatura ON cobranca_envios (fatura_id, etapa);
-- A régua não manda a mesma etapa duas vezes pelo mesmo canal.
CREATE UNIQUE INDEX IF NOT EXISTS idx_cobranca_etapa_unica ON cobranca_envios (fatura_id, etapa, canal) WHERE automatico AND status IN ('enviado', 'sem_contato');

-- ===== Centros de custo =====
CREATE TABLE IF NOT EXISTS centros_custo (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(80) NOT NULL,
  tipo VARCHAR(15) NOT NULL DEFAULT 'outro',          -- filial | veiculo | rota | comercial | administrativo | outro
  unidade_id INTEGER REFERENCES unidades(id),         -- filial: a receita dos CT-e dela vem para cá
  veiculo_id INTEGER REFERENCES veiculos(id),         -- veículo: abastecimento e manutenção vêm para cá
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_centro_unidade ON centros_custo (unidade_id) WHERE unidade_id IS NOT NULL AND ativo;
CREATE UNIQUE INDEX IF NOT EXISTS idx_centro_veiculo ON centros_custo (veiculo_id) WHERE veiculo_id IS NOT NULL AND ativo;
ALTER TABLE contas_pagar ADD COLUMN IF NOT EXISTS centro_custo_id INTEGER REFERENCES centros_custo(id);

-- ===== Comissão de vendedores =====
CREATE TABLE IF NOT EXISTS vendedores (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(120) NOT NULL,
  documento VARCHAR(14),
  email VARCHAR(160),
  telefone VARCHAR(30),
  comissao_pct NUMERIC(6,3) NOT NULL DEFAULT 0,
  base VARCHAR(10) NOT NULL DEFAULT 'recebido',       -- recebido (fatura paga) | faturado (CT-e autorizado)
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS vendedor_id INTEGER REFERENCES vendedores(id);
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS comissao_pct NUMERIC(6,3);           -- vazio = a do vendedor
ALTER TABLE ctes_emitidos ADD COLUMN IF NOT EXISTS vendedor_id INTEGER REFERENCES vendedores(id);   -- vazio = o do cliente
ALTER TABLE nfse_emitidas ADD COLUMN IF NOT EXISTS vendedor_id INTEGER REFERENCES vendedores(id);
CREATE TABLE IF NOT EXISTS comissao_fechamentos (
  id SERIAL PRIMARY KEY,
  vendedor_id INTEGER NOT NULL REFERENCES vendedores(id),
  de DATE NOT NULL, ate DATE NOT NULL,
  base VARCHAR(10) NOT NULL,
  total NUMERIC(14,2) NOT NULL,
  conta_pagar_id INTEGER REFERENCES contas_pagar(id),
  status VARCHAR(10) NOT NULL DEFAULT 'fechado',      -- fechado | cancelado
  usuario_nome VARCHAR(120),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS comissao_itens (
  id SERIAL PRIMARY KEY,
  fechamento_id INTEGER NOT NULL REFERENCES comissao_fechamentos(id) ON DELETE CASCADE,
  doc_tipo VARCHAR(5) NOT NULL,                       -- cte | nfse
  doc_id INTEGER NOT NULL,
  tipo VARCHAR(8) NOT NULL DEFAULT 'comissao',        -- comissao | estorno
  documento VARCHAR(40), cliente VARCHAR(200), data_ref DATE,
  base_valor NUMERIC(14,2) NOT NULL, pct NUMERIC(6,3) NOT NULL, valor NUMERIC(14,2) NOT NULL
);
-- Cada documento é comissionado (e estornado) uma vez por ciclo: o ciclo sobe quando há estorno
-- (ex.: recebimento estornado e pago de novo comissiona outra vez, no ciclo seguinte).
ALTER TABLE comissao_itens ADD COLUMN IF NOT EXISTS ciclo SMALLINT NOT NULL DEFAULT 0;
DROP INDEX IF EXISTS idx_comissao_doc_unico;
CREATE UNIQUE INDEX IF NOT EXISTS idx_comissao_doc_ciclo ON comissao_itens (doc_tipo, doc_id, tipo, ciclo);

-- Recebimento com origem conhecida (ex.: boleto pago no retorno do banco): a mesma origem não baixa duas vezes.
ALTER TABLE faturas_transporte_pagamentos ADD COLUMN IF NOT EXISTS origem_chave VARCHAR(80);
CREATE UNIQUE INDEX IF NOT EXISTS idx_fatura_pagamento_origem ON faturas_transporte_pagamentos (origem_chave) WHERE origem_chave IS NOT NULL;

-- ===================== Integração com ERP (API v1 e webhooks) =====================
-- Chave de API: só o hash (SHA-256) fica guardado; a chave aparece uma vez, ao criar.
CREATE TABLE IF NOT EXISTS api_chaves (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(80) NOT NULL,
  prefixo VARCHAR(20) NOT NULL,                          -- início da chave, para reconhecer na lista
  hash CHAR(64) NOT NULL UNIQUE,
  escopos TEXT[] NOT NULL DEFAULT '{ler}',               -- ler | lancar
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_por_nome VARCHAR(120),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ultimo_uso_em TIMESTAMPTZ,
  ultimo_ip VARCHAR(60),
  revogada_em TIMESTAMPTZ
);
-- Endereços do ERP que recebem os avisos. O segredo (para a assinatura) fica criptografado.
CREATE TABLE IF NOT EXISTS webhooks (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(80) NOT NULL,
  url VARCHAR(500) NOT NULL,
  segredo TEXT NOT NULL,
  eventos TEXT[] NOT NULL DEFAULT '{*}',
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  falhas_seguidas INTEGER NOT NULL DEFAULT 0,
  ultimo_envio_em TIMESTAMPTZ,
  ultimo_status INTEGER,
  ultimo_erro VARCHAR(300),
  criado_por_nome VARCHAR(120),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Fila de eventos (preenchida pelos gatilhos abaixo, venha a mudança de onde vier).
CREATE TABLE IF NOT EXISTS webhook_eventos (
  id BIGSERIAL PRIMARY KEY,
  evento VARCHAR(40) NOT NULL,
  recurso VARCHAR(20) NOT NULL,
  recurso_id INTEGER NOT NULL,
  dados JSONB,
  processado BOOLEAN NOT NULL DEFAULT FALSE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_webhook_eventos_pendentes ON webhook_eventos (id) WHERE NOT processado;
CREATE TABLE IF NOT EXISTS webhook_entregas (
  id BIGSERIAL PRIMARY KEY,
  webhook_id INTEGER NOT NULL REFERENCES webhooks(id) ON DELETE CASCADE,
  evento_id BIGINT NOT NULL REFERENCES webhook_eventos(id) ON DELETE CASCADE,
  status VARCHAR(12) NOT NULL DEFAULT 'pendente',        -- pendente | enviado | falhou
  tentativas INTEGER NOT NULL DEFAULT 0,
  proxima_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  http_status INTEGER,
  erro VARCHAR(300),
  enviado_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (webhook_id, evento_id)
);
CREATE INDEX IF NOT EXISTS idx_webhook_entregas_fila ON webhook_entregas (proxima_em) WHERE status = 'pendente';

-- Faturas: quando mudaram (para o ERP buscar só o que mudou).
ALTER TABLE faturas_transporte ADD COLUMN IF NOT EXISTS atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW();
CREATE OR REPLACE FUNCTION fn_fatura_atualizado_em() RETURNS trigger AS $$
BEGIN NEW.atualizado_em := NOW(); RETURN NEW; END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_fatura_atualizado_em ON faturas_transporte;
CREATE TRIGGER trg_fatura_atualizado_em BEFORE UPDATE ON faturas_transporte FOR EACH ROW EXECUTE FUNCTION fn_fatura_atualizado_em();

-- Eventos para os webhooks (só se houver algum webhook ativo).
CREATE OR REPLACE FUNCTION fn_webhook_cte() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM webhooks WHERE ativo) THEN RETURN NEW; END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('autorizado', 'cancelado', 'substituido') THEN
    INSERT INTO webhook_eventos (evento, recurso, recurso_id) VALUES ('cte.' || NEW.status, 'cte', NEW.id);
  END IF;
  IF NEW.data_entrega IS NOT NULL AND OLD.data_entrega IS NULL AND NEW.status = 'autorizado' THEN
    INSERT INTO webhook_eventos (evento, recurso, recurso_id) VALUES ('cte.entregue', 'cte', NEW.id);
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_webhook_cte ON ctes_emitidos;
CREATE TRIGGER trg_webhook_cte AFTER UPDATE ON ctes_emitidos FOR EACH ROW EXECUTE FUNCTION fn_webhook_cte();

CREATE OR REPLACE FUNCTION fn_webhook_fatura() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM webhooks WHERE ativo) THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    INSERT INTO webhook_eventos (evento, recurso, recurso_id) VALUES ('fatura.criada', 'fatura', NEW.id);
  ELSIF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('paga', 'cancelada') THEN
    INSERT INTO webhook_eventos (evento, recurso, recurso_id) VALUES ('fatura.' || NEW.status, 'fatura', NEW.id);
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_webhook_fatura ON faturas_transporte;
CREATE TRIGGER trg_webhook_fatura AFTER INSERT OR UPDATE ON faturas_transporte FOR EACH ROW EXECUTE FUNCTION fn_webhook_fatura();

-- Modelos de planilha por ERP: importação (de-para das colunas) e exportação (colunas, formato).
CREATE TABLE IF NOT EXISTS erp_modelos (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(80) NOT NULL,
  tipo VARCHAR(12) NOT NULL,                             -- importacao | exportacao
  config JSONB NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_por_nome VARCHAR(120),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Modelo usado na importação (manual e automática); vazio = o formato de sempre.
ALTER TABLE configuracao_importacao_erp ADD COLUMN IF NOT EXISTS modelo_id INTEGER REFERENCES erp_modelos(id) ON DELETE SET NULL;

-- Consultas de CNPJ (dados da Receita) guardadas: 30 dias (não encontrado: 1 dia).
CREATE TABLE IF NOT EXISTS cnpj_consultas (
  cnpj CHAR(14) PRIMARY KEY,
  dados JSONB NOT NULL,
  consultado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Contas a pagar: competência (mês da despesa, para a contabilidade no regime de competência)
-- e data do cancelamento (cancelada depois do mês fechado vira estorno no mês do cancelamento).
ALTER TABLE contas_pagar ADD COLUMN IF NOT EXISTS competencia DATE;
ALTER TABLE contas_pagar ADD COLUMN IF NOT EXISTS cancelada_em TIMESTAMPTZ;
UPDATE contas_pagar SET competencia = (criado_em AT TIME ZONE 'America/Sao_Paulo')::date WHERE competencia IS NULL;
CREATE OR REPLACE FUNCTION fn_contas_pagar_datas() RETURNS trigger AS $$
BEGIN
  IF NEW.competencia IS NULL THEN NEW.competencia := (COALESCE(NEW.criado_em, NOW()) AT TIME ZONE 'America/Sao_Paulo')::date; END IF;
  IF NEW.status = 'cancelada' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'cancelada') THEN NEW.cancelada_em := NOW();
  ELSIF NEW.status <> 'cancelada' THEN NEW.cancelada_em := NULL; END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_contas_pagar_datas ON contas_pagar;
CREATE TRIGGER trg_contas_pagar_datas BEFORE INSERT OR UPDATE ON contas_pagar FOR EACH ROW EXECUTE FUNCTION fn_contas_pagar_datas();
CREATE INDEX IF NOT EXISTS idx_contas_pagar_competencia ON contas_pagar (competencia);

-- Portal do cliente: endereço de coleta do acesso (vem do cadastro do cliente ou da consulta do CNPJ);
-- o pedido de coleta pelo portal já abre preenchido com ele.
ALTER TABLE portal_usuarios ADD COLUMN IF NOT EXISTS endereco_coleta JSONB;

-- Módulos que a empresa usa: transportadora (TMS: CT-e, coletas, frota, faturamento...), embarcador
-- (notas e fretes: auditoria do que a transportadora cobra, pagamento de fretes, relatórios) ou ambos.
-- Só esconde da tela (menu, "Ir para", Hoje); as permissões de cada usuário continuam valendo.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS modulos VARCHAR(15) NOT NULL DEFAULT 'ambos';

-- Pagamento eletrônico de frete (CIOT e vale-pedágio) pelo provedor (Pamcard, Repom, e-Frete, Target ou simulador).
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS pef_config JSONB;
CREATE TABLE IF NOT EXISTS pef_operacoes (
  id SERIAL PRIMARY KEY,
  acerto_id INTEGER NOT NULL REFERENCES acertos(id),
  provedor VARCHAR(20) NOT NULL,
  ambiente VARCHAR(12) NOT NULL DEFAULT 'homologacao',
  simulado BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(12) NOT NULL,                 -- declarada | encerrada | cancelada
  ciot VARCHAR(12), verificador VARCHAR(10), protocolo VARCHAR(40),
  operacao JSONB NOT NULL,                     -- o que foi enviado (contratado, motorista, veículo, rota, valores)
  vp_numero VARCHAR(30), vp_valor NUMERIC(14,2), vp_fornecedora_cnpj VARCHAR(14), vp_fornecedora_nome VARCHAR(120), vp_em TIMESTAMPTZ,
  encerrada_em TIMESTAMPTZ, encerramento JSONB, protocolo_encerramento VARCHAR(40),
  cancelada_em TIMESTAMPTZ, motivo_cancelamento VARCHAR(200), protocolo_cancelamento VARCHAR(40),
  erro VARCHAR(500), usuario_nome VARCHAR(150),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pef_operacoes_acerto ON pef_operacoes (acerto_id);
-- Conta a pagar do vale-pedágio comprado pelo provedor (cancelada junto com o CIOT, se ainda não foi paga).
ALTER TABLE pef_operacoes ADD COLUMN IF NOT EXISTS vp_conta_id INTEGER REFERENCES contas_pagar(id);

-- Piso mínimo de frete da ANTT (src/pisoAntt.js): coeficientes cadastrados da resolução em vigor
-- (piso = km × CCD + CC), histórico de cada gravação e o piso conferido no acerto com terceiro.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS antt_piso_config JSONB;
CREATE TABLE IF NOT EXISTS antt_piso_coeficientes (
  tabela CHAR(1) NOT NULL,                     -- A lotação, B só o veículo, C e D alto desempenho
  tipo_carga VARCHAR(30) NOT NULL,
  eixos SMALLINT NOT NULL,
  ccd NUMERIC(10,4) NOT NULL,                  -- R$/km
  cc NUMERIC(12,2) NOT NULL,                   -- R$ por viagem (carga e descarga)
  PRIMARY KEY (tabela, tipo_carga, eixos)
);
CREATE TABLE IF NOT EXISTS antt_piso_historico (
  id SERIAL PRIMARY KEY,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  usuario_nome VARCHAR(150),
  resolucao VARCHAR(80),
  vigencia DATE,
  fator_retorno NUMERIC(6,3),
  coeficientes JSONB NOT NULL
);
ALTER TABLE acertos ADD COLUMN IF NOT EXISTS piso_tabela CHAR(1);
ALTER TABLE acertos ADD COLUMN IF NOT EXISTS piso_tipo_carga VARCHAR(30);
ALTER TABLE acertos ADD COLUMN IF NOT EXISTS piso_eixos SMALLINT;
ALTER TABLE acertos ADD COLUMN IF NOT EXISTS piso_km NUMERIC(9,1);
ALTER TABLE acertos ADD COLUMN IF NOT EXISTS piso_retorno_vazio BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE acertos ADD COLUMN IF NOT EXISTS piso_km_retorno NUMERIC(9,1);
ALTER TABLE acertos ADD COLUMN IF NOT EXISTS piso_origem VARCHAR(80);
ALTER TABLE acertos ADD COLUMN IF NOT EXISTS piso_destino VARCHAR(80);
ALTER TABLE acertos ADD COLUMN IF NOT EXISTS piso_valor NUMERIC(14,2);
ALTER TABLE acertos ADD COLUMN IF NOT EXISTS piso_ccd NUMERIC(10,4);
ALTER TABLE acertos ADD COLUMN IF NOT EXISTS piso_cc NUMERIC(12,2);
ALTER TABLE acertos ADD COLUMN IF NOT EXISTS piso_resolucao VARCHAR(80);

-- Gerenciamento de risco (GR): consulta e liberação de motorista e veículo, regras da apólice e
-- solicitação de monitoramento (SM) da viagem, pela gerenciadora (Buonny, Telerisco, Opentech, Tecnorisk ou simulador).
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS gr_config JSONB;
ALTER TABLE veiculos ADD COLUMN IF NOT EXISTS rastreador_tecnologia VARCHAR(40);
ALTER TABLE veiculos ADD COLUMN IF NOT EXISTS rastreador_id VARCHAR(40);
CREATE TABLE IF NOT EXISTS gr_consultas (
  id SERIAL PRIMARY KEY,
  tipo VARCHAR(10) NOT NULL,                  -- motorista | veiculo
  chave VARCHAR(14) NOT NULL,                 -- CPF do motorista ou placa
  nome VARCHAR(150),
  provedor VARCHAR(20) NOT NULL,
  simulado BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(12) NOT NULL,                -- liberado | negado | pendente
  protocolo VARCHAR(40), motivo VARCHAR(300), validade DATE,
  usuario_nome VARCHAR(150),
  consultado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_gr_consultas_chave ON gr_consultas (tipo, chave, consultado_em DESC);
CREATE TABLE IF NOT EXISTS gr_sm (
  id SERIAL PRIMARY KEY,
  mdfe_id INTEGER NOT NULL REFERENCES mdfes(id),
  provedor VARCHAR(20) NOT NULL,
  simulado BOOLEAN NOT NULL DEFAULT FALSE,
  numero VARCHAR(40),
  status VARCHAR(12) NOT NULL,                -- enviada | cancelada
  viagem JSONB NOT NULL,
  motivo_cancelamento VARCHAR(200), cancelada_em TIMESTAMPTZ,
  usuario_nome VARCHAR(150),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_gr_sm_mdfe ON gr_sm (mdfe_id);

-- PIX com baixa automática pela API Pix do banco (padrão Bacen): cobrança dinâmica por fatura.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS pix_api_config JSONB;
CREATE TABLE IF NOT EXISTS pix_cobrancas (
  id SERIAL PRIMARY KEY,
  fatura_id INTEGER NOT NULL REFERENCES faturas_transporte(id),
  txid VARCHAR(35) NOT NULL UNIQUE,
  tipo VARCHAR(4) NOT NULL,                    -- cobv (com vencimento) | cob (imediata)
  provedor VARCHAR(12) NOT NULL,               -- api | simulador
  valor NUMERIC(14,2) NOT NULL,
  vencimento DATE,
  status VARCHAR(12) NOT NULL,                 -- ativa | concluida | removida
  copia_e_cola TEXT, location VARCHAR(300),
  e2e VARCHAR(40), valor_pago NUMERIC(14,2), erro VARCHAR(300),
  criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), concluida_em TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_pix_cobrancas_fatura ON pix_cobrancas (fatura_id, status);
-- Pagamentos de mentira do simulador (aparecem como PIX recebidos).
CREATE TABLE IF NOT EXISTS pix_sim_pagamentos (
  id SERIAL PRIMARY KEY, txid VARCHAR(35) NOT NULL, valor NUMERIC(14,2) NOT NULL, e2e VARCHAR(40) NOT NULL, horario TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Agendamento de entrega com o destinatário (data, janela, senha da doca).
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS exige_agendamento BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS agendamento_instrucoes TEXT;
CREATE TABLE IF NOT EXISTS cte_agendamentos (
  id SERIAL PRIMARY KEY,
  cte_id INTEGER NOT NULL REFERENCES ctes_emitidos(id) ON DELETE CASCADE,
  data DATE NOT NULL,
  hora_de TIME, hora_ate TIME,
  senha VARCHAR(60), doca VARCHAR(40), contato VARCHAR(120), observacao TEXT,
  status VARCHAR(12) NOT NULL DEFAULT 'ativo',  -- ativo | substituido | cancelado
  motivo_cancelamento VARCHAR(200),
  ocorrencia_id INTEGER REFERENCES cte_ocorrencias(id) ON DELETE SET NULL,
  usuario_nome VARCHAR(150),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cte_agendamentos_cte ON cte_agendamentos (cte_id, criado_em);
CREATE UNIQUE INDEX IF NOT EXISTS uq_cte_agendamentos_ativo ON cte_agendamentos (cte_id) WHERE status = 'ativo';

-- Notas de entrada (compras): NF-e e CT-e tomados, com o crédito de ICMS e as contas a pagar.
CREATE TABLE IF NOT EXISTS notas_entrada (
  id SERIAL PRIMARY KEY,
  modelo VARCHAR(2) NOT NULL,                  -- 55 (NF-e), 57 (CT-e), 01 (nota em papel / sem XML)
  chave VARCHAR(44) UNIQUE,
  serie VARCHAR(5), numero VARCHAR(15),
  emissao DATE NOT NULL, entrada DATE NOT NULL,
  emitente_doc VARCHAR(20), emitente_nome VARCHAR(200), emitente_uf CHAR(2), emitente_ie VARCHAR(30),
  natureza VARCHAR(120),
  valor_total NUMERIC(14,2) NOT NULL, valor_produtos NUMERIC(14,2), base_icms NUMERIC(14,2) NOT NULL DEFAULT 0, icms NUMERIC(14,2) NOT NULL DEFAULT 0,
  icms_st NUMERIC(14,2) NOT NULL DEFAULT 0, ipi NUMERIC(14,2) NOT NULL DEFAULT 0,
  credito_icms NUMERIC(14,2) NOT NULL DEFAULT 0,   -- o que a empresa aproveita (0 = sem crédito)
  categoria VARCHAR(20) NOT NULL DEFAULT 'outros',
  itens JSONB NOT NULL DEFAULT '[]',
  duplicatas JSONB NOT NULL DEFAULT '[]',
  xml TEXT,
  status VARCHAR(10) NOT NULL DEFAULT 'lancada',    -- lancada | cancelada
  motivo_cancelamento VARCHAR(200), cancelada_em TIMESTAMPTZ,
  observacao TEXT,
  usuario_nome VARCHAR(150),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notas_entrada_data ON notas_entrada (entrada, status);
ALTER TABLE contas_pagar ADD COLUMN IF NOT EXISTS nota_entrada_id INTEGER REFERENCES notas_entrada(id) ON DELETE SET NULL;

-- NF-e emitidas contra o CNPJ da empresa (Distribuição DF-e do Ambiente Nacional) e a manifestação do destinatário.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS dfe_config JSONB;     -- { ativo, ciencia_automatica }
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS dfe_estado JSONB;     -- { ult_nsu, max_nsu, ultima_consulta, proxima_consulta, ultimo_cstat, ultimo_motivo }
CREATE TABLE IF NOT EXISTS dfe_recebidos (
  id SERIAL PRIMARY KEY,
  chave VARCHAR(44) NOT NULL UNIQUE,
  nsu BIGINT,
  papel VARCHAR(12) NOT NULL DEFAULT 'destinatario',  -- destinatario | terceiro (transportador, autorizado no XML)
  emitente_doc VARCHAR(20), emitente_nome VARCHAR(200), emitente_ie VARCHAR(30),
  emissao TIMESTAMPTZ, valor NUMERIC(14,2), tp_nf SMALLINT,
  situacao_nfe SMALLINT NOT NULL DEFAULT 1,           -- 1 autorizada, 2 denegada, 3 cancelada
  protocolo VARCHAR(20),
  xml TEXT,                                           -- procNFe completo (depois da ciência)
  manifestacao VARCHAR(14) NOT NULL DEFAULT 'pendente', -- pendente | ciencia | confirmada | desconhecida | nao_realizada
  manifestada_em TIMESTAMPTZ, manifestacao_protocolo VARCHAR(20), manifestacao_erro VARCHAR(300), justificativa VARCHAR(255),
  ignorada BOOLEAN NOT NULL DEFAULT FALSE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_dfe_recebidos_emissao ON dfe_recebidos (emissao DESC);
ALTER TABLE dfe_recebidos ADD COLUMN IF NOT EXISTS cte_motivo VARCHAR(200);   -- por que a NF-e de carga não virou CT-e (outra transportadora, sem frete...)

-- ===== Frota completa: documentos com vencimento, pneus e jornada do motorista =====
CREATE TABLE IF NOT EXISTS frota_documentos (
  id SERIAL PRIMARY KEY,
  dono_tipo VARCHAR(10) NOT NULL,              -- veiculo | motorista
  dono_id INTEGER NOT NULL,
  tipo VARCHAR(20) NOT NULL,                   -- ver src/frotaDocumentos.js (TIPOS)
  numero VARCHAR(60), emissao DATE, validade DATE,
  aviso_dias INTEGER NOT NULL DEFAULT 30,
  observacao VARCHAR(300),
  arquivo VARCHAR(200),
  atualizado_por VARCHAR(150), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_frota_documentos ON frota_documentos (dono_tipo, dono_id, tipo);
-- A validade da CNH que já estava no cadastro do motorista vira documento.
INSERT INTO frota_documentos (dono_tipo, dono_id, tipo, numero, validade, atualizado_por)
  SELECT 'motorista', m.id, 'cnh', m.cnh, m.cnh_validade, 'cadastro do motorista' FROM motoristas m
   WHERE m.cnh_validade IS NOT NULL ON CONFLICT DO NOTHING;

ALTER TABLE veiculos ADD COLUMN IF NOT EXISTS eixos SMALLINT;   -- para o mapa de pneus (padrão: 3 na tração, 3 no reboque)
CREATE TABLE IF NOT EXISTS pneus (
  id SERIAL PRIMARY KEY,
  numero_fogo VARCHAR(20) NOT NULL UNIQUE,
  marca VARCHAR(60), modelo VARCHAR(60), medida VARCHAR(30), dot VARCHAR(10),
  vida SMALLINT NOT NULL DEFAULT 0,            -- 0 = novo; 1, 2... = recapagens
  valor_compra NUMERIC(12,2), data_compra DATE, fornecedor VARCHAR(150),
  status VARCHAR(10) NOT NULL DEFAULT 'estoque',  -- estoque | montado | recapagem | sucata
  veiculo_id INTEGER REFERENCES veiculos(id) ON DELETE SET NULL, posicao VARCHAR(8),
  km_montagem INTEGER,                         -- km do veículo quando foi montado na posição atual
  km_acumulado INTEGER NOT NULL DEFAULT 0,     -- km rodados nas montagens anteriores
  sulco_mm NUMERIC(4,1), sulco_em DATE,
  custo_recapagens NUMERIC(12,2) NOT NULL DEFAULT 0,
  observacao VARCHAR(300), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_pneu_posicao ON pneus (veiculo_id, posicao) WHERE status = 'montado';
CREATE TABLE IF NOT EXISTS pneu_movimentos (
  id SERIAL PRIMARY KEY,
  pneu_id INTEGER NOT NULL REFERENCES pneus(id) ON DELETE CASCADE,
  data DATE NOT NULL, tipo VARCHAR(12) NOT NULL,  -- cadastro, montagem, desmontagem, recapagem, retorno, sucata, medicao
  veiculo_id INTEGER REFERENCES veiculos(id) ON DELETE SET NULL, posicao VARCHAR(8),
  km_veiculo INTEGER, km_rodados INTEGER, sulco_mm NUMERIC(4,1), valor NUMERIC(12,2), fornecedor VARCHAR(150),
  observacao VARCHAR(300), usuario_nome VARCHAR(150), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pneu_mov ON pneu_movimentos (pneu_id, data, id);

CREATE TABLE IF NOT EXISTS jornadas (
  id SERIAL PRIMARY KEY,
  motorista_id INTEGER REFERENCES motoristas(id) ON DELETE SET NULL,
  motorista_nome VARCHAR(120) NOT NULL, motorista_cpf VARCHAR(11),
  inicio TIMESTAMPTZ NOT NULL, fim TIMESTAMPTZ,
  status VARCHAR(8) NOT NULL DEFAULT 'aberta',    -- aberta | fechada
  romaneio_id INTEGER, placa VARCHAR(10),
  observacao VARCHAR(300), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_jornadas_mot ON jornadas (motorista_cpf, inicio);
CREATE UNIQUE INDEX IF NOT EXISTS uq_jornada_aberta ON jornadas (COALESCE(motorista_cpf, motorista_nome)) WHERE status = 'aberta';
CREATE TABLE IF NOT EXISTS jornada_eventos (
  id SERIAL PRIMARY KEY,
  jornada_id INTEGER NOT NULL REFERENCES jornadas(id) ON DELETE CASCADE,
  tipo VARCHAR(10) NOT NULL,                   -- trabalho, direcao, pausa, refeicao, espera, fim
  em TIMESTAMPTZ NOT NULL,
  latitude NUMERIC(10,7), longitude NUMERIC(10,7),
  origem VARCHAR(10) NOT NULL DEFAULT 'app',   -- app | sistema
  usuario_nome VARCHAR(150), observacao VARCHAR(300)
);
CREATE INDEX IF NOT EXISTS idx_jornada_eventos ON jornada_eventos (jornada_id, em);

-- Cobrança de serviços extras: reentrega, devolução, estadia, armazenagem e descarga.
CREATE TABLE IF NOT EXISTS servicos_extras_regras (
  id SERIAL PRIMARY KEY,
  cliente_doc VARCHAR(20),                    -- NULL = preço padrão da empresa
  cliente_nome VARCHAR(200),
  servico VARCHAR(12) NOT NULL,               -- reentrega | devolucao | estadia | armazenagem | descarga
  modo VARCHAR(20) NOT NULL,                  -- percentual (do frete) | fixo | por_hora | por_dia | mercadoria_dia (% da mercadoria por dia)
  valor NUMERIC(12,4) NOT NULL DEFAULT 0,
  minimo NUMERIC(12,2) NOT NULL DEFAULT 0,
  franquia NUMERIC(8,2) NOT NULL DEFAULT 0,   -- horas (estadia) ou dias (armazenagem) sem cobrança
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_servicos_extras_regras ON servicos_extras_regras (COALESCE(cliente_doc, ''), servico);
CREATE TABLE IF NOT EXISTS cobrancas_extras (
  id SERIAL PRIMARY KEY,
  cte_id INTEGER NOT NULL REFERENCES ctes_emitidos(id) ON DELETE CASCADE,
  servico VARCHAR(12) NOT NULL,
  origem VARCHAR(10) NOT NULL DEFAULT 'manual',   -- ocorrencia | app | manual
  ocorrencia_id INTEGER UNIQUE REFERENCES cte_ocorrencias(id) ON DELETE SET NULL,
  quantidade NUMERIC(10,2),                    -- horas (estadia) ou dias (armazenagem)
  valor_calculado NUMERIC(12,2) NOT NULL DEFAULT 0,
  valor NUMERIC(12,2) NOT NULL DEFAULT 0,
  status VARCHAR(10) NOT NULL DEFAULT 'pendente', -- pendente | aprovada | cobrada | cancelada
  documento_tipo VARCHAR(5), documento_id INTEGER,   -- cte (complementar) | nfse
  descricao VARCHAR(300), motivo_cancelamento VARCHAR(200),
  criado_por VARCHAR(150), aprovado_por VARCHAR(150),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cobrancas_extras ON cobrancas_extras (status, cte_id);
ALTER TABLE romaneio_itens ADD COLUMN IF NOT EXISTS chegada_em TIMESTAMPTZ;   -- "cheguei no cliente" no app (estadia)

-- Parceiros (agentes / transportadoras de redespacho) e a conta-corrente com cada um.
CREATE TABLE IF NOT EXISTS parceiros (
  id SERIAL PRIMARY KEY,
  documento VARCHAR(20) NOT NULL UNIQUE,
  nome VARCHAR(200) NOT NULL, fantasia VARCHAR(120), rntrc VARCHAR(20),
  contato_nome VARCHAR(120), telefone VARCHAR(30), email VARCHAR(250), pix VARCHAR(120),
  ufs TEXT[] NOT NULL DEFAULT '{}',            -- estados inteiros que atende
  cidades TEXT[] NOT NULL DEFAULT '{}',        -- "CIDADE/UF" (maiúsculas, sem acento)
  custo_percentual NUMERIC(6,2) NOT NULL DEFAULT 0, custo_kg NUMERIC(10,4) NOT NULL DEFAULT 0,
  custo_fixo NUMERIC(12,2) NOT NULL DEFAULT 0, custo_minimo NUMERIC(12,2) NOT NULL DEFAULT 0,
  prazo_dias INTEGER NOT NULL DEFAULT 0,
  observacao TEXT, ativo BOOLEAN NOT NULL DEFAULT TRUE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE romaneios ADD COLUMN IF NOT EXISTS parceiro_id INTEGER REFERENCES parceiros(id);
CREATE TABLE IF NOT EXISTS parceiro_acertos (
  id SERIAL PRIMARY KEY,
  parceiro_id INTEGER NOT NULL REFERENCES parceiros(id),
  ate DATE NOT NULL, saldo NUMERIC(14,2) NOT NULL,
  conta_pagar_id INTEGER REFERENCES contas_pagar(id) ON DELETE SET NULL,
  usuario_nome VARCHAR(150), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- valor > 0: a empresa deve ao parceiro; < 0: o parceiro deve à empresa.
CREATE TABLE IF NOT EXISTS parceiro_lancamentos (
  id SERIAL PRIMARY KEY,
  parceiro_id INTEGER NOT NULL REFERENCES parceiros(id),
  data DATE NOT NULL, tipo VARCHAR(16) NOT NULL,   -- custo | frete_recebido | pagamento | recebimento | ajuste
  valor NUMERIC(14,2) NOT NULL,
  cte_id INTEGER REFERENCES ctes_emitidos(id) ON DELETE SET NULL, romaneio_id INTEGER REFERENCES romaneios(id) ON DELETE SET NULL,
  descricao VARCHAR(300),
  status VARCHAR(10) NOT NULL DEFAULT 'aberto',   -- aberto | acertado (no acerto ou pela nota do parceiro)
  acerto_id INTEGER REFERENCES parceiro_acertos(id) ON DELETE SET NULL,
  nota_entrada_id INTEGER REFERENCES notas_entrada(id) ON DELETE SET NULL,
  usuario_nome VARCHAR(150), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_parceiro_lanc ON parceiro_lancamentos (parceiro_id, status, data);
CREATE INDEX IF NOT EXISTS idx_parceiro_lanc_cte ON parceiro_lancamentos (cte_id);

-- SAC com protocolo: chamados do cliente (portal, e-mail, WhatsApp, telefone) com prazo e histórico.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS sac_config JSONB;
CREATE TABLE IF NOT EXISTS sac_chamados (
  id SERIAL PRIMARY KEY,
  protocolo VARCHAR(20) NOT NULL UNIQUE,         -- AAAAMMDD-NNNN
  origem VARCHAR(10) NOT NULL DEFAULT 'interno', -- portal | email | whatsapp | telefone | interno
  assunto VARCHAR(16) NOT NULL DEFAULT 'outros',
  prioridade VARCHAR(8) NOT NULL DEFAULT 'normal',  -- baixa | normal | alta | urgente
  status VARCHAR(12) NOT NULL DEFAULT 'aberto',     -- aberto | em_andamento | aguardando | resolvido | cancelado
  titulo VARCHAR(200) NOT NULL,
  cliente_doc VARCHAR(20), cliente_nome VARCHAR(200),
  contato_nome VARCHAR(120), contato_email VARCHAR(250), contato_fone VARCHAR(30),
  cte_id INTEGER REFERENCES ctes_emitidos(id) ON DELETE SET NULL, nf VARCHAR(20),
  responsavel_id INTEGER, responsavel_nome VARCHAR(150),
  portal_acesso_id INTEGER,
  prazo_resposta TIMESTAMPTZ, prazo_solucao TIMESTAMPTZ,
  respondido_em TIMESTAMPTZ, resolvido_em TIMESTAMPTZ,
  avaliacao SMALLINT, avaliacao_comentario VARCHAR(500),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sac_status ON sac_chamados (status, prazo_solucao);
CREATE INDEX IF NOT EXISTS idx_sac_cliente ON sac_chamados (cliente_doc);
CREATE TABLE IF NOT EXISTS sac_mensagens (
  id SERIAL PRIMARY KEY,
  chamado_id INTEGER NOT NULL REFERENCES sac_chamados(id) ON DELETE CASCADE,
  autor VARCHAR(8) NOT NULL,                     -- cliente | equipe | sistema
  autor_nome VARCHAR(150),
  texto TEXT NOT NULL,
  interna BOOLEAN NOT NULL DEFAULT FALSE,        -- nota interna: o cliente não vê
  canal VARCHAR(10),                             -- por onde chegou / foi avisado
  enviado VARCHAR(200),                          -- resultado do aviso ao cliente
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sac_msg ON sac_mensagens (chamado_id, criado_em);

-- Controle de paletes (vale-palete): troca na coleta e na entrega, saldo por cliente/parceiro,
-- vale-palete para o que não voltou, devolução e cobrança por nota de débito.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS paletes_config JSONB;
CREATE TABLE IF NOT EXISTS vales_palete (
  id SERIAL PRIMARY KEY,
  numero INTEGER NOT NULL UNIQUE,
  emissao DATE NOT NULL, vencimento DATE NOT NULL,
  parte_doc VARCHAR(14), parte_nome VARCHAR(200) NOT NULL,
  tipo_palete VARCHAR(12) NOT NULL,
  quantidade INTEGER NOT NULL CHECK (quantidade > 0),
  devolvidos INTEGER NOT NULL DEFAULT 0, cobrados INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(10) NOT NULL DEFAULT 'aberto',   -- aberto | devolvido | cobrado | cancelado
  cte_id INTEGER REFERENCES ctes_emitidos(id) ON DELETE SET NULL, romaneio_id INTEGER REFERENCES romaneios(id) ON DELETE SET NULL,
  ocorrencia_id INTEGER REFERENCES cte_ocorrencias(id) ON DELETE SET NULL,
  recebedor_nome VARCHAR(150), recebedor_documento VARCHAR(30), observacao VARCHAR(500),
  motivo_cancelamento VARCHAR(250), usuario_nome VARCHAR(150), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_vales_palete_parte ON vales_palete (parte_doc, tipo_palete, status);
-- Nota de débito: cobrança que não é frete (paletes não devolvidos); entra na fatura como os CT-e.
CREATE TABLE IF NOT EXISTS notas_debito (
  id SERIAL PRIMARY KEY,
  numero INTEGER NOT NULL UNIQUE,
  emissao DATE NOT NULL,
  tomador_doc VARCHAR(14) NOT NULL, tomador_nome VARCHAR(200), tomador_email VARCHAR(250),
  descricao TEXT NOT NULL, valor NUMERIC(14,2) NOT NULL CHECK (valor > 0),
  origem VARCHAR(12) NOT NULL DEFAULT 'palete',
  status VARCHAR(10) NOT NULL DEFAULT 'emitida',  -- emitida | cancelada
  fatura_id INTEGER REFERENCES faturas_transporte(id) ON DELETE SET NULL,
  motivo_cancelamento VARCHAR(250), criado_por_nome VARCHAR(150), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notas_debito_fatura ON notas_debito (fatura_id);
-- sentido: saida = paletes saíram da empresa para a parte (a parte passa a dever);
--          entrada = paletes vieram da parte (devolução, ou os paletes carregados que ela entregou).
CREATE TABLE IF NOT EXISTS paletes_movimentos (
  id SERIAL PRIMARY KEY,
  data DATE NOT NULL,
  parte_doc VARCHAR(14), parte_nome VARCHAR(200) NOT NULL,
  tipo_palete VARCHAR(12) NOT NULL,
  sentido VARCHAR(8) NOT NULL,
  quantidade INTEGER NOT NULL CHECK (quantidade > 0),
  origem VARCHAR(12) NOT NULL,                   -- entrega | coleta | devolucao | envio | ajuste | cobranca
  cte_id INTEGER REFERENCES ctes_emitidos(id) ON DELETE SET NULL,
  coleta_id INTEGER REFERENCES coletas(id) ON DELETE SET NULL,
  romaneio_id INTEGER REFERENCES romaneios(id) ON DELETE SET NULL,
  ocorrencia_id INTEGER REFERENCES cte_ocorrencias(id) ON DELETE SET NULL,
  vale_id INTEGER REFERENCES vales_palete(id) ON DELETE SET NULL,
  nota_debito_id INTEGER REFERENCES notas_debito(id) ON DELETE SET NULL,
  aplicado JSONB,                                -- entrada que baixou vales: [{ vale_id, qtd }]
  observacao VARCHAR(500), usuario_nome VARCHAR(150), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_paletes_mov_parte ON paletes_movimentos (parte_doc, tipo_palete, data);
CREATE INDEX IF NOT EXISTS idx_paletes_mov_cte ON paletes_movimentos (cte_id);

-- Monitoramento de veículos: posições enviadas pelo app do motorista durante a rota
-- (romaneio em rota), previsão de chegada em cada entrega e alertas (parado, sem sinal, fora da rota).
CREATE TABLE IF NOT EXISTS veiculo_posicoes (
  id BIGSERIAL PRIMARY KEY,
  romaneio_id INTEGER REFERENCES romaneios(id) ON DELETE CASCADE,
  placa VARCHAR(10), motorista_nome VARCHAR(120),
  lat NUMERIC(9,6) NOT NULL, lon NUMERIC(9,6) NOT NULL,
  velocidade NUMERIC(5,1),                       -- km/h (do GPS do celular)
  precisao INTEGER,                              -- metros
  origem VARCHAR(10) NOT NULL DEFAULT 'app',
  registrado_em TIMESTAMPTZ NOT NULL, recebido_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_veiculo_posicoes_rom ON veiculo_posicoes (romaneio_id, registrado_em);
CREATE INDEX IF NOT EXISTS idx_veiculo_posicoes_data ON veiculo_posicoes (registrado_em);
-- Paradas do romaneio já localizadas no mapa e o desenho da rota (para o "fora da rota").
ALTER TABLE romaneios ADD COLUMN IF NOT EXISTS rota_planejada JSONB;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS monitor_config JSONB;

-- Armazenagem (armazém geral): contrato por depositante, entrada de mercadoria (NF-e ou à mão),
-- saldo por produto/lote com endereço, saída com separação, pedido de saída pelo portal e cobrança mensal (NFS-e).
CREATE TABLE IF NOT EXISTS armazem_contratos (
  id SERIAL PRIMARY KEY,
  depositante_doc VARCHAR(14) NOT NULL UNIQUE, depositante_nome VARCHAR(200) NOT NULL,
  base VARCHAR(8) NOT NULL DEFAULT 'palete',       -- palete | m3 | ton | volume: a unidade da diária e das taxas
  preco_dia NUMERIC(12,4) NOT NULL DEFAULT 0,      -- R$ por unidade-base por dia
  taxa_entrada NUMERIC(12,4) NOT NULL DEFAULT 0,   -- R$ por unidade-base recebida
  taxa_saida NUMERIC(12,4) NOT NULL DEFAULT 0,     -- R$ por unidade-base expedida
  ad_valorem NUMERIC(7,4) NOT NULL DEFAULT 0,      -- % ao mês sobre o valor médio armazenado (seguro)
  minimo_mes NUMERIC(12,2) NOT NULL DEFAULT 0,
  ativo BOOLEAN NOT NULL DEFAULT TRUE, observacao VARCHAR(500), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS armazem_movimentos (
  id SERIAL PRIMARY KEY,
  tipo VARCHAR(8) NOT NULL,                        -- entrada | saida | ajuste
  data TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  depositante_doc VARCHAR(14) NOT NULL, depositante_nome VARCHAR(200),
  nf_numero VARCHAR(20), nf_chave VARCHAR(44), destinatario VARCHAR(200),
  cte_id INTEGER REFERENCES ctes_emitidos(id) ON DELETE SET NULL,
  pedido_id INTEGER, observacao VARCHAR(500),
  status VARCHAR(10) NOT NULL DEFAULT 'confirmado', -- confirmado | cancelado
  motivo_cancelamento VARCHAR(250), usuario_nome VARCHAR(150), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_armazem_mov_dep ON armazem_movimentos (depositante_doc, data);
CREATE UNIQUE INDEX IF NOT EXISTS idx_armazem_mov_chave ON armazem_movimentos (nf_chave, tipo) WHERE status = 'confirmado' AND nf_chave IS NOT NULL;
CREATE TABLE IF NOT EXISTS armazem_lotes (
  id SERIAL PRIMARY KEY,
  entrada_id INTEGER NOT NULL REFERENCES armazem_movimentos(id),
  depositante_doc VARCHAR(14) NOT NULL,
  produto_codigo VARCHAR(60), descricao VARCHAR(250) NOT NULL, unidade VARCHAR(10), ncm VARCHAR(10),
  lote VARCHAR(40), validade DATE, endereco VARCHAR(40),
  quantidade NUMERIC(14,4) NOT NULL,               -- recebido
  peso_kg NUMERIC(14,3) NOT NULL DEFAULT 0, volume_m3 NUMERIC(12,4) NOT NULL DEFAULT 0, volumes NUMERIC(12,2) NOT NULL DEFAULT 0,
  paletes NUMERIC(10,2) NOT NULL DEFAULT 0, valor NUMERIC(14,2) NOT NULL DEFAULT 0,
  saldo NUMERIC(14,4) NOT NULL                     -- quantidade que ainda está no armazém
);
CREATE INDEX IF NOT EXISTS idx_armazem_lotes_dep ON armazem_lotes (depositante_doc, saldo);
-- Cada linha mexe num lote: na entrada, o que chegou; na saída/ajuste, o que saiu (as medidas proporcionais).
CREATE TABLE IF NOT EXISTS armazem_mov_itens (
  id SERIAL PRIMARY KEY,
  movimento_id INTEGER NOT NULL REFERENCES armazem_movimentos(id) ON DELETE CASCADE,
  lote_id INTEGER NOT NULL REFERENCES armazem_lotes(id),
  quantidade NUMERIC(14,4) NOT NULL, peso_kg NUMERIC(14,3) NOT NULL DEFAULT 0, volume_m3 NUMERIC(12,4) NOT NULL DEFAULT 0,
  volumes NUMERIC(12,2) NOT NULL DEFAULT 0, paletes NUMERIC(10,2) NOT NULL DEFAULT 0, valor NUMERIC(14,2) NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_armazem_itens_lote ON armazem_mov_itens (lote_id);
CREATE TABLE IF NOT EXISTS armazem_pedidos (
  id SERIAL PRIMARY KEY,
  depositante_doc VARCHAR(14) NOT NULL, depositante_nome VARCHAR(200),
  portal_usuario_id INTEGER, solicitante VARCHAR(150),
  itens JSONB NOT NULL,                            -- [{ lote_id, descricao, quantidade }]
  destinatario VARCHAR(200), nf_numero VARCHAR(20), observacao VARCHAR(1000),
  status VARCHAR(10) NOT NULL DEFAULT 'pendente',  -- pendente | atendido | cancelado
  movimento_id INTEGER REFERENCES armazem_movimentos(id) ON DELETE SET NULL, motivo VARCHAR(250),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS armazem_cobrancas (
  id SERIAL PRIMARY KEY,
  depositante_doc VARCHAR(14) NOT NULL, depositante_nome VARCHAR(200),
  competencia VARCHAR(7) NOT NULL,                 -- AAAA-MM
  memoria JSONB NOT NULL, valor NUMERIC(14,2) NOT NULL,
  nfse_id INTEGER, status VARCHAR(10) NOT NULL DEFAULT 'gerada',   -- gerada | cancelada
  usuario_nome VARCHAR(150), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_armazem_cobranca_mes ON armazem_cobrancas (depositante_doc, competencia) WHERE status = 'gerada';

-- GNRE: guia do ICMS do frete devido a outra UF (CT-e com ICMSOutraUF, CST 90), recolhida para a UF de início
-- da prestação antes de a carga sair. A guia é gerada no Portal GNRE; aqui ficam os pendentes, os dados para a guia,
-- a guia registrada (linha digitável e PDF) e a conta a pagar dela.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS gnre_config JSONB;
CREATE TABLE IF NOT EXISTS gnre_guias (
  id SERIAL PRIMARY KEY,
  uf_favorecida CHAR(2) NOT NULL,
  receita VARCHAR(6) NOT NULL DEFAULT '100030',
  valor NUMERIC(14,2) NOT NULL CHECK (valor > 0),
  vencimento DATE NOT NULL,
  referencia VARCHAR(7) NOT NULL,                 -- AAAA-MM
  numero_controle VARCHAR(30),
  codigo_barras VARCHAR(44), linha_digitavel VARCHAR(48),
  arquivo VARCHAR(200), comprovante VARCHAR(200),
  conta_pagar_id INTEGER REFERENCES contas_pagar(id) ON DELETE SET NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'gerada',   -- gerada | cancelada (paga = a conta a pagar foi paga)
  motivo_cancelamento VARCHAR(250), observacao VARCHAR(500), usuario_nome VARCHAR(150), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS gnre_guia_ctes (
  guia_id INTEGER NOT NULL REFERENCES gnre_guias(id) ON DELETE CASCADE,
  cte_id INTEGER NOT NULL REFERENCES ctes_emitidos(id),
  valor NUMERIC(14,2) NOT NULL,
  PRIMARY KEY (guia_id, cte_id)
);
CREATE INDEX IF NOT EXISTS idx_gnre_guia_ctes_cte ON gnre_guia_ctes (cte_id);

-- EDI dos parceiros (redespacho) no TMS: a fatura (DOCCOB) registrada vira o acerto do parceiro;
-- o número dela não entra duas vezes. O CONEMB do parceiro guarda o CT-e dele no custo do redespacho.
ALTER TABLE parceiro_acertos ADD COLUMN IF NOT EXISTS documento VARCHAR(40);
CREATE UNIQUE INDEX IF NOT EXISTS idx_parceiro_acertos_documento ON parceiro_acertos (parceiro_id, documento) WHERE documento IS NOT NULL;
ALTER TABLE parceiro_lancamentos ADD COLUMN IF NOT EXISTS cte_parceiro VARCHAR(60);

-- Gestão dos parceiros (transportadoras do redespacho): cadastro completo, tabela de frete
-- por região e faixa de peso (com o prazo), serviços, documentos com vencimento,
-- avaliações e bloqueio com histórico.
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS ie VARCHAR(30);
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS cep VARCHAR(10);
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS logradouro VARCHAR(200);
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS numero VARCHAR(20);
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS complemento VARCHAR(100);
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS bairro VARCHAR(120);
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS municipio VARCHAR(120);
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS uf CHAR(2);
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS contatos JSONB NOT NULL DEFAULT '[]';   -- [{ nome, funcao, telefone, email }]
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS banco VARCHAR(100);
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS agencia VARCHAR(20);
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS conta VARCHAR(30);
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS tipo_conta VARCHAR(20);
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS servicos TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS bloqueado BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS bloqueio_motivo VARCHAR(300);
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS bloqueado_em TIMESTAMPTZ;
ALTER TABLE parceiros ADD COLUMN IF NOT EXISTS bloqueado_por VARCHAR(150);
CREATE TABLE IF NOT EXISTS parceiro_tabela (
  id SERIAL PRIMARY KEY,
  parceiro_id INTEGER NOT NULL REFERENCES parceiros(id) ON DELETE CASCADE,
  uf CHAR(2) NOT NULL,
  cidade VARCHAR(140),                         -- "CIDADE/UF"; vazia = o estado todo
  peso_ate NUMERIC(12,2),                      -- faixa: até este peso (kg); vazia = qualquer peso
  custo_percentual NUMERIC(6,2) NOT NULL DEFAULT 0, custo_kg NUMERIC(10,4) NOT NULL DEFAULT 0,
  custo_fixo NUMERIC(12,2) NOT NULL DEFAULT 0, custo_minimo NUMERIC(12,2) NOT NULL DEFAULT 0,
  prazo_dias INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_parceiro_tabela ON parceiro_tabela (parceiro_id, uf);
CREATE TABLE IF NOT EXISTS parceiro_documentos (
  id SERIAL PRIMARY KEY,
  parceiro_id INTEGER NOT NULL REFERENCES parceiros(id) ON DELETE CASCADE,
  tipo VARCHAR(20) NOT NULL,                   -- ver src/parceiros.js (DOCUMENTOS)
  numero VARCHAR(60), validade DATE, aviso_dias INTEGER NOT NULL DEFAULT 30, observacao VARCHAR(300),
  atualizado_por VARCHAR(150), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_parceiro_documentos ON parceiro_documentos (parceiro_id, tipo);
CREATE TABLE IF NOT EXISTS parceiro_avaliacoes (
  id SERIAL PRIMARY KEY,
  parceiro_id INTEGER NOT NULL REFERENCES parceiros(id) ON DELETE CASCADE,
  cte_id INTEGER REFERENCES ctes_emitidos(id) ON DELETE SET NULL,
  nota SMALLINT NOT NULL CHECK (nota BETWEEN 1 AND 5),
  comentario VARCHAR(500), usuario_nome VARCHAR(150), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_parceiro_avaliacao_cte ON parceiro_avaliacoes (parceiro_id, cte_id) WHERE cte_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS parceiro_bloqueios (
  id SERIAL PRIMARY KEY,
  parceiro_id INTEGER NOT NULL REFERENCES parceiros(id) ON DELETE CASCADE,
  acao VARCHAR(10) NOT NULL,                   -- bloqueio | liberacao
  motivo VARCHAR(300), usuario_nome VARCHAR(150), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Data que o parceiro prometeu para a entrega (a maior entre a previsão do CT-e e o dia do repasse, + o prazo dele).
ALTER TABLE romaneio_itens ADD COLUMN IF NOT EXISTS prometido_parceiro DATE;

-- Pagamento da fatura da transportadora (embarcador): a fatura conferida vira "paga" e os CT-e dela
-- contam como fretes pagos nos indicadores.
ALTER TABLE faturas_frete ADD COLUMN IF NOT EXISTS pago_em DATE;
ALTER TABLE faturas_frete ADD COLUMN IF NOT EXISTS valor_pago NUMERIC(14,2);
ALTER TABLE faturas_frete ADD COLUMN IF NOT EXISTS pago_por VARCHAR(150);
ALTER TABLE faturas_frete ADD COLUMN IF NOT EXISTS pagamento_obs VARCHAR(300);

-- Gestão das faturas da transportadora (embarcador): situação da fatura, aprovação com alçada,
-- bloqueio por divergência, liberação para pagamento e o histórico de cada passo.
--   conferida → aprovada → liberada → paga;  bloqueada (divergência ou à mão) sai só com justificativa.
ALTER TABLE faturas_frete ADD COLUMN IF NOT EXISTS situacao VARCHAR(12);
ALTER TABLE faturas_frete ADD COLUMN IF NOT EXISTS bloqueio_motivo VARCHAR(500);
ALTER TABLE faturas_frete ADD COLUMN IF NOT EXISTS aprovado_por VARCHAR(150);
ALTER TABLE faturas_frete ADD COLUMN IF NOT EXISTS aprovado_em TIMESTAMPTZ;
ALTER TABLE faturas_frete ADD COLUMN IF NOT EXISTS liberado_por VARCHAR(150);
ALTER TABLE faturas_frete ADD COLUMN IF NOT EXISTS liberado_em TIMESTAMPTZ;
-- Faturas que já existiam: pagas continuam pagas; com ressalvas ficam bloqueadas até alguém justificar.
UPDATE faturas_frete SET situacao = CASE WHEN pago_em IS NOT NULL THEN 'paga' WHEN parecer = 'Conferida' THEN 'conferida' ELSE 'bloqueada' END,
       bloqueio_motivo = CASE WHEN pago_em IS NULL AND parecer <> 'Conferida' THEN 'Conferida com ressalvas (divergência na conferência)' END
 WHERE situacao IS NULL;
ALTER TABLE faturas_frete ALTER COLUMN situacao SET DEFAULT 'conferida';
CREATE TABLE IF NOT EXISTS faturas_frete_historico (
  id SERIAL PRIMARY KEY,
  fatura_id INTEGER NOT NULL REFERENCES faturas_frete(id) ON DELETE CASCADE,
  acao VARCHAR(20) NOT NULL,                   -- conferida | bloqueada | desbloqueada | aprovada | liberada | paga | pagamento_desfeito | vencimento
  situacao_antes VARCHAR(12), situacao_depois VARCHAR(12),
  detalhe VARCHAR(500), usuario_nome VARCHAR(150), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_faturas_frete_historico ON faturas_frete_historico (fatura_id, id);
-- Acima deste valor, só quem tem "Aprovar valores altos" aprova a fatura (vazio = sem alçada).
ALTER TABLE configuracao_auditoria ADD COLUMN IF NOT EXISTS limite_alcada_fatura NUMERIC(14,2);

-- Tratamento das ocorrências de problema (avaria, extravio, falta, recusa, não entregue):
-- situação até o encerramento, responsável, prazo, culpa, justificativa, solução e prejuízo;
-- várias fotos por ocorrência e o histórico de cada passo.
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS tratamento_status VARCHAR(12);    -- aberta | tratamento | aguardando | resolvida
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS responsavel_id INTEGER;
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS responsavel_nome VARCHAR(150);
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS prazo_tratamento DATE;
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS culpa VARCHAR(12);                -- cliente | empresa | motorista | parceiro | terceiros | indefinida
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS justificativa TEXT;
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS volumes_faltantes INTEGER;
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS solucao VARCHAR(20);
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS solucao_texto TEXT;
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS prejuizo NUMERIC(14,2);
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS resolvida_em TIMESTAMPTZ;
ALTER TABLE cte_ocorrencias ADD COLUMN IF NOT EXISTS resolvida_por VARCHAR(150);
CREATE INDEX IF NOT EXISTS idx_cte_ocorrencias_tratamento ON cte_ocorrencias (tratamento_status, prazo_tratamento) WHERE tratamento_status IS NOT NULL;
CREATE TABLE IF NOT EXISTS cte_ocorrencia_fotos (
  id SERIAL PRIMARY KEY,
  ocorrencia_id INTEGER NOT NULL REFERENCES cte_ocorrencias(id) ON DELETE CASCADE,
  arquivo VARCHAR(200) NOT NULL, legenda VARCHAR(150), usuario_nome VARCHAR(150), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cte_ocorrencia_fotos ON cte_ocorrencia_fotos (ocorrencia_id);
CREATE TABLE IF NOT EXISTS cte_ocorrencia_historico (
  id SERIAL PRIMARY KEY,
  ocorrencia_id INTEGER NOT NULL REFERENCES cte_ocorrencias(id) ON DELETE CASCADE,
  acao VARCHAR(20) NOT NULL, detalhe VARCHAR(600), usuario_nome VARCHAR(150), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cte_ocorrencia_historico ON cte_ocorrencia_historico (ocorrencia_id, id);
-- Ocorrências de problema que já existiam: entram no tratamento. CT-e já entregue ou devolvido: resolvida.
UPDATE cte_ocorrencias o SET
    tratamento_status = CASE WHEN c.situacao_entrega IN ('entregue', 'devolvido') THEN 'resolvida' ELSE 'aberta' END,
    solucao = CASE WHEN c.situacao_entrega = 'entregue' THEN 'reentregue' WHEN c.situacao_entrega = 'devolvido' THEN 'devolvido' END,
    resolvida_em = CASE WHEN c.situacao_entrega IN ('entregue', 'devolvido') THEN COALESCE(c.data_entrega, NOW()) END,
    resolvida_por = CASE WHEN c.situacao_entrega IN ('entregue', 'devolvido') THEN 'Sistema' END,
    prazo_tratamento = o.data_hora::date + 3, culpa = 'indefinida', justificativa = o.observacao
  FROM ctes_emitidos c WHERE c.id = o.cte_id AND o.tipo = 'problema' AND o.tratamento_status IS NULL;

-- NF-e × CT-e: um CT-e que leva várias notas. O CT-e fica no registro de uma delas;
-- as outras apontam para ele (cte_coberto_por), com o número do CT-e e a parte do frete
-- de cada nota (frete_rateado, pelo peso; sem peso, pelo valor da nota).
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_coberto_por INTEGER REFERENCES fretes(id) ON DELETE SET NULL;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS frete_rateado NUMERIC(14,2);
CREATE INDEX IF NOT EXISTS idx_fretes_cte_coberto_por ON fretes (cte_coberto_por) WHERE cte_coberto_por IS NOT NULL;
-- A entrega do CT-e vale para todas as notas dele.
CREATE OR REPLACE FUNCTION nf_entrega_notas_cobertas() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.data_entrega IS DISTINCT FROM OLD.data_entrega OR NEW.data_entrega_prevista IS DISTINCT FROM OLD.data_entrega_prevista THEN
    UPDATE fretes SET data_entrega = NEW.data_entrega, data_entrega_prevista = COALESCE(NEW.data_entrega_prevista, data_entrega_prevista), atualizado_em = NOW()
     WHERE cte_coberto_por = NEW.id AND (data_entrega IS DISTINCT FROM NEW.data_entrega OR data_entrega_prevista IS DISTINCT FROM COALESCE(NEW.data_entrega_prevista, data_entrega_prevista));
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_nf_entrega_notas_cobertas ON fretes;
CREATE TRIGGER trg_nf_entrega_notas_cobertas AFTER UPDATE OF data_entrega, data_entrega_prevista ON fretes
  FOR EACH ROW EXECUTE FUNCTION nf_entrega_notas_cobertas();
-- Inconsistência NF-e × CT-e que alguém conferiu e aceitou (com o motivo): sai da lista.
CREATE TABLE IF NOT EXISTS nfe_cte_aceites (
  id SERIAL PRIMARY KEY,
  frete_id INTEGER NOT NULL REFERENCES fretes(id) ON DELETE CASCADE,
  codigo VARCHAR(30) NOT NULL, motivo VARCHAR(500) NOT NULL, usuario_nome VARCHAR(150), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (frete_id, codigo)
);
-- CT-e desligado de uma nota por alguém: não volta a cobrir essa nota sozinho.
CREATE TABLE IF NOT EXISTS nfe_cte_desvinculos (
  frete_id INTEGER NOT NULL REFERENCES fretes(id) ON DELETE CASCADE,
  chave_cte VARCHAR(44) NOT NULL, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (frete_id, chave_cte)
);

-- Gestão de NF-e (embarcador): os dados da nota que o frete não usava, lidos do XML guardado.
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS nf_serie VARCHAR(5);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS emitente_nome VARCHAR(200);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS emitente_cnpj VARCHAR(20);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS valor_produtos NUMERIC(14,2);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS peso_bruto NUMERIC(14,3);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS peso_liquido NUMERIC(14,3);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS data_saida TIMESTAMP;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS entrega_endereco JSONB;      -- { logradouro, numero, complemento, bairro, cidade, uf, cep, local_diferente }
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS nf_denegada BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS nf_dados_em TIMESTAMPTZ;      -- quando os dados acima foram lidos do XML
CREATE INDEX IF NOT EXISTS idx_fretes_emitente ON fretes (emitente_cnpj) WHERE emitente_cnpj IS NOT NULL;

-- Gestão de CT-e recebidos (embarcador): os dados do CT-e que o frete não usava, lidos do XML guardado.
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_serie VARCHAR(5);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_remetente_nome VARCHAR(200);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_remetente_doc VARCHAR(20);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_destinatario_nome VARCHAR(200);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_destinatario_doc VARCHAR(20);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_cidade_inicio VARCHAR(100);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_cidade_fim VARCHAR(100);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_modal VARCHAR(2);          -- 01 rodoviário, 02 aéreo, 03 aquaviário, 04 ferroviário, 05 dutoviário, 06 multimodal
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_cfop VARCHAR(4);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_icms_cst VARCHAR(10);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_icms_base NUMERIC(14,2);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_icms_aliquota NUMERIC(6,2);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_icms_valor NUMERIC(14,2);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_protocolo VARCHAR(20);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS cte_dados_em TIMESTAMPTZ;      -- quando os dados acima foram lidos do XML
CREATE INDEX IF NOT EXISTS idx_fretes_cte_pendente ON fretes (id) WHERE xml_cte_original IS NOT NULL AND cte_dados_em IS NULL;
-- XML do CT-e trocado (outro CT-e na mesma nota): lê de novo.
CREATE OR REPLACE FUNCTION fretes_cte_reler() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.xml_cte_original IS DISTINCT FROM OLD.xml_cte_original THEN NEW.cte_dados_em := NULL; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_fretes_cte_reler ON fretes;
CREATE TRIGGER trg_fretes_cte_reler BEFORE UPDATE OF xml_cte_original ON fretes FOR EACH ROW EXECUTE FUNCTION fretes_cte_reler();
-- Eventos dos documentos (Carta de Correção, Cancelamento, Comprovante de Entrega...): o XML de cada um, guardado.
CREATE TABLE IF NOT EXISTS documento_eventos (
  id SERIAL PRIMARY KEY,
  chave VARCHAR(44) NOT NULL,                  -- chave do CT-e ou NF-e a que o evento se refere
  tipo_documento VARCHAR(3) NOT NULL,          -- cte | nfe
  tp_evento VARCHAR(6), descricao VARCHAR(120), detalhe TEXT, protocolo VARCHAR(30), dh_evento DATE,
  xml TEXT NOT NULL, hash VARCHAR(64) NOT NULL,
  usuario_nome VARCHAR(150), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (chave, hash)
);
CREATE INDEX IF NOT EXISTS idx_documento_eventos_chave ON documento_eventos (chave);

-- Segurança: perfis de acesso com nome (aplicam as permissões de uma vez), módulos bloqueados e filiais do usuário.
CREATE TABLE IF NOT EXISTS perfis_acesso (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(80) NOT NULL UNIQUE,
  descricao VARCHAR(300),
  permissoes JSONB NOT NULL DEFAULT '{}'::jsonb,          -- { "pode_emitir_cte": true, ... }
  modulos_bloqueados TEXT[] NOT NULL DEFAULT '{}',
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS perfil_acesso_id INTEGER REFERENCES perfis_acesso(id) ON DELETE SET NULL;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS modulos_bloqueados TEXT[] NOT NULL DEFAULT '{}';   -- módulos da transportadora que o usuário NÃO usa
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS unidades_permitidas INTEGER[] NOT NULL DEFAULT '{}'; -- filiais que ele enxerga (vazio = todas)

-- Segurança das contas (src/segurancaContas.js): sessões revogáveis, política de senha, bloqueio, esqueci a senha e 2FA por aplicativo.
CREATE TABLE IF NOT EXISTS sessoes (
  id UUID PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), ultimo_uso TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ip VARCHAR(60), aparelho VARCHAR(120), encerrada_em TIMESTAMPTZ, motivo VARCHAR(60)
);
CREATE INDEX IF NOT EXISTS idx_sessoes_usuario ON sessoes (usuario_id) WHERE encerrada_em IS NULL;
CREATE TABLE IF NOT EXISTS senha_redefinicoes (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  hash VARCHAR(64) NOT NULL, tentativas INTEGER NOT NULL DEFAULT 0,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), expira_em TIMESTAMPTZ NOT NULL, usado_em TIMESTAMPTZ
);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS sessoes_invalidadas_em TIMESTAMPTZ;   -- tokens emitidos antes disto não valem
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS tentativas_falhas INTEGER NOT NULL DEFAULT 0;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS bloqueado_ate TIMESTAMPTZ;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS senha_alterada_em TIMESTAMPTZ;
UPDATE usuarios SET senha_alterada_em = COALESCE(criado_em, NOW()) WHERE senha_alterada_em IS NULL;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS totp_ativo BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS totp_segredo TEXT;          -- criptografado
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS totp_pendente TEXT;         -- enquanto a pessoa ainda não confirmou o primeiro código
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS totp_ultimo_passo BIGINT;   -- o mesmo código não entra duas vezes
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS totp_recuperacao TEXT[];    -- hashes dos códigos de recuperação
ALTER TABLE configuracao_seguranca ADD COLUMN IF NOT EXISTS senha_min INTEGER NOT NULL DEFAULT 8;
ALTER TABLE configuracao_seguranca ADD COLUMN IF NOT EXISTS senha_variedade BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE configuracao_seguranca ADD COLUMN IF NOT EXISTS bloqueio_tentativas INTEGER NOT NULL DEFAULT 5;   -- 0 = não bloqueia
ALTER TABLE configuracao_seguranca ADD COLUMN IF NOT EXISTS bloqueio_minutos INTEGER NOT NULL DEFAULT 15;
ALTER TABLE configuracao_seguranca ADD COLUMN IF NOT EXISTS senha_validade_dias INTEGER NOT NULL DEFAULT 0;   -- 0 = não vence
ALTER TABLE configuracao_seguranca ADD COLUMN IF NOT EXISTS exigir_2fa VARCHAR(10) NOT NULL DEFAULT 'nao';    -- nao | admins | todos

-- Histórico de alterações campo a campo (antes → depois, quem e quando), só das mudanças feitas por pessoas:
-- o sistema passa o usuário em app.usuario (src/db.js); sem ele (rotinas automáticas), nada é anotado.
CREATE TABLE IF NOT EXISTS alteracoes (
  id BIGSERIAL PRIMARY KEY,
  tabela VARCHAR(40) NOT NULL, registro_id VARCHAR(40), operacao VARCHAR(10) NOT NULL,   -- criou | alterou | excluiu
  campo VARCHAR(60), antes TEXT, depois TEXT,
  usuario_id INTEGER, usuario_nome VARCHAR(150), quando TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_alteracoes_registro ON alteracoes (tabela, registro_id, quando DESC);
CREATE INDEX IF NOT EXISTS idx_alteracoes_quando ON alteracoes (quando DESC);
CREATE OR REPLACE FUNCTION registrar_alteracao() RETURNS TRIGGER AS $$
DECLARE
  quem TEXT := current_setting('app.usuario', true);
  j JSONB; velho JSONB; novo JSONB; k TEXT; rid TEXT;
  ignorar TEXT[] := TG_ARGV || ARRAY['atualizado_em', 'criado_em'];
  sigilo TEXT[] := ARRAY['senha_hash', 'smtp_senha', 'certificado_senha', 'senha_cripto'];
BEGIN
  IF quem IS NULL OR quem = '' THEN RETURN NULL; END IF;
  j := quem::jsonb;
  IF TG_OP = 'UPDATE' THEN
    velho := to_jsonb(OLD); novo := to_jsonb(NEW); rid := novo->>'id';
    FOR k IN SELECT jsonb_object_keys(novo) LOOP
      CONTINUE WHEN k = ANY(ignorar);
      IF (velho->k) IS DISTINCT FROM (novo->k) THEN
        INSERT INTO alteracoes (tabela, registro_id, operacao, campo, antes, depois, usuario_id, usuario_nome)
        VALUES (TG_TABLE_NAME, rid, 'alterou', k,
                CASE WHEN k = ANY(sigilo) THEN '***' ELSE left(velho->>k, 500) END,
                CASE WHEN k = ANY(sigilo) THEN '(nova)' ELSE left(novo->>k, 500) END,
                NULLIF(j->>'id', '')::int, j->>'nome');
      END IF;
    END LOOP;
  ELSIF TG_OP = 'INSERT' THEN
    INSERT INTO alteracoes (tabela, registro_id, operacao, usuario_id, usuario_nome) VALUES (TG_TABLE_NAME, to_jsonb(NEW)->>'id', 'criou', NULLIF(j->>'id', '')::int, j->>'nome');
  ELSE
    velho := to_jsonb(OLD) - ignorar - sigilo;
    INSERT INTO alteracoes (tabela, registro_id, operacao, antes, usuario_id, usuario_nome) VALUES (TG_TABLE_NAME, velho->>'id', 'excluiu', left(velho::text, 4000), NULLIF(j->>'id', '')::int, j->>'nome');
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE t RECORD;
BEGIN
  FOR t IN SELECT * FROM (VALUES
      ('fretes', ARRAY['xml_nfe_original', 'xml_cte_original', 'auditoria_calculo', 'impostos_cte', 'cte_dados_em', 'nf_dados_em']),
      ('usuarios', ARRAY['ultimo_acesso', 'totp_segredo', 'totp_pendente', 'totp_ultimo_passo', 'totp_recuperacao', 'tentativas_falhas', 'bloqueado_ate', 'sessoes_invalidadas_em', 'senha_alterada_em']),
      ('perfis_acesso', ARRAY[]::text[]), ('transportadoras', ARRAY[]::text[]), ('parceiros', ARRAY[]::text[]), ('clientes', ARRAY[]::text[]),
      ('tabelas_preco', ARRAY[]::text[]), ('tabela_preco_faixas', ARRAY[]::text[]), ('faturas_frete', ARRAY[]::text[]),
      ('faturas_transporte', ARRAY[]::text[]), ('contas_pagar', ARRAY[]::text[])) AS x(tabela, ignorar)
  LOOP
    IF to_regclass(t.tabela) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS trg_alteracoes ON %I', t.tabela);
      EXECUTE format('CREATE TRIGGER trg_alteracoes AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION registrar_alteracao(%s)',
        t.tabela, COALESCE((SELECT string_agg(quote_literal(c), ', ') FROM unnest(t.ignorar) c), ''));
    END IF;
  END LOOP;
END $$;

-- Backup inteiro (banco, fotos, anexos e chave) protegido pela senha do backup: vira .nxbk.
ALTER TABLE configuracao_backup ADD COLUMN IF NOT EXISTS criptografar_tudo BOOLEAN NOT NULL DEFAULT FALSE;

-- LGPD (src/lgpd.js): prazo de guarda do histórico de alterações e dos registros arquivados (0 = sem prazo) e aviso de privacidade.
ALTER TABLE configuracao_seguranca ADD COLUMN IF NOT EXISTS lgpd_retencao_dias INTEGER NOT NULL DEFAULT 1825;
ALTER TABLE configuracao_seguranca ADD COLUMN IF NOT EXISTS aviso_privacidade TEXT;

-- Cadastros básicos (src/cadastrosBasicos.js, tela Configuração » Cadastros básicos).
CREATE TABLE IF NOT EXISTS condicoes_pagamento (
  id SERIAL PRIMARY KEY, nome VARCHAR(60) NOT NULL UNIQUE,
  parcelas INTEGER[] NOT NULL DEFAULT '{0}',          -- dias de cada parcela, contados da emissão (ex.: {30,60,90})
  observacoes VARCHAR(300), ativo BOOLEAN NOT NULL DEFAULT TRUE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO condicoes_pagamento (nome, parcelas) SELECT x.n, x.p FROM (VALUES ('À vista', '{0}'::int[]), ('7 dias', '{7}'::int[]), ('15 dias', '{15}'::int[]), ('28 dias', '{28}'::int[]),
  ('30 dias', '{30}'::int[]), ('30/60 dias', '{30,60}'::int[]), ('30/60/90 dias', '{30,60,90}'::int[])) AS x(n, p)
  WHERE NOT EXISTS (SELECT 1 FROM condicoes_pagamento);
CREATE TABLE IF NOT EXISTS fornecedores (
  id SERIAL PRIMARY KEY, documento VARCHAR(20) UNIQUE, razao_social VARCHAR(200) NOT NULL, nome_fantasia VARCHAR(150), ie VARCHAR(30),
  email VARCHAR(150), telefone VARCHAR(40), cep VARCHAR(10), logradouro VARCHAR(200), numero VARCHAR(20), bairro VARCHAR(100), municipio VARCHAR(100), uf VARCHAR(2),
  categoria_padrao VARCHAR(30), condicao_pagamento_id INTEGER REFERENCES condicoes_pagamento(id) ON DELETE SET NULL, pix VARCHAR(150),
  observacoes VARCHAR(500), ativo BOOLEAN NOT NULL DEFAULT TRUE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS ajudantes (
  id SERIAL PRIMARY KEY, nome VARCHAR(150) NOT NULL, cpf VARCHAR(11) UNIQUE, telefone VARCHAR(40), diaria NUMERIC(12,2) NOT NULL DEFAULT 0, pix VARCHAR(150),
  unidade_id INTEGER REFERENCES unidades(id) ON DELETE SET NULL, observacoes VARCHAR(500), ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS conjuntos_veiculo (
  id SERIAL PRIMARY KEY, cavalo_id INTEGER NOT NULL UNIQUE REFERENCES veiculos(id) ON DELETE CASCADE,
  reboques INTEGER[] NOT NULL DEFAULT '{}', motorista_id INTEGER REFERENCES motoristas(id) ON DELETE SET NULL, descricao VARCHAR(150),
  ativo BOOLEAN NOT NULL DEFAULT TRUE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS tipos_mercadoria (
  id SERIAL PRIMARY KEY, nome VARCHAR(80) NOT NULL UNIQUE, descricao VARCHAR(300), perigosa BOOLEAN NOT NULL DEFAULT FALSE, refrigerada BOOLEAN NOT NULL DEFAULT FALSE,
  exige_escolta BOOLEAN NOT NULL DEFAULT FALSE, ativo BOOLEAN NOT NULL DEFAULT TRUE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO tipos_mercadoria (nome, perigosa, refrigerada, exige_escolta) SELECT x.n, x.p, x.r, x.e FROM (VALUES ('Carga geral', FALSE, FALSE, FALSE), ('Carga fracionada', FALSE, FALSE, FALSE),
  ('Frigorificada / refrigerada', FALSE, TRUE, FALSE), ('Produtos perigosos', TRUE, FALSE, FALSE), ('Granel sólido', FALSE, FALSE, FALSE), ('Granel líquido', FALSE, FALSE, FALSE),
  ('Alto valor (eletrônicos, medicamentos)', FALSE, FALSE, TRUE), ('Frágil', FALSE, FALSE, FALSE), ('Mudança', FALSE, FALSE, FALSE)) AS x(n, p, r, e)
  WHERE NOT EXISTS (SELECT 1 FROM tipos_mercadoria);
CREATE TABLE IF NOT EXISTS produtos (
  id SERIAL PRIMARY KEY, codigo VARCHAR(60) NOT NULL UNIQUE, descricao VARCHAR(250) NOT NULL, ncm VARCHAR(10), unidade VARCHAR(10), embalagem VARCHAR(60),
  peso_kg NUMERIC(14,3), altura_cm NUMERIC(10,2), largura_cm NUMERIC(10,2), comprimento_cm NUMERIC(10,2), valor_unitario NUMERIC(14,2),
  tipo_mercadoria_id INTEGER REFERENCES tipos_mercadoria(id) ON DELETE SET NULL, perigoso BOOLEAN NOT NULL DEFAULT FALSE, onu VARCHAR(6), classe_risco VARCHAR(10),
  cliente_documento VARCHAR(20), observacoes VARCHAR(500), ativo BOOLEAN NOT NULL DEFAULT TRUE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS departamentos (
  id SERIAL PRIMARY KEY, nome VARCHAR(80) NOT NULL UNIQUE, responsavel VARCHAR(150), centro_custo_id INTEGER REFERENCES centros_custo(id) ON DELETE SET NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS regioes_atendimento (
  id SERIAL PRIMARY KEY, nome VARCHAR(100) NOT NULL, unidade_id INTEGER REFERENCES unidades(id) ON DELETE SET NULL,
  ufs TEXT[] NOT NULL DEFAULT '{}', cidades TEXT[] NOT NULL DEFAULT '{}',     -- cidades no formato "CIDADE/UF"
  ceps TEXT[] NOT NULL DEFAULT '{}',                                        -- faixas "01000000-05999999" (ou um CEP só)
  prazo_dias INTEGER, dias_semana INTEGER[] NOT NULL DEFAULT '{1,2,3,4,5}',   -- 0 domingo … 6 sábado
  observacoes VARCHAR(500), ativo BOOLEAN NOT NULL DEFAULT TRUE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS tipos_operacao (
  id SERIAL PRIMARY KEY, nome VARCHAR(80) NOT NULL UNIQUE, cfop_estadual VARCHAR(4), cfop_interestadual VARCHAR(4), natureza VARCHAR(60),
  tp_serv SMALLINT NOT NULL DEFAULT 0, tomador SMALLINT, tipo_mercadoria_id INTEGER REFERENCES tipos_mercadoria(id) ON DELETE SET NULL,
  observacoes VARCHAR(500), ativo BOOLEAN NOT NULL DEFAULT TRUE, criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO tipos_operacao (nome, cfop_estadual, cfop_interestadual, natureza, tp_serv, tomador) SELECT x.n, x.e, x.i, x.nat, x.s, x.t FROM (VALUES
  ('Frete para comércio (CIF)', '5353', '6353', 'PRESTACAO DE SERVICO DE TRANSPORTE', 0, 0),
  ('Frete para indústria', '5352', '6352', 'PRESTACAO DE SERVICO DE TRANSPORTE', 0, 0),
  ('Frete para não contribuinte (pessoa física)', '5357', '6357', 'PRESTACAO DE SERVICO DE TRANSPORTE', 0, 0),
  ('Frete FOB (pago pelo destinatário)', '5353', '6353', 'PRESTACAO DE SERVICO DE TRANSPORTE', 0, 3),
  ('Subcontratação', '5353', '6353', 'PRESTACAO DE SERVICO DE TRANSPORTE', 1, NULL),
  ('Redespacho', '5353', '6353', 'PRESTACAO DE SERVICO DE TRANSPORTE', 2, NULL),
  ('Prestação iniciada em outra UF', '5932', '6932', 'PRESTACAO DE SERVICO DE TRANSPORTE', 0, NULL)) AS x(n, e, i, nat, s, t)
  WHERE NOT EXISTS (SELECT 1 FROM tipos_operacao);
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS condicao_pagamento_id INTEGER REFERENCES condicoes_pagamento(id) ON DELETE SET NULL;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS departamento_id INTEGER REFERENCES departamentos(id) ON DELETE SET NULL;
ALTER TABLE contas_pagar ADD COLUMN IF NOT EXISTS fornecedor_id INTEGER REFERENCES fornecedores(id) ON DELETE SET NULL;
ALTER TABLE contas_pagar ADD COLUMN IF NOT EXISTS departamento_id INTEGER REFERENCES departamentos(id) ON DELETE SET NULL;
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['fornecedores', 'ajudantes', 'conjuntos_veiculo', 'produtos', 'tipos_mercadoria', 'departamentos', 'regioes_atendimento', 'tipos_operacao', 'condicoes_pagamento'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_alteracoes ON %I', t);
    EXECUTE format('CREATE TRIGGER trg_alteracoes AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION registrar_alteracao()', t);
  END LOOP;
END $$;

-- Ajudantes da viagem no romaneio (a diária vira conta a pagar ao fechar).
ALTER TABLE romaneios ADD COLUMN IF NOT EXISTS ajudante_ids INTEGER[] NOT NULL DEFAULT '{}';
ALTER TABLE romaneios ADD COLUMN IF NOT EXISTS diarias_lancadas BOOLEAN NOT NULL DEFAULT FALSE;

-- Serviços da SEFAZ (src/sefazServicos.js): CT-e na SEFAZ (distribuição), consulta de cadastro (IE) e situação.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_dist_config JSONB NOT NULL DEFAULT '{}';
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS cte_dist_estado JSONB NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS cte_dist_docs (
    id            SERIAL PRIMARY KEY,
    nsu           BIGINT NOT NULL UNIQUE,
    schema        VARCHAR(40),
    chave         VARCHAR(44),
    emitente_nome VARCHAR(200),
    emitente_doc  VARCHAR(20),
    resultado     VARCHAR(20) NOT NULL,          -- importado, ja_existia, proprio, evento, ignorado, erro
    mensagem      VARCHAR(500),
    criado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS sefaz_cadastros (
    doc           VARCHAR(14) NOT NULL,
    uf            CHAR(2) NOT NULL,
    situacao      VARCHAR(20) NOT NULL,          -- habilitada, nao_habilitada, nao_cadastrado
    cstat         VARCHAR(4),
    motivo        VARCHAR(300),
    resposta      JSONB NOT NULL,
    consultado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (doc, uf)
);
CREATE TABLE IF NOT EXISTS sefaz_status (
    id            SERIAL PRIMARY KEY,
    servico       VARCHAR(10) NOT NULL DEFAULT 'cte',
    autorizador   VARCHAR(20),
    contingencia  BOOLEAN NOT NULL DEFAULT FALSE,
    ok            BOOLEAN NOT NULL,
    cstat         VARCHAR(4),
    motivo        VARCHAR(300),
    tmed          INTEGER,
    ms            INTEGER,
    verificado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sefaz_status_quando ON sefaz_status (servico, contingencia, verificado_em DESC);

-- NF-Stock (Alterdata): src/integracao/nfstock.js. Token criptografado; estado = último NSU e últimos resultados.
CREATE TABLE IF NOT EXISTS configuracao_nfstock (
    id            INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    busca_ativa   BOOLEAN NOT NULL DEFAULT FALSE,
    envio_ativo   BOOLEAN NOT NULL DEFAULT FALSE,
    token         TEXT,
    codigo_crm    VARCHAR(6),
    cnpj          VARCHAR(14),
    ambiente      VARCHAR(15) NOT NULL DEFAULT 'producao',   -- producao, desenvolvimento, simulador
    intervalo_min INTEGER NOT NULL DEFAULT 30,
    enviar_desde  DATE,
    enviar_tipos  TEXT[] NOT NULL DEFAULT '{cte,cte_evento,mdfe,nfse}',
    estado        JSONB NOT NULL DEFAULT '{}',
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS nfstock_docs (
    id         SERIAL PRIMARY KEY,
    nsu        BIGINT NOT NULL UNIQUE,
    chave      VARCHAR(60),
    modelo     VARCHAR(20),
    tipo       VARCHAR(20),
    status_doc VARCHAR(30),
    emissao    TIMESTAMPTZ,
    resultado  VARCHAR(20) NOT NULL,          -- importado, ja_existia, proprio, ignorado, erro
    mensagem   VARCHAR(500),
    criado_em  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS nfstock_envios (
    id           SERIAL PRIMARY KEY,
    origem       VARCHAR(12) NOT NULL,        -- cte, cte_evento, mdfe, nfse
    ref          VARCHAR(60) NOT NULL UNIQUE, -- ex.: cte:12, cte_evento:12:0
    chave        VARCHAR(60),
    status       VARCHAR(12) NOT NULL DEFAULT 'pendente',   -- pendente, enviado, importado, recusado, erro
    remoto_id    VARCHAR(120),
    tamanho      INTEGER,
    log          TEXT,
    tentativas   INTEGER NOT NULL DEFAULT 0,
    enviado_em   TIMESTAMPTZ,
    importado_em TIMESTAMPTZ,
    criado_em    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_nfstock_envios_status ON nfstock_envios (status);
-- Começar a busca pelos documentos emitidos a partir desta data (os anteriores são pulados).
ALTER TABLE configuracao_nfstock ADD COLUMN IF NOT EXISTS buscar_desde DATE;

-- Entrada automática de EDI (src/ediEntrada.js): cada arquivo PROCEDA recebido (e-mail, SFTP/FTP), uma vez só (hash).
CREATE TABLE IF NOT EXISTS edi_recebidos (
    id            SERIAL PRIMARY KEY,
    hash          CHAR(64) NOT NULL UNIQUE,
    nome_arquivo  VARCHAR(200),
    origem        VARCHAR(10) NOT NULL,            -- email, sftp, ftp, manual
    de            VARCHAR(200),                    -- e-mail ou servidor de onde veio
    tipo          VARCHAR(8) NOT NULL,             -- OCOREN, CONEMB, DOCCOB, NOTFIS
    lado          VARCHAR(12) NOT NULL,            -- parceiro, embarcador, cliente
    cnpj_emissor  VARCHAR(14),
    nome_emissor  VARCHAR(200),
    parceiro_id   INTEGER REFERENCES parceiros(id) ON DELETE SET NULL,
    documento     VARCHAR(60),
    status        VARCHAR(12) NOT NULL DEFAULT 'aguardando',   -- aplicado, aguardando, conferido, erro, ignorado
    resumo        JSONB NOT NULL DEFAULT '{}',
    mensagem      VARCHAR(1000),
    texto         TEXT NOT NULL,
    criado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    tratado_em    TIMESTAMPTZ,
    tratado_por   VARCHAR(150)
);
CREATE INDEX IF NOT EXISTS idx_edi_recebidos_status ON edi_recebidos (status, criado_em DESC);

-- EDI por SFTP/FTP (src/ediConexoes.js): o servidor da transportadora onde ficam os arquivos PROCEDA. Senha/chave criptografadas.
CREATE TABLE IF NOT EXISTS edi_conexoes (
    id                SERIAL PRIMARY KEY,
    nome              VARCHAR(100) NOT NULL,
    ativo             BOOLEAN NOT NULL DEFAULT TRUE,
    protocolo         VARCHAR(10) NOT NULL DEFAULT 'sftp',     -- sftp, ftps, ftp, simulador
    host              VARCHAR(200),
    porta             INTEGER,
    usuario           VARCHAR(150),
    senha             TEXT,
    chave_privada     TEXT,
    pasta             VARCHAR(300) NOT NULL DEFAULT '/',
    pasta_processados VARCHAR(300),
    padrao_arquivos   VARCHAR(200),
    depois            VARCHAR(10) NOT NULL DEFAULT 'mover',    -- mover, apagar, manter
    intervalo_minutos INTEGER NOT NULL DEFAULT 30,
    parceiro_id       INTEGER REFERENCES parceiros(id) ON DELETE SET NULL,
    ultima_execucao   TIMESTAMPTZ,
    ultimo_resultado  VARCHAR(2000),
    ultimo_erro       VARCHAR(1000),
    criado_em         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS edi_conexao_vistos (
    conexao_id INTEGER NOT NULL REFERENCES edi_conexoes(id) ON DELETE CASCADE,
    nome       VARCHAR(300) NOT NULL,
    tamanho    BIGINT,
    modificado VARCHAR(40),
    visto_em   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (conexao_id, nome, tamanho, modificado)
);

-- Acesso por tela (src/acessoTelas.js): nível por tela (nenhum, consulta, opera) e ações sensíveis permitidas.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS acesso_telas JSONB;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS acesso_acoes TEXT[];
ALTER TABLE perfis_acesso ADD COLUMN IF NOT EXISTS telas JSONB;
ALTER TABLE perfis_acesso ADD COLUMN IF NOT EXISTS acoes TEXT[];

-- Montar relatório (BI): modelos salvos (campos + filtros com um nome), do usuário ou compartilhados.
CREATE TABLE IF NOT EXISTS bi_modelos (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  campos TEXT[] NOT NULL,
  filtros JSONB NOT NULL DEFAULT '{}',
  compartilhado BOOLEAN NOT NULL DEFAULT FALSE,
  usuario_id INTEGER REFERENCES usuarios(id) ON DELETE CASCADE,
  usuario_nome VARCHAR(150),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_bi_modelos_usuario ON bi_modelos (usuario_id);
-- BI: fonte do relatório e envio automático por e-mail (src/relatorioBi.js).
ALTER TABLE bi_modelos ADD COLUMN IF NOT EXISTS fonte VARCHAR(30) NOT NULL DEFAULT 'fretes';
ALTER TABLE bi_modelos ADD COLUMN IF NOT EXISTS envio JSONB;
ALTER TABLE bi_modelos ADD COLUMN IF NOT EXISTS proximo_envio TIMESTAMPTZ;
ALTER TABLE bi_modelos ADD COLUMN IF NOT EXISTS ultimo_envio TIMESTAMPTZ;
ALTER TABLE bi_modelos ADD COLUMN IF NOT EXISTS ultimo_envio_status VARCHAR(300);

-- Endereço de entrega da NF-e (src/enderecoEntrega.js): redespacho e local de entrega lidos dos dados adicionais,
-- de onde veio o endereço usado, e a marca "conferir" quando a leitura do texto não teve certeza.
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS redespacho_endereco JSONB;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS endereco_origem VARCHAR(20);          -- redespacho, xml_entrega, dados_adicionais, destinatario, manual
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS endereco_conferir BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS endereco_conferir_motivo VARCHAR(300);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS endereco_corrigido BOOLEAN NOT NULL DEFAULT FALSE;  -- corrigido à mão: a releitura não mexe
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS endereco_lido_em TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_fretes_endereco_conferir ON fretes (endereco_conferir) WHERE endereco_conferir;

-- Motivo padronizado da glosa (src/contestacoes.js MOTIVOS) e contestação em lote com a transportadora.
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS glosa_motivo_codigo VARCHAR(30);
CREATE TABLE IF NOT EXISTS contestacoes (
  id SERIAL PRIMARY KEY,
  transportadora VARCHAR(200) NOT NULL,
  email_para VARCHAR(300),
  de DATE,
  ate DATE,
  status VARCHAR(20) NOT NULL DEFAULT 'rascunho',   -- rascunho, enviada, aceita, parcial, recusada, abatida, cancelada
  valor_contestado NUMERIC(14,2) NOT NULL DEFAULT 0,
  valor_aceito NUMERIC(14,2),
  observacao TEXT,
  resposta TEXT,
  criado_por VARCHAR(150),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  enviada_em TIMESTAMPTZ,
  enviada_por VARCHAR(150),
  respondida_em TIMESTAMPTZ,
  respondida_por VARCHAR(150),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_contestacoes_transp ON contestacoes (transportadora, status);
CREATE TABLE IF NOT EXISTS contestacao_itens (
  id SERIAL PRIMARY KEY,
  contestacao_id INTEGER NOT NULL REFERENCES contestacoes(id) ON DELETE CASCADE,
  frete_id INTEGER NOT NULL REFERENCES fretes(id) ON DELETE CASCADE,
  numero_cte VARCHAR(30),
  numero_nf VARCHAR(60),
  valor_cte NUMERIC(14,2),
  valor_tabela NUMERIC(14,2),
  valor_contestado NUMERIC(14,2) NOT NULL,
  motivo_codigo VARCHAR(30),
  motivo_texto VARCHAR(300),
  situacao VARCHAR(12) NOT NULL DEFAULT 'pendente',  -- pendente, aceito, recusado
  valor_aceito NUMERIC(14,2),
  credito BOOLEAN NOT NULL DEFAULT FALSE,            -- aceito depois de faturado: abate na próxima fatura
  abatido_fatura_id INTEGER REFERENCES faturas_frete(id) ON DELETE SET NULL,
  abatido_em TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_contestacao_itens_frete ON contestacao_itens (frete_id);
CREATE INDEX IF NOT EXISTS idx_contestacao_itens_credito ON contestacao_itens (situacao) WHERE credito AND abatido_fatura_id IS NULL;
-- Créditos de contestação abatidos nesta fatura (somados em total_glosas): [{contestacao_id, numero_cte, valor}].
ALTER TABLE faturas_frete ADD COLUMN IF NOT EXISTS creditos_contestacao JSONB;

-- Regras automáticas da auditoria (src/regrasAuditoria.js): condição + ação, aplicadas na ordem.
CREATE TABLE IF NOT EXISTS auditoria_regras (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  ordem INTEGER NOT NULL DEFAULT 0,
  transportadora_id INTEGER REFERENCES transportadoras(id) ON DELETE CASCADE,   -- NULL = todas
  tipo VARCHAR(30) NOT NULL,          -- diferenca_ate, componente_ate, taxa_nao_prevista
  componente VARCHAR(30),
  valor NUMERIC(14,2),
  percentual NUMERIC(7,3),
  acao VARCHAR(10) NOT NULL,          -- aprovar, glosar
  criado_por VARCHAR(150),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ultimo_em TIMESTAMPTZ,
  ultimo_qtd INTEGER
);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS regra_auditoria_id INTEGER REFERENCES auditoria_regras(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_fretes_regra_auditoria ON fretes (regra_auditoria_id) WHERE regra_auditoria_id IS NOT NULL;

-- Prazo de resposta da contestação: dias combinados e a data limite (enviada + dias; o lembrete renova).
ALTER TABLE contestacoes ADD COLUMN IF NOT EXISTS prazo_dias INTEGER NOT NULL DEFAULT 10;
ALTER TABLE contestacoes ADD COLUMN IF NOT EXISTS prazo_resposta DATE;
ALTER TABLE contestacoes ADD COLUMN IF NOT EXISTS lembretes INTEGER NOT NULL DEFAULT 0;

-- Resposta da transportadora pelo link (public/contestacao.html): código secreto do link e a resposta dela,
-- que preenche a resposta para o usuário conferir e confirmar.
ALTER TABLE contestacoes ADD COLUMN IF NOT EXISTS token_resposta VARCHAR(64);
CREATE UNIQUE INDEX IF NOT EXISTS idx_contestacoes_token ON contestacoes (token_resposta) WHERE token_resposta IS NOT NULL;
ALTER TABLE contestacoes ADD COLUMN IF NOT EXISTS portal_respondida_em TIMESTAMPTZ;
ALTER TABLE contestacoes ADD COLUMN IF NOT EXISTS portal_nome VARCHAR(150);
ALTER TABLE contestacoes ADD COLUMN IF NOT EXISTS portal_comentario TEXT;
ALTER TABLE contestacoes ADD COLUMN IF NOT EXISTS portal_aberta_em TIMESTAMPTZ;
ALTER TABLE contestacao_itens ADD COLUMN IF NOT EXISTS portal_situacao VARCHAR(12);
ALTER TABLE contestacao_itens ADD COLUMN IF NOT EXISTS portal_valor NUMERIC(14,2);
ALTER TABLE contestacao_itens ADD COLUMN IF NOT EXISTS portal_comentario VARCHAR(500);

-- Fila por responsável: quem confere cada transportadora na auditoria (NULL = todos).
ALTER TABLE transportadoras ADD COLUMN IF NOT EXISTS auditor_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL;
-- Resumo diário da auditoria por e-mail (src/resumoAuditoria.js): quem recebe, a hora e o último envio.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS resumo_auditoria BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS resumo_auditoria_enviado DATE;
ALTER TABLE configuracao_auditoria ADD COLUMN IF NOT EXISTS resumo_hora INTEGER NOT NULL DEFAULT 7;

-- Correção: cadastro da LD Rio salvo como portal "Lonngren" com o link do site da LD Rio (Central de Canhotos).
-- Passa para o tipo certo, mantendo o e-mail e a senha (o tipo LD Rio não usa link nem código de empresa).
UPDATE transportadoras SET portal_tipo = 'ldrio', portal_chave = NULL, portal_empresa = NULL
 WHERE portal_tipo = 'lonngren' AND COALESCE(portal_chave, '') ~* '(ldrio|netlify\.app)';

-- NF-Stock: eventos de NFS-e (cancelamento) que antes eram tratados como evento de NF-e/CT-e e davam erro.
UPDATE nfstock_docs SET resultado = 'ignorado',
       mensagem = 'Evento de NFS-e: guardado só no registro. Para aplicar o cancelamento de uma NFS-e emitida pelo sistema, busque de novo a partir de um NSU anterior.'
 WHERE resultado = 'erro' AND (COALESCE(modelo, '') ILIKE '%nfse%' OR COALESCE(tipo, '') ILIKE '%nfse%') AND COALESCE(mensagem, '') ILIKE '%chave de acesso%';

-- Endereço de entrega: abreviações dos Correios (VLA = viela, TRV/TRAV, LGO, PRC, "R" sem ponto) passaram a ser reconhecidas,
-- e o número no fim do nome da rua ("AV ANTONIO CARLOS 200 - CENTRO") vira o número do endereço.
-- As notas marcadas "conferir" lidas antes disso são lidas de novo uma vez (as corrigidas à mão não mudam).
-- (A releitura agora é pela versão das regras: fretes.endereco_versao × VERSAO_LEITURA em src/enderecoEntrega.js.)
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS endereco_versao INTEGER;

-- CEPs consultados (src/cepCidade.js): a cidade do endereço escrito sem a cidade, fora das capitais.
CREATE TABLE IF NOT EXISTS cep_consultas (
  cep CHAR(8) PRIMARY KEY,
  cidade VARCHAR(120), uf CHAR(2), bairro VARCHAR(120), rua VARCHAR(200),
  nao_encontrado BOOLEAN NOT NULL DEFAULT FALSE,
  consultado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Operação da NF-e pelo CFOP dos itens (src/notasFiscais.js classificarOperacao): venda, bonificacao ou outra.
-- O "Faturamento do dia" da Visão geral soma só venda e bonificação.
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS nf_natureza VARCHAR(120);
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS nf_cfops VARCHAR(4)[];
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS nf_operacao VARCHAR(12);
CREATE INDEX IF NOT EXISTS idx_fretes_emissao_operacao ON fretes (data_emissao_nf) WHERE nf_operacao IN ('venda', 'bonificacao');

-- NF-e que o sistema pulou de propósito (baixa de estoque, complementar, entrada/devolução, exportação): não geram
-- frete, mas contam na sequência das notas (a Consulta de notas não acusa "Falta a nota" e mostra o motivo).
CREATE TABLE IF NOT EXISTS notas_sem_frete (
  chave_nfe VARCHAR(44) PRIMARY KEY,
  numero_nf VARCHAR(20), nf_serie VARCHAR(5), emitente_cnpj VARCHAR(14), data_emissao_nf DATE,
  natureza VARCHAR(120), motivo VARCHAR(300),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notas_sem_frete_emitente ON notas_sem_frete (emitente_cnpj, nf_serie);

-- Impressora Zebra na rede para as etiquetas das notas (src/etiquetasNota.js): IP, porta RAW e resolução.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS zebra_ip VARCHAR(60);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS zebra_porta INTEGER DEFAULT 9100;
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS zebra_dpi INTEGER DEFAULT 203;

-- Pátio e portaria (embarcador, src/patio.js): docas, visitas (agendamento → portaria → pátio → doca → saída) e o histórico.
CREATE TABLE IF NOT EXISTS patio_docas (
  id SERIAL PRIMARY KEY,
  nome VARCHAR(40) NOT NULL,
  operacao VARCHAR(12) NOT NULL DEFAULT 'ambas',           -- carga, descarga ou ambas
  veiculos VARCHAR(20)[] NOT NULL DEFAULT '{}',            -- tipos aceitos (vazio = todos)
  minutos_padrao INTEGER NOT NULL DEFAULT 60,               -- tempo de operação quando ainda não há histórico
  ordem INTEGER NOT NULL DEFAULT 0,
  ativa BOOLEAN NOT NULL DEFAULT TRUE,
  observacao VARCHAR(300),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS patio_visitas (
  id SERIAL PRIMARY KEY,
  codigo VARCHAR(12) NOT NULL UNIQUE,                       -- vai no QR Code e no link do motorista
  operacao VARCHAR(12) NOT NULL DEFAULT 'carga',            -- carga (coleta das notas), descarga (recebimento) ou outro
  status VARCHAR(16) NOT NULL DEFAULT 'agendado',           -- agendado, aguardando, chamado, em_doca, liberado, saiu, cancelado, nao_compareceu
  sem_agendamento BOOLEAN NOT NULL DEFAULT FALSE,
  previsto_em TIMESTAMPTZ,
  janela_min INTEGER NOT NULL DEFAULT 60,
  transportadora VARCHAR(160), fornecedor VARCHAR(160),
  placa VARCHAR(10), placa_carreta VARCHAR(10), tipo_veiculo VARCHAR(20),
  motorista_nome VARCHAR(120), motorista_documento VARCHAR(20), motorista_telefone VARCHAR(20),
  notas VARCHAR(20)[] NOT NULL DEFAULT '{}', frete_ids INTEGER[] NOT NULL DEFAULT '{}',
  pedido VARCHAR(60), volumes INTEGER, peso_kg NUMERIC(12,2),
  doca_id INTEGER REFERENCES patio_docas(id) ON DELETE SET NULL,
  minutos_previstos INTEGER,
  chegada_em TIMESTAMPTZ, chamado_em TIMESTAMPTZ, inicio_doca_em TIMESTAMPTZ, fim_doca_em TIMESTAMPTZ, saida_em TIMESTAMPTZ,
  lacre VARCHAR(60), observacao TEXT, motivo_cancelamento VARCHAR(300),
  criado_por_nome VARCHAR(120),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_patio_visitas_previsto ON patio_visitas (previsto_em);
CREATE INDEX IF NOT EXISTS idx_patio_visitas_status ON patio_visitas (status) WHERE status IN ('agendado', 'aguardando', 'chamado', 'em_doca', 'liberado');
CREATE INDEX IF NOT EXISTS idx_patio_visitas_placa ON patio_visitas (placa);
CREATE TABLE IF NOT EXISTS patio_eventos (
  id SERIAL PRIMARY KEY,
  visita_id INTEGER NOT NULL REFERENCES patio_visitas(id) ON DELETE CASCADE,
  tipo VARCHAR(30) NOT NULL, detalhe TEXT, usuario_nome VARCHAR(120),
  em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_patio_eventos_visita ON patio_eventos (visita_id, em);
CREATE TABLE IF NOT EXISTS patio_config (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  alocacao_automatica BOOLEAN NOT NULL DEFAULT TRUE,        -- chama sozinho o próximo da fila quando uma doca fica livre
  tolerancia_min INTEGER NOT NULL DEFAULT 15,               -- atraso tolerado sobre a janela antes de perder a prioridade
  nao_compareceu_min INTEGER NOT NULL DEFAULT 240,          -- depois disso sem chegar, aparece como não compareceu
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO patio_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- Pré-nota: a linha da planilha do ERP (o pedido antes da NF-e), guardada para o relatório 87 (NF-e x pré-nota).
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS pre_nota JSONB;

-- Ordens de coleta do embarcador (Pátio e portaria » Ordens de coleta; src/ordensColeta.js): a expedição manda à transportadora
-- as notas a coletar; pelo link (token) ela aceita (data, placa, motorista: vira agendamento no pátio) ou recusa.
CREATE TABLE IF NOT EXISTS ordens_coleta (
  id SERIAL PRIMARY KEY,
  token VARCHAR(40) NOT NULL UNIQUE,
  status VARCHAR(20) NOT NULL DEFAULT 'rascunho',            -- rascunho, enviada, aceita, recusada, cancelada
  transportadora VARCHAR(160), email_para VARCHAR(250),
  notas VARCHAR(20)[] NOT NULL DEFAULT '{}', frete_ids INTEGER[] NOT NULL DEFAULT '{}',
  volumes INTEGER, peso_kg NUMERIC(14,2), valor NUMERIC(14,2), cubagem_m3 NUMERIC(12,3),
  coletar_em TIMESTAMPTZ, janela_min INTEGER NOT NULL DEFAULT 120, tipo_veiculo VARCHAR(20), observacao TEXT,
  enviada_em TIMESTAMPTZ, enviada_por VARCHAR(120), aberta_em TIMESTAMPTZ,
  respondida_em TIMESTAMPTZ, resposta_nome VARCHAR(120), motivo_recusa TEXT, resposta_obs TEXT,
  placa VARCHAR(10), motorista_nome VARCHAR(120), motorista_documento VARCHAR(20), motorista_telefone VARCHAR(20), previsto_em TIMESTAMPTZ,
  visita_id INTEGER REFERENCES patio_visitas(id) ON DELETE SET NULL,
  criado_por_nome VARCHAR(120), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ordens_coleta_status ON ordens_coleta (status);
CREATE INDEX IF NOT EXISTS idx_ordens_coleta_fretes ON ordens_coleta USING GIN (frete_ids);
-- Ordem de descarga (tipo 'descarga'): as NF-e de compra contra o CNPJ (dfe_recebidos) que alguém vai entregar.
ALTER TABLE ordens_coleta ADD COLUMN IF NOT EXISTS tipo VARCHAR(10) NOT NULL DEFAULT 'coleta';
ALTER TABLE ordens_coleta ADD COLUMN IF NOT EXISTS dfe_ids INTEGER[] NOT NULL DEFAULT '{}';
ALTER TABLE ordens_coleta ADD COLUMN IF NOT EXISTS fornecedor VARCHAR(160);

-- ============ Cargas (embarcador; src/cargas.js, tela Cargas 430 a 433) ============
-- Embarque: a carga montada (notas, transportadora, veículo, data), com a ocupação e o frete previsto; vira ordem de coleta.
CREATE TABLE IF NOT EXISTS embarques (
  id SERIAL PRIMARY KEY,
  status VARCHAR(12) NOT NULL DEFAULT 'montagem',             -- montagem, fechado, cancelado
  modalidade VARCHAR(12) NOT NULL DEFAULT 'fracionada',      -- fracionada, lotacao
  transportadora VARCHAR(160), tipo_veiculo VARCHAR(20), data_prevista DATE,
  frete_ids INTEGER[] NOT NULL DEFAULT '{}', notas VARCHAR(20)[] NOT NULL DEFAULT '{}',
  volumes INTEGER, peso_kg NUMERIC(14,2), cubagem_m3 NUMERIC(12,3), valor NUMERIC(14,2),
  cap_kg NUMERIC(12,2), cap_m3 NUMERIC(10,2), lotacao_id INTEGER, frete_previsto NUMERIC(14,2),
  ordem_id INTEGER REFERENCES ordens_coleta(id) ON DELETE SET NULL, observacao TEXT,
  criado_por_nome VARCHAR(120), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), fechado_em TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_embarques_fretes ON embarques USING GIN (frete_ids);
-- Pré-conhecimento: o frete que a transportadora deve cobrar em cada nota (pela tabela ou pelo rateio da lotação), numerado;
-- vai à transportadora e é conferido com o CT-e quando ele chega.
CREATE TABLE IF NOT EXISTS pre_conhecimentos (
  id SERIAL PRIMARY KEY,
  frete_id INTEGER NOT NULL REFERENCES fretes(id) ON DELETE CASCADE, embarque_id INTEGER REFERENCES embarques(id) ON DELETE SET NULL,
  transportadora VARCHAR(160), valor_previsto NUMERIC(14,2), componentes JSONB, tabela VARCHAR(160), prazo_dias INTEGER, origem VARCHAR(12),
  status VARCHAR(12) NOT NULL DEFAULT 'emitido',              -- emitido, enviado, cancelado
  enviado_em TIMESTAMPTZ, enviado_para VARCHAR(250), criado_por_nome VARCHAR(120), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pre_conhecimentos_frete ON pre_conhecimentos (frete_id) WHERE status <> 'cancelado';
-- Capacidade de cada transportadora contratada por dia (veículos, peso e m³).
CREATE TABLE IF NOT EXISTS transportadora_capacidades (
  id SERIAL PRIMARY KEY, transportadora VARCHAR(160) NOT NULL, regiao VARCHAR(120),
  veiculos_dia INTEGER, peso_dia_kg NUMERIC(14,2), m3_dia NUMERIC(12,2), observacao TEXT, ativa BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Tabela de lotação: preço por viagem (veículo fechado) até um destino.
CREATE TABLE IF NOT EXISTS tabelas_lotacao (
  id SERIAL PRIMARY KEY, transportadora VARCHAR(160) NOT NULL, uf_destino CHAR(2), cidade_destino VARCHAR(120), tipo_veiculo VARCHAR(20),
  valor_viagem NUMERIC(14,2) NOT NULL, cap_kg NUMERIC(12,2), cap_m3 NUMERIC(10,2), prazo_dias INTEGER, ativa BOOLEAN NOT NULL DEFAULT TRUE, observacao TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============ Pessoas (RH): funcionários e férias (src/ferias.js, telas 270 a 272) ============
CREATE TABLE IF NOT EXISTS funcionarios (
  id SERIAL PRIMARY KEY, nome VARCHAR(150) NOT NULL, cpf VARCHAR(11) UNIQUE, matricula VARCHAR(30), cargo VARCHAR(100),
  departamento_id INTEGER REFERENCES departamentos(id) ON DELETE SET NULL, unidade_id INTEGER REFERENCES unidades(id) ON DELETE SET NULL,
  admissao DATE NOT NULL, demissao DATE, email VARCHAR(150), telefone VARCHAR(30), gestor VARCHAR(150), email_gestor VARCHAR(150),
  ativo BOOLEAN NOT NULL DEFAULT TRUE, observacoes VARCHAR(1000), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Férias: um período de gozo (dentro de um período aquisitivo), com o abono (dias vendidos) e o aviso entregue.
CREATE TABLE IF NOT EXISTS ferias (
  id SERIAL PRIMARY KEY, funcionario_id INTEGER NOT NULL REFERENCES funcionarios(id) ON DELETE CASCADE,
  aquisitivo_inicio DATE NOT NULL, aquisitivo_fim DATE NOT NULL, inicio DATE NOT NULL, fim DATE NOT NULL, dias INTEGER NOT NULL, abono_dias INTEGER NOT NULL DEFAULT 0,
  adiantar_13 BOOLEAN NOT NULL DEFAULT FALSE, status VARCHAR(12) NOT NULL DEFAULT 'programada',   -- programada, aprovada, cancelada
  aviso_em DATE, observacao VARCHAR(1000), criado_por_nome VARCHAR(120), aprovado_por VARCHAR(120), aprovado_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ferias_funcionario ON ferias (funcionario_id, inicio);
-- Situação atual das férias informada no cadastro (para quem já tirou férias antes do sistema): o vencimento do período em aberto,
-- até quando conceder e quantos dias desse período já foram gozados. Os períodos anteriores contam como já gozados.
ALTER TABLE funcionarios ADD COLUMN IF NOT EXISTS ferias_vencimento DATE;
ALTER TABLE funcionarios ADD COLUMN IF NOT EXISTS ferias_conceder_ate DATE;
ALTER TABLE funcionarios ADD COLUMN IF NOT EXISTS ferias_dias_gozados INTEGER;
CREATE INDEX IF NOT EXISTS idx_ferias_inicio ON ferias (inicio) WHERE status <> 'cancelada';
-- Datas de integração no WMS de cada pedido (Data Integração do Acompanhamento da Separação): uma data nova para um pedido que
-- já tinha outra = o pedido foi liberado de novo (2ª liberação) — src/pedidosWms.js.
CREATE TABLE IF NOT EXISTS pedidos_wms_integracoes (
    numero_pedido VARCHAR(50) NOT NULL,
    data          DATE NOT NULL,
    visto_em      TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (numero_pedido, data)
);
CREATE TABLE IF NOT EXISTS ferias_config (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1), emails TEXT, dias_aviso INTEGER NOT NULL DEFAULT 7, email_diario BOOLEAN NOT NULL DEFAULT FALSE
);
-- Andamento da conferência lido da OS da expedição: Box (doca), etiquetas conferidas e pendentes e as pendentes (Visualizar Etiquetas).
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS box VARCHAR(60);
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS etq_conferidas INTEGER;
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS etq_pendentes INTEGER;
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS etq_pendentes_lista JSONB;
ALTER TABLE pedidos_wms ADD COLUMN IF NOT EXISTS conf_lida_em TIMESTAMP;
-- Histórico da observação dos pedidos: cada salvamento (e a remoção, texto NULL) com data, hora e quem gravou. Nada é apagado.
CREATE TABLE IF NOT EXISTS pedidos_observacoes_hist (
    id            SERIAL PRIMARY KEY,
    numero_pedido VARCHAR(50) NOT NULL,
    texto         VARCHAR(500),
    usuario_nome  VARCHAR(150),
    em            TIMESTAMP NOT NULL DEFAULT NOW(),
    origem        VARCHAR(20) NOT NULL DEFAULT 'observacao'   -- 'observacao' | 'motivo' (motivo antigo da Mesa)
);
CREATE INDEX IF NOT EXISTS idx_pedidos_obs_hist ON pedidos_observacoes_hist (numero_pedido, em DESC);
-- A observação atual entra no histórico uma vez (pedidos que ainda não têm histórico).
INSERT INTO pedidos_observacoes_hist (numero_pedido, texto, usuario_nome, em, origem)
  SELECT o.numero_pedido, o.texto, o.usuario_nome, o.atualizado_em, 'observacao' FROM pedidos_observacoes o
   WHERE NOT EXISTS (SELECT 1 FROM pedidos_observacoes_hist h WHERE h.numero_pedido = o.numero_pedido);
-- A coluna Motivo saiu da Mesa: os motivos gravados vão para o histórico da observação (uma vez).
ALTER TABLE mesa_pendencias ADD COLUMN IF NOT EXISTS motivo_no_hist BOOLEAN NOT NULL DEFAULT FALSE;
INSERT INTO pedidos_observacoes_hist (numero_pedido, texto, usuario_nome, em, origem)
  SELECT numero_pedido, LEFT('Motivo (' || CASE aba WHEN 'sem_lib' THEN 'sem e-mail do comercial' WHEN 'emitir' THEN 'liberados pelo comercial'
      WHEN 'sep_sem' THEN 'separação sem separador' WHEN 'sep_com' THEN 'separação com separador' WHEN 'nao_conferiu' THEN 'conferência'
      WHEN 'nao_faturou' THEN 'aguardando nota' WHEN 'cancelados' THEN 'cancelados' ELSE aba END || '): ' || motivo, 500), motivo_por, COALESCE(motivo_em, NOW()), 'motivo'
    FROM mesa_pendencias WHERE motivo IS NOT NULL AND NOT motivo_no_hist;
UPDATE mesa_pendencias SET motivo_no_hist = TRUE WHERE motivo IS NOT NULL AND NOT motivo_no_hist;

-- Ligação direta com o banco do ERP (SQL Server do Alterdata): o "Atualizar do ERP" lê as visões que o Excel lia (.odc) e carrega
-- como a planilha. Só leitura (SELECT nas visões cadastradas); senha criptografada.
CREATE TABLE IF NOT EXISTS erp_banco (
    id INTEGER PRIMARY KEY DEFAULT 1,
    servidor VARCHAR(200),
    banco VARCHAR(128),
    usuario VARCHAR(128),
    senha TEXT,
    visoes JSONB NOT NULL DEFAULT '[]'::jsonb,
    ativo BOOLEAN NOT NULL DEFAULT FALSE,
    intervalo_min INTEGER NOT NULL DEFAULT 30,
    hora_inicio INTEGER NOT NULL DEFAULT 7,
    hora_fim INTEGER NOT NULL DEFAULT 19,
    ultima_em TIMESTAMP,
    ultima_status VARCHAR(10),
    ultima_mensagem TEXT,
    ultima_por VARCHAR(200)
);
INSERT INTO erp_banco (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
-- Mesa de operação: o que esteve em cada aba no dia (entraram e saíram hoje; o selo NOVO). Guarda 7 dias.
CREATE TABLE IF NOT EXISTS mesa_vistos (
    dia           DATE NOT NULL,
    aba           VARCHAR(20) NOT NULL,
    numero_pedido VARCHAR(50) NOT NULL,
    primeiro_em   TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (dia, aba, numero_pedido)
);
-- Vendedor do pedido (coluna NM_VENDEDOR, VENDEDOR ou REPRESENTANTE da Timeline do ERP, quando vier).
ALTER TABLE fretes ADD COLUMN IF NOT EXISTS erp_vendedor VARCHAR(120);
-- Expedições de cada pedido no WMS (src/pedidosWms.js): o pedido que aparece numa expedição diferente da que tinha foi liberado
-- de novo (2ª liberação pelo WMS). As expedições já gravadas entram como a 1ª de cada pedido.
CREATE TABLE IF NOT EXISTS pedidos_wms_expedicoes (
    numero_pedido    VARCHAR(50) NOT NULL,
    expedicao_numero VARCHAR(40) NOT NULL,
    data_inicial     TIMESTAMP,
    cancelada        BOOLEAN,
    visto_em         TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (numero_pedido, expedicao_numero)
);
INSERT INTO pedidos_wms_expedicoes (numero_pedido, expedicao_numero, data_inicial, cancelada)
  SELECT numero_pedido, expedicao_numero, data_inicial, cancelado FROM pedidos_wms WHERE NULLIF(TRIM(expedicao_numero), '') IS NOT NULL
  ON CONFLICT DO NOTHING;
