# Nexofrete — Sistema de Acompanhamento de Fretes

Banco de dados: **PostgreSQL**. O sistema cria o banco e as tabelas sozinho — você só precisa ter o PostgreSQL instalado e rodando.

## Instalação (só uma vez)

1. Instale o **Node.js** (versão LTS): https://nodejs.org
2. Instale o **PostgreSQL**: https://www.postgresql.org/download/ — durante a instalação, ele vai pedir para você criar uma senha para o usuário `postgres`. **Anote essa senha**, você vai usá-la no próximo passo. Deixe a porta padrão (5432).
3. Extraia a pasta deste sistema em algum lugar fácil de achar (ex: Documentos).
4. **Windows:** dê dois cliques em `instalar.bat`.
   **Mac:** dê dois cliques em `instalar.command` (se pedir permissão, vá em Preferências do Sistema → Privacidade e Segurança e autorize).
5. Ele vai pedir a senha do PostgreSQL que você definiu no passo 2 — digite e aperte Enter.
6. Espere terminar (1-2 minutos) e feche a janela quando ela mandar.

Isso cria o arquivo `backend/.env` sozinho com os dados de conexão — você não precisa editar nada manualmente. Quando o sistema for ligado pela primeira vez, ele mesmo cria o banco `sistema_frete` e todas as tabelas dentro do PostgreSQL.

## Ligar o sistema (toda vez que for usar)

1. Confirme que o **PostgreSQL está rodando** (normalmente ele já inicia sozinho com o computador, como um serviço do Windows/Mac).
2. **Windows:** dois cliques em `iniciar.bat`.
   **Mac:** dois cliques em `iniciar.command`.
3. Deixe essa janela **aberta** enquanto estiver usando o sistema. Minimizar pode, fechar não.
4. Abra o navegador nesse mesmo computador e acesse: **http://localhost:3333**

Se aparecer um erro de conexão no terminal, normalmente é: PostgreSQL não está rodando, ou a senha salva no `.env` está errada (você pode apagar o arquivo `backend/.env` e rodar `instalar.bat`/`instalar.command` de novo para digitar a senha certa).

## Primeiro login

Na primeira vez que o sistema é ligado com sucesso, ele cria um usuário administrador automaticamente e mostra os dados no terminal, além de salvar em `backend/dados/PRIMEIRO_ACESSO.txt`:

```
Email: admin@empresa.com
Senha: admin123
```

Troque essa senha assim que possível (posso adicionar uma tela para isso quando quiser).

## Deixar outros computadores da rede acessarem

Por padrão, só o computador onde o sistema está ligado consegue acessar. Para os outros computadores da empresa acessarem também:

1. Descubra o IP dessa máquina: no Windows, abra o Prompt de Comando e digite `ipconfig` (procure "Endereço IPv4"); no Mac, vá em Preferências do Sistema → Rede.
2. Nos outros computadores, acesse `http://SEU_IP_AQUI:3333` (exemplo: `http://192.168.100.10:3333`).
3. Se não conectar, provavelmente é o firewall do Windows bloqueando — quando o Windows perguntar "Permitir que o Node.js se comunique em redes..." na primeira vez que rodar `iniciar.bat`, marque **Rede Privada** e clique em Permitir.
4. Para o IP não mudar toda hora, reserve um IP fixo pra essa máquina no roteador (posso te explicar quando chegar nessa etapa).

## Acesso de fora da empresa (Cloudflare Tunnel)

Para o app do motorista na rua, o portal do cliente e o rastreio, o sistema precisa estar na internet com HTTPS. O mais simples é o **Cloudflare Tunnel** (grátis, sem abrir porta no roteador), com um domínio da empresa:

1. Conta grátis em cloudflare.com → adicionar o domínio → trocar os nameservers no registro.br pelos da Cloudflare (copie antes os registros DNS de site/e-mail que já existam).
2. Zero Trust → Networks → Tunnels → **Create a tunnel** (Cloudflared, nome "nexofrete") → Windows 64-bit: instale o `.msi` e rode, no Prompt **como administrador**, o comando `cloudflared.exe service install <código>` que a tela mostra (vira serviço do Windows).
3. **Public Hostname**: `sistema` + o domínio, Type **HTTP**, URL **localhost:3333**.
4. Em `backend/.env`, acrescente `TRUST_PROXY=loopback` e reinicie (o sistema passa a reconhecer o HTTPS do túnel e os limites de tentativas valem por pessoa, não pelo túnel).
5. Informe `https://sistema.seudominio.com.br` em **CT-e → Configuração → Endereço público** e em **Portal do cliente → Configurar**.

Só para testar, sem domínio: `cloudflared tunnel --url http://localhost:3333` (endereço `trycloudflare.com` temporário, muda a cada vez).

## Ligar o servidor sozinho ao ligar o computador

Se este computador é o servidor (o que roda o `iniciar.bat`), você pode fazer isso acontecer sozinho, sem precisar clicar em nada:

1. Dê dois cliques em **`configurar-inicio-automatico.bat`**
2. Pronto — da próxima vez que você ligar o computador e entrar no Windows, o servidor liga sozinho (numa janela minimizada na barra de tarefas)

Detalhes importantes:
- O PostgreSQL já costuma iniciar sozinho com o Windows (isso é configurado automaticamente na instalação dele) — então, combinando os dois, tudo fica de pé sem intervenção.
- Se quiser conferir se está tudo certo, clique na janela minimizada na barra de tarefas — deve mostrar "Servidor rodando!".
- Pra **cancelar** esse início automático no futuro: aperte `Windows+R`, digite `shell:startup` e apague o atalho "Sistema de Fretes - Servidor" que aparecer.

## Criar um atalho estilo "aplicativo" na Área de Trabalho

Em vez de abrir o navegador e digitar o endereço toda vez, você pode ter um ícone na Área de Trabalho que já abre o sistema direto (sem barra de endereço, sem abas — parece um aplicativo de verdade):

1. Dê dois cliques em **`criar-atalho-desktop.bat`**
2. Digite o endereço do servidor quando ele pedir:
   - `localhost` se esse for o próprio computador onde o sistema roda
   - o IP da rede (ex: `192.168.0.10`) se for outro computador
3. Pronto — vai aparecer um ícone **"Sistema de Fretes"** na Área de Trabalho

Cada usuário faz isso uma vez no computador dele. O login continua sendo necessário (por segurança), mas não precisa mais digitar nenhum endereço — é só abrir o ícone e entrar com email/senha.

Se o IP do servidor mudar no futuro, é só rodar o `criar-atalho-desktop.bat` de novo com o novo endereço (ele substitui o atalho antigo).

## Licença e ativação (proteção contra cópia)

Cada instalação só funciona **ativada com uma chave emitida por você**.
- A chave vale para **um computador** e **um CNPJ**. Copiar a pasta do sistema para outro computador, ou usá-la com outra empresa, não funciona.
- A chave é assinada digitalmente: não dá para inventar uma nem alterar a validade.
- Sem ativação, as telas vão para **ativar.html** e nada funciona: nem o rastreio, nem o app do motorista, nem as leituras automáticas.

**Ativar um cliente:**
1. Na instalação do cliente, a tela de ativação mostra o **código do computador**. O cliente copia e te envia.
2. No **seu** computador, em **Manutenção → Licença do sistema**, preencha cliente, CNPJ, código e validade (30 dias, 90 dias, 1 ano ou sem vencimento) e clique em **Gerar chave**.
3. Envie a chave (começa com `NXF1.`). O cliente cola na tela de ativação.

**O emissor de chaves só aparece no seu computador**, porque depende da sua **chave privada** em `backend/dados/licenciador/chave-privada.pem`. A pasta `dados` nunca vai nos pacotes nem no Git. Guarde uma cópia dessa chave em lugar seguro (pendrive, gerenciador de senhas): sem ela você não emite mais chaves e precisaria trocar a chave do sistema.

**No seu próprio computador** você não precisa de chave de ativação. Crie a pasta `backend\dados\licenciador` e coloque nela o arquivo `chave-privada.pem`. Confira se o nome não ficou `chave-privada.pem.txt`: no Explorador, ative **Exibir → Extensões de nomes de arquivos**. Em até 5 segundos a tela de ativação libera o sistema; é só recarregar a página. Em **Manutenção → Licença** aparece "Computador do licenciador" e o emissor de chaves.

Se a tela continuar pedindo ativação, abra-a **no próprio computador do servidor** e clique em **Sou o dono do sistema**: aparece a pasta exata que o servidor está usando (se for outra cópia do sistema, a chave está na pasta errada), os arquivos que ele achou nela e por que cada um não valeu (sem chave dentro, outro formato ou chave que não é o par deste sistema). O sistema aceita a chave com qualquer nome dentro da pasta `licenciador` (ex.: `chave-privada.txt`) e a pasta com L maiúsculo. Esse diagnóstico não aparece para quem acessa pela rede ou pelo túnel (`diagnosticoLicenciador` em `src/licenca.js`, só para pedido local em `/api/licenca/estado`).

**Validade:**
- 15 dias antes de vencer, aparece um aviso.
- Depois de vencida, há 7 dias de tolerância. Em seguida o sistema fica **só para consulta**: o cliente continua vendo os seus documentos fiscais, mas não emite nem altera nada até receber a chave nova.

**Seus dados de contato:** preencha `backend/licenca-contato.json` (nome, WhatsApp e e-mail). Com isso, a tela de ativação ganha os botões "Pedir pelo WhatsApp" e "Pedir por e-mail", já com o código da máquina na mensagem.

**Conferência pela internet (bloquear ou renovar à distância):**
- Ao gerar a chave, marque **Conferir pela internet** e informe o endereço do seu servidor de licenças (pasta `servidor-licencas` do repositório; o README dela explica como colocar no ar). O endereço fica gravado para as próximas chaves.
- O sistema do cliente confere sozinho ao ligar e a cada 6 horas. Em **Manutenção → Licença** aparece a última confirmação e um botão **Conferir agora**.
- No painel do servidor você **bloqueia** (com uma mensagem para o cliente), **desbloqueia**, muda a **validade** e anota. O cliente recebe a mudança na próxima conferência.
- Bloqueada, a licença deixa o sistema **só para consulta**. Ao desbloquear, volta ao normal sozinho, sem chave nova.
- Sem internet: avisa a partir de 3 dias sem conferir. Depois de **10 dias**, fica só para consulta até conseguir conferir de novo. O prazo conta da última confirmação, ou da emissão da chave se nunca conferiu, então colar a chave de novo não reinicia a contagem.
- As respostas do servidor são assinadas com uma **segunda chave privada**, só do servidor. Ninguém consegue montar um "servidor falso" que responda "ativa".

**Pacote ofuscado (dificulta mexer no código):** para instalar ou atualizar clientes, gere o .zip com o código do servidor embaralhado:

```
cd ferramentas/empacotador
npm install          (só da primeira vez)
npm run empacotar    → saida/Nexofrete-<versão>.zip
```

O pacote deixa de fora `dados`, `.env`, os testes e o próprio empacotador, e se recusa a empacotar se encontrar uma chave privada na pasta. Use o .zip para instalar no cliente ou em **Manutenção → Atualizar o sistema**. O código legível continua só com você (no Git).

**Limites (para saber o que esperar):** nenhuma proteção de software instalado no computador do cliente é impossível de quebrar. Um programador experiente, com tempo, consegue remover a verificação mesmo do código ofuscado. Juntas, a chave assinada, a conferência online e a ofuscação tiram a cópia do alcance de quem só "pegou a pasta" e tornam o desvio caro e trabalhoso. Para o restante, vale o contrato de licença de uso.

## Fuso do banco (Manutenção)

O sistema grava sempre no horário de Brasília, qualquer que seja o fuso do PostgreSQL (`TimeZone` fixado em cada conexão; troque com `DB_TIMEZONE` no `.env` só se a empresa for de outro fuso). Em versões antigas, com o PostgreSQL em UTC, a hora de autorização do CT-e/MDF-e ficava **3 horas adiantada**: o CT-e das 22h caía no dia seguinte (e, no último dia do mês, no mês seguinte).

Em **Manutenção → 🕒 Fuso do banco** o sistema mostra o fuso do PostgreSQL, o da sessão e compara a hora de autorização de cada CT-e/MDF-e com a hora do **protocolo da SEFAZ** (`dhRecbto`, que vem com fuso no XML). Se achar diferença, o botão **Corrigir pelo protocolo da SEFAZ** faz um backup e acerta só esses documentos, cada um pela hora do próprio protocolo. A conferência roda ao ligar; havendo documento errado, o aviso aparece no sino dos administradores. Depois de corrigir, gere de novo o livro dos meses já mandados ao contador e confira com ele.

## Telas leves (compressão e cache)

O servidor manda as telas comprimidas (brotli/gzip) e as páginas `.html` saem com cada script, estilo e imagem do sistema versionado pela impressão do conteúdo (`js/x.js?v=<hash>`), com cache de um ano; a própria página vai sem cache (confere a cada abertura). Ao atualizar o sistema, a impressão muda e o navegador baixa só o que mudou. As respostas JSON grandes da API também vão comprimidas. A lista de fretes do embarcador e a Visão geral só carregam quando a tela é aberta. Medido com internet de 4 Mbps/150 ms: 1ª abertura de 2,4 MB e 5,0 s para ~0,6 MB e 2,3 s; aberturas seguintes de 2,0 s para 0,3 s. Código em `src/estaticos.js`.

## Backup (faça antes de começar a usar)

Fica em **Manutenção → Backup automático**. Ligue o backup diário e preencha a **pasta de cópia**. O recomendado é uma pasta do OneDrive ou do Google Drive para computador, para a cópia subir sozinha para a nuvem. Se o computador do servidor queimar, o backup continua lá.

O backup é um arquivo **.zip completo**, conferido depois de gravado, que leva:
- o banco de dados inteiro;
- as fotos e assinaturas de entrega (app do motorista) e os anexos;
- a **chave do sistema** (`dados/config.json`). Sem ela, o certificado digital e as senhas guardadas não abrem num computador novo.

**Senha do backup (recomendada):** com ela, a chave vai protegida dentro do .zip, e uma cópia na nuvem não abre o certificado de ninguém. Anote a senha em lugar seguro: ela é pedida para restaurar num computador novo.

**Para restaurar num computador novo:**
1. Instale o Nexofrete.
2. Copie o .zip para `backend\dados\backups`.
3. Em Manutenção → Backups salvos → **Restaurar**, digite RESTAURAR e a senha do backup.
4. Reinicie o servidor.

Os backups antigos, que são só `.sql`, continuam restaurando normalmente.

**Zerar o banco de dados** (Manutenção, só administrador; `src/zerarBanco.js`, rotas `GET /api/manutencao/zerar/previa` e `POST /api/manutencao/zerar` com `confirmacao: "ZERAR"` e a senha do admin): faz o backup antes (falhou = não apaga), guarda o próximo número de CT-e/MDF-e/NFS-e de produção em `empresa`, e dá `TRUNCATE … RESTART IDENTITY` em todas as tabelas menos as que ficam sempre (usuários, perfis, empresa, `configuracao_*`, contas de e-mail, chaves de API, webhooks, modelos de ERP, feriados) e, se não marcar, os cadastros (transportadoras, tabelas de preço, clientes, parceiros, veículos, motoristas, filiais, centros de custo, contas bancárias...). Tabela que fica e aponta para uma que sai tem o campo limpo (ou, se for obrigatório, a apontada fica também) — nada é apagado em cascata sem querer. Também esvazia `dados/comprovantes-cte`, `comprovantes-coleta` e `anexos`.

## Criar login para os clientes e funcionários

Agora isso é feito direto pela tela: logado como administrador, vá em **Usuários → + Novo usuário**. Você escolhe o tipo:

- **Cliente**: só vê os próprios registros (informe o nome do cliente exatamente como aparece na coluna "Cliente")
- **Usuário interno**: você escolhe manualmente o que essa pessoa pode fazer (ver todos os registros, enviar XML, editar, excluir, gerenciar outros usuários)
- **Administrador**: acesso total (só o admin pode criar outro admin)

O campo **Função** (`#fFuncao`, datalist `#listaFuncoes`) sugere `FUNCOES_COMUNS` (em `public/js/dashboard.js`, mais de cem funções agrupadas por área), os nomes dos modelos de acesso (`Acessos.modelos()`) e as funções já gravadas nos usuários; aceita texto livre e é só informativo.

**Segurança das contas** (`src/segurancaContas.js`):
- **Sessões** (`sessoes`): cada login cria uma sessão e o JWT leva o `sid`; `autenticar` recusa sessão encerrada. Sair (`/api/auth/sair`), encerrar pela tela (`/api/auth/sessoes`), trocar a senha (as outras), senha trocada pelo admin, senha redefinida e usuário desativado encerram. Tokens antigos sem `sid` param de valer com `usuarios.sessoes_invalidadas_em`.
- **Política** (`configuracao_seguranca`: `senha_min`, `senha_variedade`, `bloqueio_tentativas`, `bloqueio_minutos`, `senha_validade_dias`, `exigir_2fa`): validada na criação, troca e redefinição; bloqueio por senhas erradas com aviso por e-mail aos admins; senha vencida liga o `trocar_senha` no login.
- **Esqueci a senha**: `POST /api/auth/esqueci` (resposta sempre igual) manda um código de 8 números (hash em `senha_redefinicoes`, 30 min, 5 tentativas, uso único); `POST /api/auth/redefinir`. Código em vez de link para não depender do `Host` do pedido.
- **2FA por aplicativo** (TOTP RFC 6238, sem biblioteca: `codigoTotp`/`verificarTotp`): segredo criptografado em `usuarios.totp_segredo`, QR Code em SVG, 8 códigos de recuperação (hash), passo usado guardado (sem repetição); 5 tentativas por login. `exigir_2fa` (`nao`/`admins`/`todos`): sem 2FA, a API responde 403 `configurar_2fa` (menos as rotas de configuração) e o login mostra a configuração. Rotas `/api/auth/2fa-app/*`, `/api/auth/usuarios/:id/seguranca`. Limite de tentativas por IP em `/verificar-codigo-2fa`, `/esqueci` e `/redefinir`.

**Cadastros básicos** (`src/cadastrosBasicos.js`, rotas `/api/cadastros-basicos/:tipo`, tela `public/js/cadastrosBasicos.js`, código **907**): um motor só para `fornecedores`, `ajudantes`, `conjuntos_veiculo` (cavalo + até 3 reboques), `produtos`, `tipos_mercadoria`, `departamentos`, `regioes_atendimento` (UFs, cidades CIDADE/UF, faixas de CEP, prazo, dias da semana; `regiaoDe()` = CEP > cidade > UF), `tipos_operacao` (CFOP estadual/interestadual, natureza, tpServ, tomador) e `condicoes_pagamento` (dias das parcelas; `vencimentos()`). Cada um é descrito em `DEFS` (campos, tipo, obrigatórios, quem edita) e a tela é montada a partir disso. Tipos de mercadoria, tipos de operação e condições de pagamento já vêm com os mais comuns. Todos entram no histórico de alterações.
Ligações: `contasPagar.completarCadastros()` liga o fornecedor (por id ou documento) e, com `condicao_pagamento_id`, gera as parcelas pelos dias da condição contados da competência; `entradas.js` grava o emitente da nota de entrada em `fornecedores`; a fatura vence pelo primeiro prazo da condição do cliente (`clientes.condicao_pagamento_id`); o prazo do CT-e é tabela > região > padrão (`cte/ocorrencias.js`) e a filial de entrega é cidade da filial > região > origem (`unidades.js`); o formulário do CT-e aplica o tipo de operação (CFOP, tpServ, tomador) e sugere produtos; o MDF-e aplica o conjunto do cavalo; o romaneio guarda `ajudante_ids` e, ao fechar, lança a diária de cada ajudante em contas a pagar (uma vez, `diarias_lancadas`); a cotação calcula peso/cubagem/valor pelo produto e usa o prazo da região; o usuário tem `departamento_id`.

**Histórico de alterações** (`alteracoes`, gatilhos `registrar_alteracao()` em fretes, usuários, perfis, transportadoras, parceiros, clientes, tabelas de preço e faixas, faturas e contas a pagar): o `autenticar` guarda o usuário num `AsyncLocalStorage` (`src/contextoUsuario.js`); o `src/db.js`, nas gravações dessas tabelas, passa `app.usuario` ao PostgreSQL (e limpa ao devolver a conexão), e o gatilho anota campo, antes, depois, quem e quando — sem usuário (rotinas automáticas), nada é anotado. Senhas viram `***`. Tela: `public/js/alteracoes.js`; rota `GET /api/alteracoes`; também no histórico do frete.

**LGPD** (`src/lgpd.js`, Manutenção » LGPD): consulta por titular (CPF/CNPJ, e-mail ou nome) em `FONTES`, exportação (JSON/Excel, registrada), anonimização por CPF só nos cadastros não obrigatórios (sem o usuário no contexto, para o histórico não guardar o que sai, e apagando o histórico daqueles registros), prazo de guarda (`configuracao_seguranca.lgpd_retencao_dias`: apaga `alteracoes` e os logs arquivados), aviso de privacidade (`GET /api/privacidade`, login e portal).

**Backup inteiro com senha** (`configuracao_backup.criptografar_tudo`): o .zip vira `.nxbk` (scrypt + AES-256-GCM, gravado em partes: `NXBK1` + sal + iv + dados + etiqueta). Restaurar pede a senha e abre num .zip temporário antes de mexer no banco. O backup também passou a levar `dados/comprovantes-coleta`.

**Acesso por tela** (`src/acessoTelas.js`; usuário interno): `TELAS` (área, nome, destinos do menu, abas, prefixos de rota, `leituraPara`/`leituraRotas`/`leituraLivre`, `chave` antiga) e `ACOES` sensíveis (método + rota). `usuarios.acesso_telas` (JSONB tela → `nenhum`/`consulta`/`opera`) e `acesso_acoes` (TEXT[]); o mesmo em `perfis_acesso.telas/acoes`. `middlewareAuth` chama `conferir()` em toda rota: nível da tela (GET e os POST de leitura `POST_LEITURA` valem como consulta) e a ação. As chaves `pode_emitir_cte`, `pode_ver_financeiro`, `pode_ver_auditoria`, `pode_ver_relatorios` e `pode_ver_sinistros` são derivadas da grade (`chavesDaGrade`) ao salvar. `migrar()` na subida dá a grade equivalente (`gradeDoLegado`) a quem não tinha. Menu: `Acessos.destinoBloqueado` (usado por `Navegar.acessivel`) esconde as telas "nenhum"; aviso "só consulta"; tela Hoje sem cartões de telas bloqueadas (`destinoBloqueado`). Catálogo: `GET /api/acesso/catalogo` (com `MODELOS` prontos por função: telas, ações e as permissões que continuam no formulário; "Começar de um modelo" no usuário e "A partir de um modelo" nos perfis). Relatório "quem pode o quê": `GET /api/perfis-acesso/relatorio` (`relatorio()`: usuários ativos admin/interno × telas, ações, chaves e filiais), na tela de Usuários com exportação para Excel.

**Perfis de acesso, módulos e filiais** (usuário interno):
- **Perfis de acesso** (`perfis_acesso`, rotas `/api/perfis-acesso`, tela `public/js/acessos.js`): nome + permissões + módulos bloqueados. O usuário guarda `perfil_acesso_id`; escolher o perfil no cadastro marca tudo; `PUT` no perfil copia para os usuários dele (menos administradores). O 2FA não faz parte do perfil; só o admin cria perfil com "Gerenciar usuários".
- **Módulos bloqueados** (`usuarios.modulos_bloqueados`): `MODULOS` em `src/permissoes.js` (operação, frota, armazém, faturamento, contas a pagar, bancos, fiscal, SAC, gerencial) liga cada módulo às rotas da API e às telas. `autenticar` recusa (403) a rota de módulo bloqueado (`moduloDaRota`); a tela esconde o menu e o "Ir para"; a Hoje tira os cartões. Só restringe: as permissões de base continuam valendo; admin nunca é bloqueado.
- **Filiais** (`usuarios.unidades_permitidas`, vazio = todas): `condicaoUnidades` filtra CT-e emitidos (origem, atual ou destino; abrir e ações de um CT-e de outra filial = 404), romaneios, contas a pagar (lista e resumo) e "Onde está a mercadoria". Documentos sem filial aparecem para todos.

**Links de download sem a senha de acesso.** Os links que abrem em outra aba (DACTE, XML, boleto, fatura, planilhas, anexos, imagens do mapa) não levam o token da sessão: na hora do clique a tela pede `POST /api/auth/ticket` (no portal, `POST /api/portal/ticket`) e troca o `?token=` por um ticket que só vale para aquele caminho, só GET, por 2 minutos (mapa da roteirização: 8 horas, só `/api/roteirizacao/mapa/`). O servidor recusa o token da sessão na URL e o ticket no cabeçalho. Na tela, isso fica em `public/js/linkSeguro.js` (cliques, nova aba, `window.open` e `LinkSeguro.ir(url)` para baixar na mesma aba); no servidor, em `src/ticketDownload.js`.

## Importar vários XML de uma vez

Na aba "Enviar XML" tem um botão **"Selecionar uma pasta inteira"** — escolha a pasta onde estão os XMLs de NF-e/CT-e e o sistema importa todos automaticamente, sem precisar clicar arquivo por arquivo.

## Boleto registrado (CNAB 240)

Bancos: **Banco do Brasil (001), Itaú (341), Bradesco (237), Santander (033), Caixa (104) e Sicoob (756)**.

**Antes de usar:**
1. Peça ao banco a **cobrança registrada com arquivo CNAB 240**.
2. Preencha em **Faturamento → 🏦 Boletos → Configuração** os dados do contrato: agência, conta, carteira, convênio/código do beneficiário e versão do layout.
3. Faça a **homologação**: gere um boleto de teste, mande a primeira remessa ao banco e espere a aprovação. Cada banco confere o boleto e o arquivo do jeito dele.

**No dia a dia:**
1. Na fatura, **🏦 Gerar boleto**. Ele sai junto com a fatura impressa e no e-mail (linha digitável no corpo, boleto no anexo), ao lado do PIX.
2. **Remessa:** em **🏦 Boletos**, **Gerar arquivo de remessa** e envie pelo internet banking.
   - A remessa leva os boletos novos e os **pedidos de baixa**.
   - O pedido de baixa é gerado sozinho quando a fatura é cancelada ou recebida por outro meio (PIX, depósito).
3. **Retorno:** todo dia, baixe o arquivo de retorno no internet banking e escolha-o na mesma tela.
   - Boletos **pagos dão baixa sozinhos** na fatura, com juros/multa e a tarifa anotados.
   - Também são tratados: registrados, rejeitados (com o motivo do banco) e baixados.
   - Reimportar o mesmo arquivo não baixa duas vezes.
4. **Prorrogar:**
   - Antes da remessa, o boleto é descartado e um novo é gerado com a data nova.
   - Depois da remessa, o sistema bloqueia, para não ficar diferente do que está no banco.

Juros ao mês, multa, protesto e baixa automática são configurados uma vez e vão no boleto e na remessa. O fator de vencimento já segue a regra nova da FEBRABAN (que voltou a 1000 em 22/02/2025).

## Tabela de frete por cliente

Lista de tabelas (Cadastros → Tabelas de Preço): coluna **Rastreamento** (`seloIntegracaoTransportadora` em `public/js/dashboard.js`), com os campos `integ_ssw`/`integ_ssw_dominio` (`transportadoras.rastreamento_ssw`), `integ_portal` (`lonngren` com `portal_chave`; `ldrio` com usuário e senha), `integ_link` (`url_rastreamento`) e `integ_edi_em` (último OCOREN em `edi_recebidos` com a mesma raiz de CNPJ) vindos de `GET /api/tabelas-preco`.

Cadastro de clientes (Cadastros » Clientes, `abrirCliente` em `public/js/dashboard.js`): dois cliques na linha abrem o `#painelFormCliente` numa janela (`clJanela`, `#modalCliente`), fechando com Esc, ✕ ou Fechar; estilo dos campos em `public/css/style.css`.

Trechos da tabela (`linhaFaixa` em `public/js/dashboard.js`): "Cidades dessa praça" é um `textarea` que cresce com o texto (`ajustarAlturaCidades`; quebras de linha viram vírgula em `lerFaixasDoFormulario`), com larguras mínimas nas colunas Origem, Destino, Região, Tipo de carga e Cidades.

Cada cliente pode ter a **tabela negociada dele**, como no SSW. Fica em **Cadastros → Tabelas de Preço**, na tabela da própria empresa.

- **⭐ Copiar para um cliente** (abra a tabela geral):
  - escolha o cliente e o **desconto ou acréscimo em %** (ex.: −8);
  - marque se vale para **todas as filiais** (mesma raiz de CNPJ);
  - marque se o % vale também para as taxas (pedágio, TDE, TDA, ad valorem, GRIS...).

  O sistema cria a tabela do cliente com todos os trechos, e depois dá para ajustar trecho por trecho.
- Também dá para preencher o **Cliente da tabela** em qualquer tabela. Em branco, é a tabela geral.
- **Como o preço é escolhido:**
  - na **cotação**, no **CT-e** (botão "Calcular pela tabela"), no rascunho de CT-e que vem da NF-e/coleta e no prazo de entrega, o sistema usa primeiro a tabela de **quem paga o frete (tomador)**;
  - destino que não está na tabela do cliente usa a **tabela geral**, com aviso na explicação do cálculo;
  - a tabela de um cliente **nunca** é usada para outro.
- Na lista de tabelas, as de cliente aparecem com ⭐ e o nome do cliente. O filtro "Só as de clientes ⭐" mostra todas.

### Reajuste de tabelas em lote

Botão **📈 Reajuste em lote** em Cadastros → Tabelas de Preço (`public/js/reajusteTabelas.js`; regras em `src/reajusteTabelas.js`):

- **Filtro:** transportadora, gerais/de clientes, cliente (CNPJ exato ou tabela por raiz), UF de destino, inativas opcionais; tabelas desmarcadas na prévia vão em `excluir`.
- **Grupos** (`GRUPOS`): `frete` (faixas `valor_por_kg`/`valor_kg_excedente` e `excedente_por_kg`), `minimos` (`frete_minimo` dos trechos e `valor_minimo`), `taxas` (pedágio, TDE, TDA, TRT, despacho, GRIS mínimo, pallet, descarga) e `percentuais` (ad valorem e GRIS, desligado por padrão). Arredonda com as casas da coluna.
- **Aplicar:** guarda a foto de cada tabela em `tabelas_preco_versoes` ("antes do reajuste"), anota nas observações e, com "renovar a validade", grava `tabelas_preco.vigencia_desde` (a validade em meses passa a contar daí: lista e aviso de tabela vencendo).
- **Agendar:** vigência futura fica `agendado` em `reajustes_tabela`; `agendar()` (na subida e de hora em hora) aplica os que chegaram na data, com o filtro de então.
- **Desfazer:** volta os valores das fotos (`versoes`), pulando a tabela editada depois (`atualizado_em` > `aplicado_em`) e recusando se houver reajuste mais novo nas mesmas tabelas. Cancelar só no agendado.
- **Rotas:** `POST /api/tabelas-preco/reajustes/previa`, `GET|POST /api/tabelas-preco/reajustes`, `POST /api/tabelas-preco/reajustes/:id/desfazer`, `DELETE /api/tabelas-preco/reajustes/:id` (todas com "Gerenciar tabelas de preço").

## Menu por área e tela "Hoje"

- **Ícones e trilha** (`js/icones.js`): ícones de linha (traço, estilo Lucide/ISC) em `Icones.svg(nome)`; o menu (`js/menuRecolher.js`) põe o ícone nos grupos (`data-grupo`) e nos itens do alto, e os subitens ficam só com o texto; os títulos `.cabecalho-pagina h2` trocam o emoji pelo ícone do grupo de onde a tela foi aberta; abas `.cte-aba` sem emoji; botões `.btn` com emoji conhecido (`POR_EMOJI`) ganham o ícone (refeito quando o texto do botão muda); trilha `#trilhaTopo` (Bloco › Grupo › Tela) a cada `tela-mudou`. Também tira o emoji dos títulos de seção (`h2`–`h4`, `.vg-titulo`, `summary`, `.familia-aba`...), troca o dos ícones de cartão (`.kpi-header`, `.vg-fat-kpi-ic`, `.vg-etapa-topo`) por ícone num quadradinho (`.kpi-ic`), tira dos botões o emoji sem ícone equivalente e monta o rodapé do menu como barra de ícones (`.rodape-menu`; o texto fica no botão, escondido, para os scripts que o atualizam). Faturamento (`js/faturamento.js`): as abas se dividem por área (`AREA`: faturas/afaturar/extras = Faturamento; resumo/boletos/regua/config = Contas a receber), com o título de cada uma.
- **Menu único, por área** (`public/dashboard.html`, `js/menuTransporte.js`): no alto Hoje/Início, Mensagens e Agenda; depois os blocos (`.nav-bloco`) **Operar** (🚚 Operação, 📦 Fretes contratados, 🚧 Pátio e portaria, ⚖️ Auditoria de fretes, 🌐 Clientes), **Finanças** (💰 Financeiro: contas a receber, boletos, régua, contas a pagar, pagamento de fretes, acertos, comissões, caixa e bancos; 🧾 Faturamento: faturas, a faturar, serviços extras; 🧮 Fiscal e contábil), **Gestão** (🔧 Frota, 🏆 Transportadoras, 📊 Painéis e BI) e **Administração** (📇 Cadastros, ⚙️ Configuração). Cada grupo termina com o subtítulo `.nav-subtit` "Relatórios" e os relatórios da área; bloco, grupo e subtítulo sem item visível para o usuário somem. As telas da transportadora (TMS) e do embarcador ficam no mesmo menu (a antiga chave TMS | Embarcador saiu). Subitens `.nav-tsub`: `data-ir` (+ `data-aba`) abre uma página, `data-subaba` uma tela de Relatórios e `data-familia` um grupo de telas parecidas. Os itens escondidos `.nav-no-grupo` guardam a permissão de cada página.
- **📇 Cadastros** (grupo logo abaixo de Operação): um subitem por cadastro, abrindo a aba certa — `t:cadastros:<subpagina>` (Clientes, Transportadoras, Tabelas de preço, Usuários, Empresa), `t:cadastros-basicos:<tipo>` (`data-cb-aba`; `Navegar.ir` espera as abas aparecerem, porque a tela as monta depois de abrir) e `t:emissao-cte:frota` (Veículos e motoristas). Os itens `navCadastros` e `navCadastrosBasicos` ficam escondidos (`nav-no-grupo`) só para guardar a permissão; aba escondida pela tela (`oculto`) some do menu.
- **Telas parecidas juntas** (`js/familias.js`, `window.Navegar`): Painel de indicadores (300 / 309 / 310), Auditoria de frete (330 / 321 / 323), NF-e × CT-e (322 / 320) e Parceiros, ranking e escolha (065 / 319 / 313) são um item só no menu, com uma barra no alto da tela para trocar entre elas (só as que o usuário pode abrir). Destinos no formato `p:<página>`, `t:<página>:<aba>` e `r:<subaba>`.
- **Regras únicas:** duplicidade de documentos em `src/duplicidade.js` (auditoria de frete e `/api/fretes/relatorios/duplicidades`: CT-e = número sem zeros + raiz do CNPJ da transportadora; NF-e = número sem zeros + emitente da chave ou `emitente_cnpj`; fora CT-e cancelado, CT-e a mais da mesma nota e notas cobertas por CT-e de várias notas) e alíquota interestadual do ICMS em `src/icmsCte.js` (usada também por `calculoFrete.js`).
- **Módulos da empresa** (Cadastros → Empresa → *Módulos usados pela empresa*): **tudo** (padrão), **só transportadora** (somem as telas do embarcador) ou **só embarcador** (somem Hoje, Operação, Frota, Clientes, o financeiro da transportadora, Filiais e Configuração fiscal; abre na Visão geral, que no menu vira "Início"). Esconde do menu, do "Ir para" e da Hoje; não mexe em permissões. Coluna `empresa.modulos`; na tela, `public/js/modulos.js` marca `html[data-modulos]` e os itens com `data-modulo` somem pelo CSS.

- **🏠 Hoje** (código **000**) é a primeira tela de quem emite CT-e ou cuida do financeiro. Ela mostra, por área, o que precisa de atenção:
  - **Operação:** CT-e rejeitados ou com erro, rascunhos, entregas atrasadas, com ocorrência ou previstas para hoje, coletas a programar, cotações pedidas no portal e MDF-e em aberto.
  - **Financeiro:** faturas vencidas e a receber na semana, CT-e a faturar, contas a pagar vencidas, de hoje e da semana, boletos rejeitados, extrato a conciliar, saldo em caixa e bancos e falha no envio ao contador.
  - **Frota:** manutenção vencida e vencendo, CNH vencendo e veículos na oficina.
  - Vermelho é para resolver já, amarelo é para hoje e azul é só para saber.
  - Cada cartão abre a tela certa **já filtrada**. A tela se atualiza sozinha a cada 5 minutos.
- **Menu em grupos**, com os mesmos números do "Ir para": o grupo da tela aberta abre sozinho. Os que você abrir à mão ficam abertos, e o navegador lembra.
- **Recolher o menu:** a seta redonda na borda do menu deixa só os ícones (a tela ganha espaço). Recolhido, passar o mouse abre o menu por cima, sem empurrar o conteúdo; o nome de cada tela aparece ao parar o mouse no ícone. O navegador lembra a escolha (`js/menuRecolher.js`; aplicada antes de desenhar em `js/tema.js`).
- **Cores pelo tema:** o menu segue o tema escolhido (claro ou escuro), com o logo na cor certa — as cores ficam nas variáveis `--lat-*` de `css/style.css`.
- **No celular**, o menu vira uma gaveta: o botão **☰ Menu** abre, e escolher a tela fecha.
- **Filtro de período igual em todas as telas** (Painel gerencial e Margem, Frota, Fiscal e contabilidade, Movimentação do caixa, Ocorrências e Coletas):
  - Tem um atalho (Este mês, Mês passado, Últimos 30 dias, Últimos 3 meses, Este ano…) e as datas "de" e "até". Aplica na hora, sem botão "Filtrar".
  - Cada tela lembra a última escolha neste navegador. Os atalhos acompanham o calendário ("Este mês" vira o mês novo sozinho). Datas escolhidas à mão ficam como estão.

## Atalhos para trabalhar rápido (quem vem do SSW)

- **Ir para… (Ctrl+K ou F2)**, em qualquer tela: digite o **código da tela** e aperte Enter. Também dá para digitar parte do nome ("fatura", "abastecimento", "novo cte").
  - O código aparece ao lado de cada item do menu.
  - **999** mostra a lista completa por área (dá para imprimir e deixar ao lado do computador).
  - Os últimos destinos usados aparecem primeiro.
  - Cada usuário só vê as telas que tem permissão de abrir.
- **Como os códigos são formados:** o primeiro número é a **área**. Na mesma área, o número logo depois do da tela abre o formulário de **novo** (001 Coletas → 002 Nova coleta).
  - **0xx Operação:** 000 Hoje · 001 Coletas · 002 Nova coleta · 010 Cotações · 011 Nova cotação · 020 CT-e · 021 Novo CT-e · 025 MDF-e · 030 NFS-e · 031 Nova NFS-e · 040 Romaneios · 041 Ocorrências de entrega · 045 Monitoramento (mapa) · 050 Conferência (bipagem) · 051 Etiquetas · 055 Armazém · 060 Onde está a mercadoria · 061 Transferências · 065 Parceiros e redespacho · 066 Paletes · 070 EDI · 080 Portal do cliente · 090 SAC (chamados)
  - **1xx Financeiro:** 100 Faturas · 105 A faturar · 101 Contas a receber · 102 Boletos · 103 Régua de cobrança · 104 Serviços extras · 110 Contas a pagar · 111 Nova conta a pagar · 120 Acerto de viagem · 125 Comissões · 130 Pagamento de fretes (embarcador) · 140 Fiscal e contabilidade · 141 Pacote do contador · 142 Notas de entrada · 143 NF-e contra o CNPJ · 144 GNRE · 150 Caixa e bancos · 151 Conciliação bancária · 152 Fluxo de caixa · 153 Importar extrato (OFX)
  - **2xx Frota:** 200 Custos e alertas · 201 Abastecimentos · 202 Novo abastecimento · 210 Manutenções · 211 Nova manutenção · 220 Veículos e motoristas · 230 Documentos · 240 Pneus · 250 Jornada · 270 Painel de férias · 271 Programação de férias · 272 Funcionários
  - **3xx Relatórios e painéis** (cada um no grupo da sua área no menu): 300 Painel gerencial · 301 Margem por CT-e e cliente · 302 Centros de custo · 309 Indicadores · 310 a 323 Relatórios · 324 Relatórios de entregas · 325 Desempenho das transportadoras · 326 Relatórios NF-e × CT-e · 327 Relatórios de auditoria · 328 Relatórios de rotas e operação (transportadora) · 329 Relatórios financeiros (fretes) · 330 Auditoria de frete · 331 Relatórios de planejamento · 332 Relatórios operacionais
  - **4xx Fretes contratados:** 400 Visão geral · 401 Enviar XML · 405 Pedidos · 406 Pré-notas fiscais · 407 Relatórios de pedidos · 408 Mesa de operação · 409 Antecipados · 411 Pedidos por referência · 402 Todos os registros (antiga, fora do menu, só pelo Ctrl+K) · 403 Consulta de notas · 404 CT-e recebidos · 410 Sinistros · 420 Painel do pátio · 421 Portaria (check-in) · 422 Agendamentos do pátio · 423 Docas e regras · 424 Ordens de coleta e descarga · 425 Painel de expedição · 426 Kanban gerencial · 427 Minha doca · 430 Embarques · 431 Pré-conhecimentos · 432 Cargas fracionadas · 433 Capacidade das transportadoras
  - **5xx Comunicação:** 500 Mensagens · 501 Agenda
  - **9xx Sistema:** 900 Cadastros · 901 Filiais · 902 Configuração fiscal · 903 Manutenção (aba Sistema) · 904 Integrações (aba da Manutenção) · 905 Transportadoras contratadas · 906 Tabelas de preço · 907 Cadastros básicos · 908 Usuários · 909 Empresa · 910 Clientes · 911 Fornecedores · 912 Veículos e motoristas · 913 Conjuntos · 914 Ajudantes · 915 Produtos · 916 Tipos de mercadoria · 917 Regiões de atendimento · 918 Tipos de operação · 919 Condições de pagamento · 920 Departamentos · 990 Modo compacto · 991 Tema · 999 Lista de códigos
- **Modo compacto** (botão no menu lateral, ou código 990): menos espaço e letra menor, para ver mais linhas na tela. Fica salvo naquele computador.
- **Nos formulários** (janelas de cadastro e lançamento):
  - **Enter** passa para o próximo campo, como o Tab;
  - **Ctrl+Enter** aciona o botão principal (Salvar, Lançar, Transmitir);
  - nos campos de texto longo, o Enter continua quebrando linha.

## Margem por CT-e e por cliente

Em **Painel gerencial → 💹 Margem por CT-e e cliente** (mesmo período escolhido no topo do painel).

**Como cada documento é calculado** (CT-e e NFS-e):
- **Receita do frete** − **ICMS** do CT-e / **ISS** da NFS-e − **outros impostos** (% configurado: PIS, COFINS, IR, CSLL) − **seguro** (% do valor da mercadoria).
- − **custo da viagem**: o custo lançado no MDF-e (à mão ou pelo acerto de viagem), ou o acerto do romaneio de entrega / da transferência entre filiais. É dividido entre os CT-e da viagem pelo **peso** (sem peso, pela receita).
- − **frota própria**: combustível e manutenção do caminhão no período, divididos pelo peso que ele levou (pelo MDF-e, romaneio ou transferência). O combustível pago pelo motorista não entra aqui, porque já está no acerto.
- = **margem** em R$ e em %, colorida conforme a **meta de margem**.

**Na tela:**
- **Por cliente** (quem paga o frete): receita, custos, margem, % e frete/kg contra custo/kg. Os que estão abaixo da meta aparecem destacados. Clicar no cliente filtra os documentos dele.
- **Documentos:** filtros de margem negativa, abaixo da meta e **sem custo lançado** (a margem desses aparece maior do que é).
- **Demonstrativo do período:** receita, impostos, custos, margem de contribuição, despesas da empresa (salários, aluguel, administrativo, seguro e outros, de Contas a pagar) e **resultado**.
- **Avisos:** documentos sem custo, combustível possivelmente contado duas vezes (lançado à mão no MDF-e e também nos abastecimentos), custos sem CT-e para dividir.
- **⬇ Planilha:** abre no Excel com a margem de cada documento.
- **⚙ Percentuais e meta** (administrador): impostos sobre o faturamento (peça ao contador), seguro e meta de margem.

## Frota: abastecimento, manutenção, documentos, pneus e jornada

Em **Operação de Transporte → 🔧 Frota** (quem emite CT-e ou vê o financeiro). Usa os veículos de **🚛 Veículos e motoristas**.

**Abastecimentos** (＋ Abastecimento): veículo, km do hodômetro, combustível (diesel S10/S500, ARLA 32, gasolina, etanol, GNV), litros, valor, posto e se completou o tanque.
- **Consumo (km/l)** medido de tanque cheio a tanque cheio. Os abastecimentos parciais entram no trecho seguinte, e o ARLA fica fora da conta.
- O sistema recusa km que volta para trás e preço por litro fora do normal.
- Com o **consumo esperado** do veículo ("Ajustar" no painel), avisa quando a média fica 15% abaixo (vazamento, pneus, desvio).
- **Pagamento:**
  - **à vista**: entra em Contas a pagar já pago;
  - **a prazo**: conta em aberto com vencimento;
  - **motorista pagou**: despesa no acerto de viagem aberto;
  - **já lançado / cartão frota**: só registra.

**Manutenções** (＋ Manutenção): preventiva ou corretiva, agendada → na oficina → concluída. Lance peças e serviços (quantidade × valor) ou só o total, a oficina e a NF/OS.
- **Ao concluir:** o custo vai para Contas a pagar (à vista ou a prazo, parcelado), o km do veículo é atualizado e os itens do plano preventivo marcados recomeçam a contar.
- **Ao excluir:** as contas geradas saem (se não tiverem pagamento) e o plano volta como estava.

**Plano preventivo:** cada item vence por km e/ou por tempo, o que vier primeiro, com aviso antes.
- Exemplos: troca de óleo a cada 20.000 km ou 180 dias, licenciamento a cada 365 dias, aferição do tacógrafo a cada 2 anos.
- "✨ Plano sugerido" cria os itens mais comuns num veículo. Ajuste pelo manual do fabricante.

**📄 Documentos** (código **230**): validade dos documentos de cada veículo (CRLV/licenciamento, RNTRC, aferição do tacógrafo, seguro, CIV/CIPP, AET, vistoria) e de cada motorista (CNH, exame toxicológico, MOPP, exame médico, cursos).
- Situação: vencido (vermelho), vencendo dentro do aviso (amarelo, padrão 30 dias, ajustável por documento) e os obrigatórios ainda não cadastrados (tracejado). A tela Hoje avisa vencidos e vencendo.
- Documento vencido do veículo ou do motorista (CRLV, RNTRC, tacógrafo, CIV, CNH, toxicológico, MOPP) **barra a transmissão do MDF-e** e aparece em vermelho no romaneio.
- A CNH segue sincronizada com o cadastro do motorista (a validade que já existia virou documento).

**🛞 Pneus** (código **240**): cada pneu pelo **número de fogo**, com marca, medida, DOT, vida (recapagens), valor e sulco.
- **Mapa do veículo** por eixo (1º eixo simples, os demais duplos; reboque todo duplo; estepes) — ajuste o número de eixos. Clique na posição vazia para montar, no pneu para rodízio, medir sulco, desmontar, recapar ou sucata.
- **Rodízio** troca os dois pneus quando a posição de destino está ocupada. Montagem e desmontagem pedem o km do veículo: os km rodados de cada montagem somam no pneu.
- **Recapagem**: na volta, o valor soma no custo do pneu (com vencimento, vira conta a pagar na categoria Pneus) e o pneu ganha uma vida.
- **Custo por km** = (compra + recapagens) ÷ km rodados. Sulco até 3 mm em amarelo e abaixo de 1,6 mm (limite legal) em vermelho; a tela Hoje avisa os montados com sulco baixo. Histórico de cada pneu com todos os movimentos.

**⏱ Jornada** (código **250**), pela Lei 13.103/2015:
- O motorista marca no **app do romaneio**: Dirigindo, Carga/descarga, Esperando, Pausa, Refeição e Encerrar (com a hora do servidor e a localização). O app mostra jornada, direção, direção contínua e refeição, e avisa perto das 5h30 dirigindo.
- O sistema soma direção, trabalho, espera (não conta na jornada), refeição e pausas, calcula as **horas extras** (acima de 8h) e avisa: direção contínua acima de 5h30 sem 30 min de descanso (o descanso pode ser fracionado), jornada acima de 10h, refeição menor que 1h em jornada acima de 6h, menos de 11h entre jornadas e jornada esquecida aberta.
- O escritório pode lançar a jornada de quem não usa o app e incluir/apagar marcações (fica o nome de quem ajustou). **Espelho do mês** por motorista para imprimir e assinar. A tela Hoje avisa jornadas abertas com alerta.
- O motorista é identificado pelo CPF do romaneio (campo documento); sem CPF, pelo nome.

**Custos e alertas:** por veículo e no período, mostra km rodados, litros, média km/l, combustível, manutenção e **custo por km**. Também lista o que está vencido ou vencendo no plano, os veículos na oficina, as manutenções agendadas para a semana, o consumo alto e as CNH vencendo.

## NFS-e do frete municipal (Padrão Nacional)

Frete com coleta e entrega no **mesmo município** não leva CT-e: é serviço de transporte municipal (item 16.02 da LC 116), com **ISS**, e sai em **NFS-e**. O sistema emite pelo **emissor nacional** (Sistema Nacional NFS-e, leiaute 1.01), com o mesmo certificado A1 do CT-e.

**Antes de usar** (administrador, em **Emissão de CT-e → 🧾 NFS-e → ⚙ Configurar**):
1. Confirme com a prefeitura ou o contador que o município da empresa aderiu ao **emissor nacional**. Município com sistema próprio que não aceita o nacional precisa de outra integração.
2. Preencha a **inscrição municipal**, a **alíquota do ISS** e, se for o caso, o código de tributação municipal.
   - O código nacional padrão é **160201** (outros serviços de transporte de natureza municipal).
3. Comece em **homologação** (produção restrita), emita algumas notas de teste e só depois mude para **produção**.

**No dia a dia:**
- **＋ Nova NFS-e**: tomador (busca no cadastro de clientes), descrição, valor do frete, desconto e se o cliente **retém o ISS**.
- **Pelo CT-e:** ao transmitir um CT-e com origem e destino na mesma cidade, o sistema pergunta se quer trocar por NFS-e. O rascunho vira NFS-e com o tomador, o endereço, o valor e as NF-e transportadas. Depois de autorizada, o rascunho de CT-e é apagado.
- **Transmitir:** a nota volta com número, chave de 50 dígitos e o ISS calculado pelo Sistema Nacional. Se a resposta se perder, "Tentar de novo" confere antes se a nota já existe (não duplica).
- **DANFSe** para imprimir/PDF, **XML** e **cancelamento** (com motivo).
- A NFS-e autorizada entra em **Faturamento → A faturar** junto com os CT-e do mesmo cliente. Com ISS retido, a fatura cobra o valor líquido.
- Não dá para cancelar uma NFS-e que está numa fatura: cancele a fatura antes.
- O resumo mostra o **ISS a recolher no mês** (guia do município) e o retido pelos clientes.

No modo demonstração, a NFS-e é simulada no próprio servidor (nada vai ao governo).

## Portal do cliente (embarcador)

Página própria para o cliente da transportadora: **`/portal.html`** (funciona no celular). O acesso é separado dos usuários do sistema: um login do portal não abre nada do sistema interno.

**Liberar um cliente** (administrador): **Operação de Transporte → 🌐 Portal do cliente → ＋ Novo acesso**.
- Escolha o cliente, os CNPJ/CPF dele (ou marque "todas as filiais" para a raiz do CNPJ), o nome e o e-mail de quem vai usar.
- O sistema gera uma **senha provisória** (aparece uma vez só). No primeiro acesso o cliente cria a própria senha.
- "Nova senha" e "Desativar" derrubam na hora quem estiver conectado.
- Desmarque "vê valores" para quem só acompanha entregas (expedição, SAC do cliente).

**O que o cliente vê:**
- **Início:** cargas em andamento, atrasadas, % de entregas no prazo (30 dias), frete do mês, faturas em aberto e as últimas movimentações.
- **Cargas** em que ele aparece (remetente, destinatário, expedidor, recebedor ou pagador): situação, previsão, histórico, **DACTE, XML, foto do comprovante e assinatura**. Busca por NF, CT-e ou cidade. **XML do período** num .zip, para o fiscal dele.
- **Valores do frete** só nos CT-e em que ele é o **pagador**.
- **Quem não vê valores** (acesso sem "vê valores", ou CT-e pago por outra empresa): o DACTE sai **sem os valores do frete** (componentes, total, valor a receber e ICMS; R$ nas observações vira `R$ ***`) e o **XML não fica disponível** — nem avulso nem no .zip do período —, porque o XML assinado traz os valores e não pode ser alterado. O .zip só leva os CT-e que ele paga. O botão do .zip some para acesso sem "vê valores".
- **Financeiro:** faturas em que ele é o pagador, com a fatura impressa, o **boleto** e a linha digitável para copiar.
- **Endereço de coleta do acesso:** no "Novo acesso", escolher o cliente do cadastro preenche também o endereço de coleta (razão social, IE, endereço, cidade com IBGE, UF, CEP, telefone); fora do cadastro, busca na Receita pelo CNPJ. Sem endereço no acesso, o portal usa o cadastro de clientes ou o último CT-e em que o cliente foi remetente (CEP gravado no campo do bairro volta para o CEP).
- **Pedir coleta:** "Coleta no meu endereço" já vem preenchida (com "Alterar" só para essa coleta); **"Coleta reversa"** busca em outro local (fornecedor, cliente dele) e entrega na empresa dele, com frete a pagar pelo destinatário (`tomador = destinatario`); aparece com a etiqueta "Reversa".
- **Coletas:** pede coleta. Ela cai em Coletas com o canal "🌐 Portal" e ele acompanha cada etapa (pedida → programada → saiu para coletar → coletada), com data do pedido, data agendada e horário, saída, hora da coleta, **motorista e veículo com a placa** (do romaneio em que a coleta foi programada; sem documento nem telefone do motorista), volumes pedidos e coletados, quem entregou e o CT-e gerado.
- **Visual:** entrada com a marca da transportadora, cabeçalho com o usuário, abas com ícones, indicadores e cartões coloridos pela situação; tema claro/escuro e celular.
- **Cotações:** pede cotação e aprova ou recusa pelo portal.
  - Com a **cotação automática** ligada (⚙ Configurar), o preço da tabela sai na hora.
  - Desligada, o pedido aparece em Cotações, filtro **"🌐 Do portal"**. A equipe clica em **Calcular o preço**, salva, e a cotação fica para o cliente aprovar.

**Para o cliente acessar de fora da empresa**, o servidor precisa estar publicado na internet com HTTPS (domínio próprio ou redirecionamento de porta + certificado). Informe esse endereço em **⚙ Configurar**. Com ele:
- o sistema manda o acesso por e-mail;
- o cliente recupera a senha sozinho ("Esqueci a senha", com link que vale 1 hora).

CT-e de demonstração só aparecem no portal enquanto a empresa está no modo demonstração.

## Comissão de vendedores

**Financeiro → 🤝 Comissões** (código **125**).

- **Vendedores:** cada um tem o percentual e a base de cálculo.
  - **Sobre o recebido:** só entra quando a fatura do cliente é quitada. É o padrão.
  - **Sobre o faturado:** entra quando o CT-e é autorizado.
- **Carteira de clientes:** liga cada cliente (quem paga o frete) a um vendedor, com percentual próprio se quiser. Salva na hora.
  - Na apuração dá para trocar o vendedor de um CT-e específico.
- **Apuração do período:** documentos de cada vendedor, base, percentual e comissão. Avisa quando há recebimento de cliente sem vendedor.
- **Fechamento:**
  - Vira uma conta a pagar (categoria Comissão, no centro de custo Comercial) com o vencimento escolhido.
  - Cada documento é comissionado uma vez só.
  - CT-e cancelado ou substituído depois de comissionado volta como **estorno** no fechamento seguinte.
  - **Cancelar o fechamento** devolve os documentos para a apuração. Só dá se a comissão ainda não foi paga.
- A **Margem por CT-e e cliente** passa a descontar a comissão (estimada pelo percentual de cada cliente).

## Centros de custo

**Gestão → 🎯 Centros de custo** (código **302**).

- **Tipos:** filial, veículo, rota, comercial, administrativo e outro.
  - O botão **⚡ Criar automático** cria um centro para cada filial e cada veículo, mais Comercial e Administrativo.
  - As contas a pagar antigas são classificadas pelo veículo (abastecimento, manutenção, acerto) ou pela filial.
- **Nas contas a pagar:**
  - Campo "Centro de custo". Em branco, a conta pega o centro do veículo ou da filial sozinha.
  - Abastecimento, manutenção e acerto de viagem pegam o centro do veículo.
- **Resultado por centro:** receita (CT-e e NFS-e pela filial de origem; sem filial, vai para a matriz) − despesas (contas a pagar pelo vencimento), com o detalhe por categoria.
  - O botão "Contas" de cada centro abre as contas para conferir e mover de centro, inclusive as que estão sem centro.

## Régua de cobrança

**Faturamento → 📣 Régua de cobrança** (código **103**). Manda lembretes das faturas em aberto, sozinha, uma vez por dia a partir da hora escolhida.

- **Etapas** em dias em relação ao vencimento. O padrão é 3 dias antes, no dia, 3 dias depois e 10 dias depois.
  - Cada etapa tem assunto e mensagem editáveis, com as variáveis {cliente} {fatura} {valor} {vencimento} {quando} {dias} {empresa} {contato}.
  - **{quando}** é calculado no dia do envio: "vence em 3 dias", "vence amanhã", "vence hoje", "venceu há 5 dias".
- **Canais:**
  - **E-mail:** a fatura com o boleto e o PIX, com a mensagem da etapa em cima. Dá para mandar cópia para o financeiro.
  - **WhatsApp:** a mensagem com o PIX copia e cola e a linha digitável do boleto. Precisa do WhatsApp configurado em Manutenção.
- **Regras:**
  - Cada etapa vai uma vez por fatura e canal. O lembrete mandado à mão conta como enviado.
  - A régua para quando a fatura é paga, seja pela baixa, pelo retorno do boleto ou pela conciliação do extrato.
  - Lembrete de antes do vencimento não sai depois que a fatura venceu.
  - Etapa que passou há mais de N dias (a "janela") não é mandada atrasada. Assim, ao ligar a régua, quem está 60 dias vencido não recebe "vence em 3 dias".
  - Envio com erro tenta de novo no dia seguinte. Canal desligado ou sem contato é só pulado.
- **Exceções:**
  - **Cliente pausado:** acordo, ou paga por outro meio.
  - **E-mail ou WhatsApp de cobrança próprio do cliente:** usado no lugar do e-mail da fatura.
  - **Pagamento prometido:** pausa só aquela fatura até uma data, pela seção 📣 Cobrança da fatura.
- **Hoje:** mostra o que sai no dia, quem está sem contato e o que está pausado. Também tem "✉ Lembrar" para mandar na hora e "Mandar os de hoje agora".
- **Histórico:** cada envio, com o canal, o destinatário, a situação e quem mandou.
- Na tela **Hoje**: lembretes do dia, faturas sem contato de cobrança e faturas vencidas há mais de 30 dias.

## Caixa e bancos (conciliação bancária e fluxo de caixa)

Menu **Operação de Transporte → 🏦 Caixa e bancos** (códigos **150** contas, **151** conciliação, **152** fluxo de caixa e **153** importar extrato). Pede a permissão de ver o financeiro.

- **Contas e saldos:** cada conta bancária e o caixa (dinheiro), com o saldo de um dia (o do extrato).
  - A partir dessa data, o saldo é calculado assim: saldo inicial + recebimentos de faturas − pagamentos de contas + lançamentos avulsos.
  - A primeira conta de cada tipo assume os recebimentos e pagamentos já lançados desde essa data: o que foi em dinheiro vai para o caixa, o resto para o banco.
- **Conta no recebimento e no pagamento:** ao dar baixa numa fatura ou numa conta a pagar, escolha a conta.
  - Sem escolha, dinheiro vai para o caixa e o resto para a conta padrão.
  - Retorno de boleto e abastecimento pago à vista também caem na conta padrão.
- **Conciliação (extrato OFX):** no internet banking, exporte o extrato em OFX e importe.
  - Aceita OFX 1.x e 2.x. Importar o mesmo período de novo não duplica nada.
  - O que já estava lançado (boleto baixado pelo retorno, PIX recebido, conta paga) é conciliado sozinho quando o valor e a data batem sem dúvida.
  - O resto vem com uma sugestão:
    - baixar a fatura de mesmo valor (★ quando o histórico cita o cliente ou o CNPJ);
    - pagar a conta de mesmo valor;
    - lançar como tarifa ou rendimento.
  - Marque as sugestões certas e clique em **Confirmar marcadas**, ou escolha linha a linha.
  - **Desfazer** estorna a baixa ou exclui o lançamento que a conciliação criou.
  - O quadro de cima compara o saldo do banco (do último extrato) com o do sistema na mesma data.
- **Lançamentos avulsos e transferências:** tarifa, rendimento, aporte ou retirada dos sócios, despesa paga no caixa, saque e depósito entre contas.
- **Movimentação:** lançamentos da conta no período, com o saldo dia a dia e a marca do que já foi conferido com o extrato.
- **Fluxo de caixa (30/60/90 dias):** saldo de hoje + faturas a receber − contas a pagar, semana a semana, pelo vencimento.
  - Os vencidos entram na primeira semana.
  - Avisa a semana em que o saldo fica negativo.
- **Contabilidade:** os lançamentos contábeis usam a conta contábil de cada conta bancária. Tarifas, rendimentos, sócios e transferências também viram lançamento.

## Fiscal e contabilidade

Menu **Operação de Transporte → 🧮 Fiscal e contabilidade** (código **140**; **141** abre direto o pacote do contador). Pede a permissão de ver o financeiro.

- **Livro de saídas e apuração:** CT-e do período com CFOP, CST, alíquota, base, ICMS e isentas/outras.
  - Resumos por CFOP, por CST/alíquota e por UF de início → fim.
  - NFS-e com o ISS (e o ISS retido).
  - Cancelados e substituídos aparecem na lista, mas não entram nas somas: vale o CT-e substituto.
  - Imprime em PDF e baixa em planilha.
- **Lançamentos contábeis:** partidas dobradas pelo plano de contas do contador:
  - receita dos CT-e e NFS-e, com o ICMS e o ISS;
  - recebimentos das faturas;
  - contas a pagar, no regime de competência ou de caixa.
  - **Competência:** receita e impostos na emissão; despesa no mês da **competência** da conta a pagar (campo novo, não o dia do cadastro). Conta cancelada depois do mês fechado continua no mês dela e sai como estorno no mês do cancelamento.
  - **Caixa:** receita no **recebimento** da fatura (dividida entre CT-e e NFS-e na proporção dos documentos da fatura) e despesa no pagamento; emissão, estornos e descontos não geram lançamento (ICMS e ISS entram quando pagos). A tela e o LEIA-ME mostram a receita recebida no período.
  - Traz o resumo por conta (débitos = créditos) e a planilha para importar (separador `;`, `,` ou tabulação).
- **Pacote do contador (.zip):** XML dos CT-e (autorizados, cancelados e substituídos em pastas separadas, mais os eventos), dos MDF-e e das NFS-e, junto com o livro, os lançamentos e um LEIA-ME.
  - Baixa na tela ou vai por e-mail para o contador.
  - Com o **envio automático** ligado, o pacote do mês anterior sai sozinho no dia escolhido; se falhar, tenta de novo a cada 6 horas.
- **📥 Notas de entrada e apuração** (código **142**): compras da transportadora (diesel, ARLA, peças, pneus) e CT-e de agregados/redespacho em que a empresa é a tomadora.
  - **Importar XML** (um ou vários): confere se a nota é para a empresa (destinatário ou tomador) e se já foi lançada; sugere a categoria pelo NCM, o CFOP de entrada (1653/2653 combustível, 1556/2556 uso e consumo, 1351/2351 frete contratado) e o crédito de ICMS. Lê o ICMS monofásico do diesel (CST 61).
  - **Gera as contas a pagar** pelas duplicatas da nota (ou pelo vencimento e parcelas informados), com a competência na data de entrada. **Nota sem XML** para nota em papel.
  - **Crédito de ICMS** (em Contador e plano de contas): pelas notas, crédito presumido de 20% (Convênio ICMS 106/96) ou sem crédito (Simples; é o automático quando o CRT é 1).
  - **Apuração:** débitos das saídas − créditos − saldo credor anterior (levado mês a mês desde a primeira nota, mais o saldo inicial informado) = ICMS a recolher ou saldo credor.
  - **Livro de entradas** por nota e CFOP (HTML e planilha). Os lançamentos contábeis trazem o crédito (ICMS a recuperar × despesa) e a compensação no fim do período; o pacote do contador leva os XML em `Entradas/` e o livro de entradas.
  - **Cancelar** o lançamento cancela as contas a pagar em aberto da nota (com pagamento: estorne antes).
- **📡 NF-e contra o CNPJ** (código **143**): busca na SEFAZ (Distribuição DF-e do Ambiente Nacional, NT 2014.002) as NF-e emitidas para a empresa, com o certificado A1 do CT-e e o ambiente da Configuração fiscal.
  - Busca à mão ou **automática** (a cada hora); respeita a regra da SEFAZ de 1 hora de espera quando não há nada novo (evita o bloqueio 656) e mostra o horário liberado.
  - Chega o **resumo**; com a **ciência da operação** (à mão ou automática) vem o XML completo (ou "Baixar XML" pela chave). **Lançar** abre o lançamento das Notas de entrada com o XML.
  - **Manifestação do destinatário** assinada (evento no Ambiente Nacional): ciência, confirmação, desconhecimento e operação não realizada (com justificativa). Cancelamento da NF-e pelo emitente marca a nota como cancelada.
  - Notas em que a empresa é a **transportadora** chegam completas (filtros "Carga sem CT-e" e "Como transportador") e viram rascunho de CT-e pelo botão **Emitir CT-e** (ou sozinhas, com a opção ligada). Nota que não é compra pode ser ignorada. A tela Hoje avisa as que estão para lançar e sem manifestação. No modo demonstração há um simulador com três notas.
- **Contador e plano de contas:** nome, e-mail e CRC do contador, regime, separador, modo de crédito do ICMS, saldo credor inicial e o código de cada conta.

**O SPED não é gerado aqui.** A EFD ICMS/IPI e a EFD Contribuições precisam também das notas de **entrada** (diesel, peças, pneus, CT-e de subcontratação), que não passam pelo Nexofrete. O sistema do contador importa os XML do pacote junto com essas notas e apura o saldo do ICMS (débitos − créditos).

- **🧾 GNRE (ICMS de outra UF)** (código **144**): CT-e com ICMSOutraUF (CST 90) sem guia, por UF de início, fora as UFs onde a empresa tem inscrição (⚙, apuração mensal lá). **Dados para a guia** (receita 100030 ICMS Transporte, emitente, CT-e de origem, referência, vencimento, valor, com copiar e impressão) para gerar no Portal GNRE; **Registrar a guia** confere a linha digitável/código de barras de arrecadação (DV módulo 10/11 e valor) e cria a conta a pagar (categoria `gnre`, fornecedor SEFAZ-UF). Contabilidade: na competência, D ICMS devido a outra UF / C Fornecedores; no caixa, ICMS sobre o frete no pagamento. O romaneio avisa CT-e sem guia paga; a Hoje mostra CT-e sem guia e guias vencendo. Anexos (PDF da guia e comprovante) em `dados/gnre`. O webservice da GNRE ainda não é usado (guia gerada no portal). Código em `src/gnre.js`.

## Contas a pagar e acerto de viagem

Em **Operação de Transporte → Contas a pagar / Acerto de viagem**:

**Contas a pagar** (quem tem permissão de financeiro):
- Lance qualquer saída: combustível, pedágio, manutenção, pneus, salários, impostos, aluguel...
- **Competência**: o dia da despesa (data da nota/serviço) — define o mês na contabilidade. Compra parcelada fica toda no mês dela; conta que se repete (valor de cada parcela) vai mês a mês. Abastecimento e manutenção usam a data do registro; comissão, o fim do período.
- **Parcelas mensais:** o valor pode ser o total (dividido entre as parcelas) ou o de cada parcela (ex.: aluguel).
- **Pagar:** total ou parcial, com forma de pagamento. O pagamento pode ser estornado.
- **Topo da tela:** vencidas, vence hoje, próximos 7 dias, pago no mês e o **saldo dos próximos 30 dias** (faturas a receber − contas a pagar).

**Acerto de viagem:**
- **Motorista próprio:** abra o acerto na saída com o **adiantamento**. Na volta, lance as **despesas comprovadas** (combustível, pedágio, alimentação, hospedagem...). O saldo diz se a empresa reembolsa ou se o motorista devolve.
- **Terceiro / agregado:**
  - Informe o frete contratado, o adiantamento, o CIOT e o vale-pedágio.
  - **Autônomo pessoa física (TAC):** o sistema calcula a retenção de **INSS (11%)** e **SEST/SENAT (2,5%)** sobre 20% do frete. O **IRRF** depende da tabela do mês e é lançado à mão.
  - Lance descontos (avaria, falta) e acréscimos (estadia, descarga).
- **O que acontece sozinho:**
  - O adiantamento e, ao fechar, o saldo viram **contas a pagar**.
  - O CIOT e o vale-pedágio vão para o **MDF-e** ainda não transmitido.
- **CIOT e vale-pedágio pelo provedor** (pagamento eletrônico de frete, Res. ANTT 5.862/2019): em *⚙ CIOT e vale-pedágio* (admin) escolha o provedor — **Pamcard, Repom, e-Frete, Target** ou o **Simulador** —, o ambiente, as credenciais (senha guardada criptografada), a fornecedora do vale-pedágio, eixos e forma de pagamento. No acerto com terceiro: **Declarar CIOT** (confere CNPJ/RNTRC da empresa, CPF/CNPJ e RNTRC do contratado, CPF do motorista, placa, rota do MDF-e, frete e peso), **Comprar vale-pedágio** (vira conta a pagar para a fornecedora, categoria Pedágio, ligada ao acerto: fica ao fechar/reabrir o acerto e é cancelada com o CIOT se não foi paga), **Encerrar** (automático ao fechar o acerto, com o valor final) e **Cancelar** (até 24 h, com motivo). CIOT e vale-pedágio vão para o acerto e para o MDF-e não transmitido; cada passo fica em `pef_operacoes`. Código em `src/pef/` (`provedores.js`: uma interface por provedor). Os provedores reais aguardam o manual da API e as credenciais do contrato; até lá respondem com aviso e não enviam nada.
- **Piso mínimo de frete da ANTT** (Lei 13.703/2018; `src/pisoAntt.js`, `public/js/pisoAntt.js`): piso = km × CCD + CC (+ retorno vazio: `fator_retorno` × km da volta × CCD, padrão 0,92). Coeficientes cadastrados (sem números de fábrica) em `antt_piso_coeficientes` (tabela A–D × 12 tipos de carga × eixos 2, 3, 4, 5, 6, 7, 9), com resolução, vigência, fator e `bloquear_ciot` em `empresa.antt_piso_config`; cada gravação em `antt_piso_historico`. Rotas `/api/piso-antt` (GET situação, `/calcular`, `/distancia` pela `servicosMapa.matriz`, `/historico`, `/modelo` .xlsx; `POST /ler` lê planilha ou texto colado sem gravar; `PUT` grava tudo — "Gerenciar tabelas de preço"). No acerto com terceiro: `piso_tabela`, `piso_tipo_carga`, `piso_eixos`, `piso_km`, retorno vazio, origem/destino; ao salvar grava `piso_valor`, `piso_ccd`, `piso_cc` e `piso_resolucao` do dia e devolve `piso_conferencia` (`ok` / `abaixo` / `nao_conferido`). `pef.declarar` recusa frete abaixo do piso (409) com `bloquear_ciot`; a origem/destino do piso completam a rota do CIOT sem MDF-e. Botões "⚖ Piso ANTT" no Acerto de viagem e em Tabelas de preço.
  - O custo da viagem vai para o **resultado por viagem** do painel.
- **🖨 Demonstrativo:** para o motorista assinar. Dá para reabrir o acerto enquanto o saldo não foi pago.

## Filiais e transferências

Para transportadora com mais de uma unidade (matriz e filiais), em **Operação de Transporte**:

1. **Filiais (unidades)** (administrador): cadastre cada filial com sigla, cidade e a **lista de cidades que ela entrega**. A matriz é criada sozinha com os dados da empresa.
2. Todo CT-e autorizado sabe **onde a mercadoria está** (nasce na unidade que atende a cidade de início, ou na matriz) e **qual filial vai entregar** (a que atende a cidade de destino).
3. **Onde está a mercadoria:** um quadro por unidade (a entregar, **a transferir**, chegando, volumes e peso) e a lista de CT-e com o local atual. Marque os "a transferir" e clique em **🔀 Transferir os marcados**.
4. **Transferência (manifesto):** origem, destino, motorista, placa e lacre.
   - Na origem: **🖨 Manifesto**, **🏷 Etiquetas**, **📋 MDF-e**, **🔎 Conferir carregamento** (bipagem) e **▶ Dar saída**. Os CT-e ficam "em transferência" e ganham a ocorrência.
   - No destino: **🔎 Conferir chegada** (bipagem) e depois **Registrar a chegada**; ou **✓ Receber** sem bipar.
   - Os CT-e passam a estar na filial, com a ocorrência "Chegada na filial" e as faltas anotadas. O CT-e de que nenhum volume chegou continua "em trânsito" até alguém clicar em **chegou depois**.
5. **acertar** (administrador): corrige onde a mercadoria está ou qual filial entrega, para os casos fora do fluxo. Fica registrado na auditoria.

## Parceiros e redespacho

Em **Operação → 🤝 Parceiros e redespacho** (código **065**): agentes e transportadoras que entregam onde a empresa não tem filial.

- **Cadastro:** CNPJ/CPF (nome, IE e endereço pela Receita), inscrição estadual, RNTRC, endereço, contato principal e outros contatos (função, telefone, e-mail), dados bancários (banco, agência, conta, tipo) e PIX, **serviços** oferecidos (fracionado, lotação, dedicado, coleta, agendada, expressa, refrigerada, perigosa, reversa, reentrega, armazenagem), **estados inteiros** e **cidades** atendidas (Cidade/UF, uma por linha), custo padrão por CT-e (% do frete + R$/kg + fixo, com mínimo) e o prazo padrão (dias a mais na previsão).
- **Tabela de frete por região** (Abrir → Tabela de frete): linhas por UF ou cidade, com faixa de peso ("até" kg), % do frete, R$/kg, fixo, mínimo e **prazo por região**. Vale a linha da cidade antes da do estado e, na mesma região, a menor faixa de peso que cabe; destino sem linha usa o custo padrão. Ter linha num estado/cidade também conta como área atendida.
- **Documentos com vencimento** (Abrir → Documentos): RNTRC, seguro RCTR-C (os dois obrigatórios), RCF-DC, contrato, CND, alvará, licença. RNTRC ou RCTR-C vencido **trava o repasse** (o administrador pode liberar caso a caso, registrado na auditoria). A tela Hoje avisa os vencidos e os que vencem dentro do aviso.
- **Desempenho** (Abrir → Desempenho, e o **Ranking** no alto da tela): pontualidade (entregues no prazo do parceiro ÷ entregues + em aberto já atrasadas), atraso médio, ocorrências de problema, devolvidas, por mês e por estado, e a lista das entregas atrasadas. O prazo do parceiro conta do repasse (ou da previsão do CT-e, se for depois) mais os dias dele: CT-e que já chegou atrasado não conta contra ele. A lista mostra a pontualidade dos últimos 90 dias.
- **Avaliação:** nota de 1 a 5 por carga entregue (Cargas → ⭐ Avaliar) ou geral, com comentário (obrigatório em nota 1 ou 2). **Nota geral** = pontualidade em 5 estrelas (100% = 5) e, com avaliações, a média das duas.
- **Bloqueio e liberação** (Abrir → Bloqueio): bloquear com motivo (quem opera) tira o parceiro da sugestão e impede o repasse; só o administrador libera, com motivo. Fica o histórico.
- **Repasse:** em Ocorrências de entrega, marque os CT-e → **🤝 Repassar a parceiro**. Mostra quem atende cada destino (pela cidade, pela UF ou pela tabela), o custo previsto (pela tabela da região), a margem do frete, o prazo, os serviços, a pontualidade e a nota; bloqueados e com documento vencido aparecem travados. Ao confirmar, cria um **romaneio de redespacho** com o parceiro: os CT-e ficam "Entregue ao redespacho" (ocorrência 52), a previsão ganha o prazo do parceiro, o custo previsto entra na conta dele e sai o **código do app** para o parceiro dar baixa nas entregas (o mesmo app do motorista, sem jornada).
- **Conta-corrente:** custo (a empresa deve), pagamento ao parceiro, frete recebido pelo parceiro (fica com ele), recebido do parceiro e ajuste; saldo positivo = a empresa deve. O **CT-e do parceiro** lançado em Notas de entrada (emitente = parceiro, citando o nosso CT-e no docAnt ou as NF-e) baixa os custos desses CT-e (a conta a pagar sai da nota).
- **Acerto** (permissão do financeiro): fecha os lançamentos até a data; saldo a favor do parceiro vira conta a pagar (Frete de terceiro) com o PIX na observação.
- O custo do redespacho entra na **margem** por CT-e (Painel gerencial → Resultado). A tela Hoje avisa entregas atrasadas com parceiros. Código em `src/parceiros.js`.

## Armazém (armazenagem)

Em **Operação → 🏬 Armazém** (código **055**): mercadoria dos clientes (depositantes) guardada e cobrada por mês.

- **Contrato** (financeiro): cobra por posição-palete, m³, tonelada ou volume — diária por unidade, taxa de entrada e de saída por unidade, ad valorem (% ao mês sobre o valor médio guardado) e mínimo mensal.
- **Entrada:** XML da NF-e (remessa para armazenagem ou compra entregue no armazém; depositante = emitente quando a nota é para a empresa) ou à mão; peso/paletes/m³/volumes da nota repartidos entre os produtos pelo valor; lote, validade e endereço (rua-prédio-nível). Recibo impresso; a mesma NF-e não entra duas vezes.
- **Estoque e inventário:** saldo por lote com endereço, validade e dias guardados; contagem física vira ajuste com motivo.
- **Saída:** por lote (ou por produto, FEFO/FIFO), com destinatário, NF e CT-e; lista de separação impressa; saída com data passada só usa lotes que já tinham entrado. Cancelamento devolve o estoque (bloqueado em mês já cobrado).
- **Portal:** aba Armazém com estoque, movimentos e **pedido de saída**, que a equipe atende ou recusa.
- **Cobrança mensal:** ocupação no fim de cada dia × diária + taxas + ad valorem, com mínimo; com o mês fechado gera a NFS-e (rascunho, serviço 11.04.01) com a memória de cálculo. A tela Hoje avisa pedidos, lotes vencendo e meses a cobrar. Código em `src/armazem.js`.

## Monitoramento de veículos (mapa)

Em **Operação → 🛰 Monitoramento (mapa)** (código **045**): os caminhões em rota no mapa, pela posição do GPS do celular que o **app do motorista** manda enquanto o romaneio está em rota (a cada 60 s; sem internet guarda e manda depois; opção de manter a tela ligada).

- **Cartão de cada veículo:** situação (em movimento, no cliente, parado, sem sinal, sem posição), velocidade, entregas feitas, próxima entrega com a chegada prevista e os alertas.
- **Detalhe:** trajeto do dia, rota planejada (OSRM/ORS da roteirização), entregas numeradas com a chegada prevista (distância × 1,3 pela velocidade média + tempo por entrega), pontos das baixas e km rodados.
- **Alertas** (também na tela Hoje): parado fora de cliente, sem sinal, fora da rota (km da linha planejada) e entrega que vai chegar depois do agendamento ou da previsão. Limites em ⚙ Limites; posições apagadas depois de N dias (padrão 90).
- **Cliente:** hora prevista de chegada no portal e no rastreio público, sem mostrar onde o caminhão está. Código em `src/monitoramento.js`.

## Paletes e vale-palete

Em **Operação → 🟫 Paletes (vale-palete)** (código **066**): saldo de paletes de cada cliente (pelo CNPJ) e por tipo (PBR, CHEP, plástico, outro).

- **Troca na baixa:** na entrega (app do motorista ou Ocorrências → Entregue), "Carga paletizada? Troca de paletes": paletes deixados com a carga e vazios recebidos. Na coleta: vazios deixados e paletes carregados levados. Cada troca vira movimento de saída/entrada no saldo.
- **Vale-palete:** se voltaram menos vazios do que os deixados, sai sozinho um vale numerado com a diferença, em nome do recebedor (ou destinatário) do CT-e, com prazo (padrão 30 dias). Impressão em duas vias para assinar; o app avisa o motorista antes da assinatura.
- **Devolução, envio e ajuste:** lançamentos manuais; a devolução baixa os vales do que vence antes (ou o escolhido). Cancelar um vale tira o pendente do saldo. Apagar a ocorrência de entrega desfaz a troca e o vale.
- **Cobrança:** vales vencidos → **nota de débito** (valor do palete em ⚙ Valores e prazo, só o financeiro), uma por cliente; ela aparece em Faturamento → A faturar e entra na fatura (boleto/PIX). Contabilidade: D Clientes / C Outras receitas. Cancelar a nota reabre os vales.
- **Portal:** aba Paletes (saldo e vales, com o documento). A tela Hoje avisa os vales vencidos. Código em `src/paletes.js`.

## SAC com protocolo

Em **Operação → 🎧 SAC (chamados)** (código **090**): cada pedido do cliente vira um chamado com **protocolo** (AAAAMMDD-0001), assunto, prioridade, responsável, **prazo de resposta e de solução** e o CT-e ligado, com a conversa inteira.

- **Por onde chega:** portal do cliente (aba **Atendimento**, ou "Falar sobre esta carga" no detalhe da carga); **e-mail** (caixa em Manutenção → Leitura automática de e-mail com a finalidade "Chamados do SAC": e-mail novo abre chamado, a resposta com `[SAC protocolo]` no assunto entra no mesmo, só se vier do e-mail de contato); **WhatsApp** (webhook da Twilio em `/api/sac/whatsapp`, com a assinatura conferida; o cliente recebe o protocolo na hora); **telefone** (＋ Chamado).
- O assunto de e-mail/WhatsApp é adivinhado pelo texto e a NF/CT-e citada é procurada; por e-mail/WhatsApp o CT-e só é ligado se quem escreveu é parte dele (senão fica anotado para a equipe conferir).
- **Atendimento:** filtros (em aberto, meus, sem responsável, fora do prazo, aguardando o cliente, encerrados), resposta (avisa o cliente por e-mail e, se veio de lá, WhatsApp), responder e resolver, **nota interna**, mudar situação/prioridade (recalcula os prazos)/responsável/assunto/CT-e. Quando o cliente escreve de novo, o chamado volta para "em andamento" e o prazo de resposta recomeça.
- **Prazos padrão** (⚙ Prazos e avisos): urgente 1 h/4 h, alta 4 h/24 h (atraso, avaria e reclamação), normal 8 h/48 h, baixa 24 h/120 h; e-mail "responder para", e-mail da equipe para chamado novo e os avisos ao cliente.
- **Indicadores:** em aberto, tempo médio da 1ª resposta, % resolvidos no prazo, nota média (o cliente avalia de 1 a 5 no portal) e assuntos mais pedidos. A tela Hoje avisa os chamados fora do prazo e sem responsável. Código em `src/sac.js`.

## Etiquetas de volume e conferência (bipagem)

**Etiquetas:** cada volume do CT-e ganha uma etiqueta com cidade/UF de destino em letra grande, destinatário, endereço, remetente, NF, peso, **VOL 3/12** e o **código de barras** do volume.
- Onde imprimir: botão **🏷 Etiquetas** no CT-e autorizado, no romaneio, ou em **Operação de Transporte → Etiquetas de volume** (marque vários CT-e de uma vez).
- Tamanhos: 100 × 100, 100 × 150 ou 100 × 50 mm. O administrador escolhe o padrão em "Usar sempre".
- Impressora térmica (Zebra, Argox, Elgin...) com driver: escolha o papel do mesmo tamanho e margens "nenhuma". Sem driver: **⬇ ZPL (Zebra)** gera o arquivo para mandar direto à impressora.

**Conferência:** use um leitor de código de barras USB ou Bluetooth (ele "digita" o código e dá Enter) ou a **câmera do celular** (Chrome no Android).
- **Carga:** no romaneio, **🔎 Conferir carga**. Bipe os volumes que sobem no caminhão. A tela fica verde e apita quando está certo. Fica vermelha, com apito grave, quando o volume é de **outro romaneio** ("separe") ou o código não existe. Fica amarela quando o volume **já foi lido**. A barra mostra quantos volumes faltam e de quais CT-e; dá para **reimprimir** só as etiquetas que faltam.
- **Recebimento no armazém (descarga):** bipe o que chega (coleta, devolução, transferência) e veja, por CT-e, quantos volumes chegaram.
- A chave de acesso do DACTE também pode ser lida: conta o CT-e inteiro, para quem ainda não etiqueta.
- Ao concluir, faltas e sobras ficam registradas. O romaneio mostra o resultado ("carga conferida: 24/24 ✓" ou "faltaram 2") antes de dar saída.

## Cotações de frete

Em **Operação de Transporte → Cotações**:

1. **＋ Nova cotação:** busque o cliente pelo cadastro e informe destino, peso, volumes, cubagem e valor da mercadoria. Clique em **🧮 Calcular pela tabela**: o sistema usa a **tabela de preço da própria empresa** (a mesma do CT-e), com peso cubado, ad valorem, GRIS, pedágio e as taxas, e mostra o prazo do trecho.
2. Dá para **mudar valores**, incluir ou tirar linhas, ou aplicar um **desconto %** (sai do frete peso). A cotação guarda o valor da tabela, então você sempre vê quanto de desconto deu.
3. Envie a proposta:
   - **🖨 Proposta / PDF**: abre para imprimir ou salvar em PDF;
   - **✉ E-mail**: vai no corpo do e-mail e como anexo;
   - **💬 WhatsApp**: abre a conversa já com o texto pronto.
4. Quando o cliente responder:
   - **✓ Aprovada**: abre a **coleta já preenchida** (endereço do cadastro, carga e destino). Depois, o **CT-e sai com o preço combinado**, tanto pelo "Gerar CT-e" da coleta quanto pela NF-e que chega por e-mail.
   - **✗ Recusada**: pede o motivo, para você ver por que as cotações não fecham.
5. A cotação vence sozinha na data de validade e pode ser **reaberta** ou **duplicada**.

No topo: cotações em aberto, valor em negociação, aprovadas no mês e a **taxa de conversão**. Em **⚙ Validade e condições** (só administrador) você define a validade padrão e as condições gerais que saem no fim de toda proposta.

## Coletas

Em **Operação de Transporte → Coletas**:

1. **Nova coleta** quando o cliente pedir (por telefone, WhatsApp, e-mail ou no balcão). Digite o nome ou o CNPJ do remetente e o endereço vem do cadastro de clientes. Informe a data, a janela de horário, os volumes, o peso, o destino e quem paga o frete. **↻ Repetir** cria outra igual, para o cliente que pede toda semana.
2. **Programar no caminhão:** marque as coletas e escolha um romaneio que já existe (pode ser um caminhão que já está na rua) ou crie um novo com o motorista e a placa. As coletas entram no **mesmo romaneio das entregas**: uma folha impressa só e um código só no app do motorista.
3. **No celular**, o motorista vê as coletas (em roxo) junto com as entregas. Para **Coletado**, informa os volumes, o peso, quem entregou, a assinatura e/ou a foto. Para **Não coletado**, escolhe o motivo (mercadoria não estava pronta, local fechado...). O escritório também pode dar a baixa pela tela.
4. Ao **fechar o romaneio**, a coleta sem baixa fica como "Não coletada" e volta para a lista **A programar**.
5. **CT-e:** **Gerar CT-e** cria o rascunho com o remetente, o destino e a carga coletada; falta incluir as NF-e e conferir os valores. Se a NF-e do cliente chegar por e-mail, o rascunho criado sozinho já se liga à coleta.
6. Quem pediu a coleta recebe os avisos de "pedido recebido", "programada" (dia, placa e motorista), "coletada" e "não coletada" por e-mail ou WhatsApp, se os avisos automáticos estiverem ligados na Configuração fiscal (`avisarSolicitante(c, 'recebida' | 'programada')`, `avisarProgramadas` depois de `POST /api/coletas/programar`).
7. **Ordem de coleta** (`GET /api/coletas/:id/ordem`, documento A4 para o motorista) e **etiquetas da coleta** (`GET /api/coletas/:id/etiquetas`, uma por volume antes do CT-e, código `COL` + coleta + volume, no `empresa.etiqueta_formato`): botões no detalhe da coleta.

O resumo no topo mostra quantas coletas estão a programar (e quantas atrasadas), quantas estão no caminhão, quantas foram coletadas hoje e quantas ainda estão sem CT-e.

## Ocorrências de entrega (estilo SSW)

Em **🚛 Operação de Transporte → 📍 Ocorrências de entrega** (quem emite CT-e): acompanha cada CT-e autorizado até a entrega.

- **Previsão de entrega** automática na autorização: prazo da tabela de preço da própria empresa para a cidade de destino, ou o "Prazo de entrega padrão" da Configuração fiscal (3 dias úteis se vazio), contando só dias úteis.
- **Painel** com contadores (em aberto, atrasados, previsão hoje, com ocorrência, entregues hoje, % no prazo) e filtros, busca por CT-e, NF, chave, cliente ou cidade.
- **Lançar ocorrência** (códigos PROCEDA): coletado, chegada na filial, saiu para entrega, agendada (com nova data), entregue (com quem recebeu, documento e foto do canhoto/PDF), não entregue (fechado, ausente, endereço...), recusa, avaria/extravio/roubo e devolução. Dá para lançar em lote nos CT-e marcados. A situação do CT-e segue a última ocorrência; apagar uma ocorrência refaz a situação.
- **Rastreio público** em `/rastreio.html` (sem login), para mandar ao cliente: consulta pela chave do CT-e ou pelo CNPJ/CPF (remetente ou destinatário) + nº da NF. Mostra só o andamento, sem valores nem observações internas; o nome de quem recebeu aparece abreviado. Limite de 30 consultas por minuto por computador.
- **Feriados:** a previsão pula sábados, domingos, os feriados nacionais (inclusive Carnaval, Sexta-feira Santa e Corpus Christi, calculados pela Páscoa) e os feriados estaduais/municipais cadastrados no botão "📅 Feriados".
- **Romaneio (aba 🚚 Romaneios):** marque os CT-e em Entregas → "Montar romaneio" (motorista, placa, veículo e a ordem de entrega). Imprime a folha com QR code do app, "Dar saída" põe todos em "Saiu para entrega" e "Fechar" (no retorno) deixa o que não foi entregue como "Voltou para a base sem entregar". Um CT-e não entra em dois romaneios abertos.
- **App do motorista** em `/motorista.html` (celular, sem login): entra com o código do romaneio (ou pelo QR code da folha), vê as entregas na ordem com mapa e telefone, e dá baixa com nome de quem recebeu, assinatura na tela, foto do canhoto (reduzida no próprio celular) e a localização (GPS). Também lança "não entregue" com o motivo. O código para de funcionar quando o romaneio é fechado; dá para trocar o código a qualquer momento. O GPS e a câmera pedem HTTPS (ou o próprio servidor na rede). **Como o celular chega ao sistema:** no Wi-Fi da empresa, `http://IP-DO-SERVIDOR:3333/motorista.html` (sem HTTPS o navegador bloqueia o GPS); na rua, o servidor precisa estar na internet com HTTPS (túnel tipo Cloudflare Tunnel, ou domínio + porta + certificado) e esse endereço informado em CT-e → Configuração → **Endereço público**: o QR code da folha e o link copiado na tela do romaneio usam esse endereço. No celular, "Adicionar à tela inicial" deixa um ícone como app.
- **Avisos ao cliente** (Configuração fiscal → Avisos de entrega): a cada ocorrência escolhida (saiu para entrega, entregue, não entregue, devolvido...), manda e-mail e/ou WhatsApp ao destinatário e a quem paga o frete, com o link de rastreio (preencha o "Endereço público"). Usa o e-mail e o celular que vieram na NF-e; WhatsApp só para celular. Cada envio (ou erro) fica registrado.
- **Agendamento de entrega:** marque no cadastro do cliente (Cadastros → Clientes) "📅 Exige agendamento da entrega" e, se quiser, "Como agendar" (e-mail, portal, antecedência). Os CT-e com esse cliente como destinatário ou local de entrega ficam no filtro **A agendar** (e na tela Hoje) até alguém clicar em 📅 e informar a data, a janela (das/até), a senha ou protocolo, a doca, com quem foi agendado e uma observação para o motorista. Agendar lança a ocorrência "Entrega agendada" (PROCEDA 91) e a previsão passa a ser a data marcada; reagendar guarda o anterior no histórico; cancelar (com motivo) apaga a ocorrência e a previsão volta à original. O agendamento aparece no romaneio (tela e folha impressa, com aviso se for de outro dia), no app do motorista (com senha e doca), no portal do cliente e no aviso por e-mail/WhatsApp (só data e janela; a senha e a doca não saem da transportadora). Filtro **Agendados** e o item "Entregas agendadas para hoje" na tela Hoje.
- **EDI:** em EDI → Com o cliente, "OCOREN das ocorrências lançadas" gera o arquivo com o que foi lançado e ainda não foi enviado.
- **Tratamento das ocorrências de problema** (aba **⚠ Em tratamento**; regras em `src/cte/tratamento.js`): toda ocorrência de tipo "problema" nasce **aberta**, com prazo (2 dias não entregue, 3 recusa, 7 sinistro), culpa provável (cliente, empresa, motorista, parceiro, terceiros) e a justificativa (obrigatória ao lançar à mão). Responsável (assumir/repassar), situação (em tratamento, aguardando terceiro), prazo, comentários, **várias fotos** (`cte_ocorrencia_fotos`, até 10 no lançamento e 6 pelo app do motorista), e o encerramento com solução, descrição, prejuízo e culpa definida; dá para reabrir. Entrega ou devolução do CT-e encerra sozinha os "não entregue" e as recusas. Histórico de cada passo em `cte_ocorrencia_historico`. Nova ocorrência **Falta de volumes** (com a quantidade; no OCOREN vai como 81, extravio parcial). Culpa do cliente ou de terceiros não conta no desempenho dos parceiros. **Relatório** por tipo, culpa, responsável, solução, cliente e parceiro (tempo médio, vencidas, prejuízo) com Excel. A tela Hoje avisa prazos vencidos e ocorrências sem responsável.

## Rastreamento pelas transportadoras (embarcador)

A Data da Entrega das notas é preenchida sozinha todo dia às 6h30 e pelo botão em **Entregas previstas**, sem mexer na data lançada à mão:
- **SSW** (pela chave da NF-e), para as transportadoras marcadas "Rastreamento pela SSW". Vale a entrega do domínio SSW da transportadora do CT-e; na nota sem redespacho, também a entrega na cidade do cliente lançada por outro domínio (parceiro/agente) (`aplicarNaNota` em `src/rastreioSsw.js`). A decisão junta o que a consulta trouxe com o histórico guardado em `ocorrencias_rastreio` (a API pela chave pode trazer só o CT-e de uma transportadora), usa `fretes.rastreio_dominio` quando o cadastro não tem o código SSW, e o comprovante (62) com "Entrega realizada em dd/mm/aa" conta como entrega (`entregaDoComprovante`).
- **Portais próprios**, no cadastro da transportadora em **Portal de rastreamento** (senha criptografada, botão **Testar conexão**):
  - **Lonngren** (Andrade e Abreu / ATA): link de login, empresa, usuário e senha.
  - **Central de Canhotos (LD Rio Pizzo)**: só o e-mail e a senha do site. Lê as notas do portal e casa pela chave da NF-e, pelo nº do CT-e ou pelo nº da NF, com a data perto da do CT-e (`casar` em `src/rastreioLdrio.js`); colunas de NF, CT-e, entrega e canhoto com nomes fora da lista são reconhecidas pelo nome parecido (`parecida`). Se o formato do portal mudar, o teste mostra as colunas que vieram. Na lista de entregas, a coluna Nota mostra a emissão e a chave do CT-e (`.ep-chave-cte`, clique copia; `epBate` acha pela chave com 20+ dígitos; CSV com a coluna "Chave do CT-e"); o campo de data embaixo de **Entregue** (`.ep-data-entrega`) registra a entrega direto nessa data (`epRegistrarEntrega(id, data)`; sem ela, `pedirTexto(..., { mascara: 'data' })` abre com a data selecionada e põe as barras sozinho, aceitando dd/mm para o ano atual; não aceita data futura nem antes da emissão do CT-e). Cadastro salvo como `lonngren` com link `ldrio`/`netlify.app` vira `ldrio` (no `schema.sql` ao iniciar e em `prepararPortal` ao salvar; a tela troca ao colar o link). **Conferir no portal** (`POST /api/fretes/:id/conferir-portal`, `conferirNota`; botão na lista de entregas quando `portal_canhotos`): explica passo a passo por que a nota não baixou e baixa se estiver entregue.
- **EDI OCOREN** e **Comprovante de Entrega da SEFAZ**.

## CNPJ/CPF em todos os cadastros

- **Ao digitar o CNPJ**, o cadastro se preenche com os dados da Receita: razão social, nome fantasia, IE (quando o serviço informa), logradouro, número, complemento, bairro, cidade com o **código IBGE**, UF, CEP, telefone e e-mail — só nos campos vazios (o que já foi digitado fica). Vale em: transportadora, empresa, configuração fiscal (emitente, seguradora, responsável técnico), CT-e (remetente, destinatário, expedidor, recebedor, tomador, CT-e anterior), NFS-e, coleta, cotação, vendedor, contas a pagar, acerto de viagem, MDF-e (seguradora, contratante, proprietário do veículo), posto e oficina, régua, tabela de preço e licença.
- A consulta é do servidor (`GET /api/cnpj/:cnpj`, `src/cnpjConsulta.js`): BrasilAPI, depois CNPJ.ws, depois ReceitaWS, guardada 30 dias. CNPJ com dígito verificador errado é avisado na hora (e a consulta sugere o certo).
- **Máscara** enquanto digita (`00.000.000/0000-00` e `000.000.000-00`), aviso de CPF/CNPJ inválido e suporte ao **CNPJ alfanumérico** (a partir de 07/2026, ex.: `12.ABC.345/01DE-35`; os serviços públicos ainda não o consultam, então os dados vão à mão). O servidor grava só os caracteres do documento: no CNPJ alfanumérico, letras maiúsculas e números (regra única em `backend/src/utils/documento.js`, usada em transportadora, empresa, configuração do CT-e, NFS-e, vendedor, contas a pagar, acerto, frota e tabela de preço); a consulta `/api/cnpj` responde com aviso amigável para esse CNPJ, sem chamar os serviços.
- Os documentos aparecem formatados nas telas (`Doc.formatar` em `public/js/documento.js`).

## Integração com ERP (API v1 e webhooks)

**🛠 Manutenção → 🔗 Integrações** (menu Configuração → Integrações, código **904**, só administrador; `#mnAbaIntegracoes`, abas `data-mn-aba` em `public/dashboard.html`). A aba junta NF-Stock, API/webhooks, modelos de planilha, leitura e envio de e-mail, WhatsApp, pasta de XML, planilha automática do ERP e IA; o quadro "Outras integrações" (`public/js/integracao.js`, lista `OUTRAS`) leva às que ficam na tela do assunto. No servidor, `PUT /api/faturamento/boleto/config`, `PUT /api/contabil/dfe/config` e a `portal_senha` das transportadoras passaram a exigir administrador (as demais configurações de integração já exigiam):

- **NF-Stock (Alterdata)** (`src/integracao/nfstock.js`, rotas `/api/integracao/nfstock*`, tabelas `configuracao_nfstock`, `nfstock_docs`, `nfstock_envios`):
  - *Evento de NFS-e* (`<chNFSe>`, padrão nacional): `eventoNfse` marca como cancelada a NFS-e emitida pelo sistema (`nfse_emitidas.chave`) no cancelamento (`e101101`) ou cancelamento por substituição (`e105102`); de outra NFS-e fica `ignorado`.
  - *Buscar* (MS-Exportação): `GET {base}/api/v1/{codigoCrm 6 dígitos}/{cnpj}/documentos/{nsu}/novos?Tamanho=50&Xml=true` com `Authorization: Bearer <token>`; repete enquanto vier página cheia e guarda o último NSU. Início: `nsu_inicial` (grava `estado.ult_nsu`; 0 = desde o começo) e `buscar_desde` (pula, sem gravar, os documentos com `data_emissao` em Brasília antes da data; páginas só de antigos não contam no limite de 40 por busca, até 400). O `xml` pode vir em texto, base64, gzip ou .zip; sem ele, baixa pela `url_download`. Roteamento: NF-e da própria empresa → `importarXmlInterno` (fretes); NF-e de outro emitente → `dfe.processarDoc` (NF-e contra o CNPJ); CT-e de terceiro → `importarXmlInterno` (CT-e recebidos); CT-e próprio e NFS-e → só registro; eventos por último.
  - *Enviar* (MS-Importação): CT-e, eventos do CT-e, MDF-e e NFS-e autorizados em produção desde `enviar_desde` entram na fila (`nfstock_envios`, `ref` único); `POST /storage {size, extension}` → `PUT` do XML na `url` assinada (1 min, sem `Content-Type`) → `GET /storage/arquivo/{id}`: `Uploaded` = importado, `Com Erro` = recusado (com o `log`). Falha de conexão tenta de novo até 6 vezes (15 min × tentativas).
  - Bases: produção `ms-exportacao-nfstock.pack.alterdata.com.br` e `ms-importacao-service-nfstock.alterdatasoftware.com.br`; desenvolvimento `ms-exportacao.dev.pack.alterdata.com.br`; ambiente `simulador` responde no próprio servidor. Token criptografado (`criptografar` do certificado), nunca devolvido. Agendador a cada 5 min (busca no intervalo configurado). Tela Hoje (admin): envios recusados ou sem conexão.

- **Chaves de API:** uma por sistema (ex.: "ERP Bapx"), com o que pode fazer: *Consultar* (CT-e, entregas, faturas) e/ou *Enviar NF-e*. A chave aparece uma vez só, ao criar (o banco guarda só o SHA-256); dá para revogar a qualquer momento. Mostra o último uso e o IP.
- **API** (`/api/v1`, cabeçalho `Authorization: Bearer nxf_...`, 120 chamadas/min por chave):
  - `GET /status` · `GET /ctes?alterado_desde=ISO&limite=100` (paginação por `proxima`) · `GET /ctes/<chave>` · `GET /ctes/<chave>/xml` · `GET /entregas?desde=&ate=` · `GET /faturas?alterado_desde=&status=` · `GET /faturas/<id>`
  - `POST /nfe` `{"xml": "..."}` ou `{"xmls": [...]}`: cada NF-e destinada à transportadora vira **rascunho de CT-e** (mesmo caminho da importação por e-mail).
- **Webhooks (avisos automáticos):** o Nexofrete faz POST no endereço do ERP quando o **CT-e é autorizado/cancelado/substituído**, a **entrega é registrada** e a **fatura é criada/paga/cancelada**. Os eventos vêm de gatilhos no banco (pegam a mudança venha de onde vier), saem com a assinatura `X-Nexofrete-Assinatura: t=<unix>,v1=<HMAC-SHA256>` e, sem resposta 2xx, são reenviados em 1 min, 5 min, 15 min, 1 h, 3 h, 6 h, 12 h e 24 h. Botões para testar, reenviar e gerar novo segredo.
- **Segurança:** webhook só para `https://` e endereço público (localhost, rede interna e 169.254.x são recusados, também na hora da conexão). Para um ERP instalado na rede da empresa, ligue `WEBHOOK_REDE_INTERNA=1` no servidor.
- A tela traz as instruções prontas para copiar e mandar ao fornecedor do ERP.
- **Modelos de planilha (ERP que só troca planilha)** — cada empresa com o seu ERP:
  - *Importação:* sobe uma planilha de exemplo do ERP (.xlsx, .xls ou .csv com `;` ou `,`, UTF-8 ou ANSI), o Nexofrete sugere qual coluna é qual pelo nome (pedido, NF, chave, cliente, CNPJ, cidade, peso, volumes, valor, CIF/FOB, cancelado…) e a pessoa confere. "Usar na importação" faz a importação manual e a automática (pela pasta) lerem por esse modelo; sem nº de pedido, a NF identifica a linha. Na tela de upload dá para escolher o modelo na hora. Planilha de outro ERP no formato padrão avisa que falta um modelo.
  - *Exportação:* CT-e emitidos, notas e fretes (custo do frete por nota) ou faturas do período, com as colunas, títulos e ordem que o ERP espera; CSV (separador e decimal à escolha) ou Excel. Célula que parece fórmula vira texto.

## EDI (PROCEDA 3.1)

Menu **🔁 EDI**: os arquivos texto que embarcadores e transportadoras trocam, no layout PROCEDA (NOTFIS 3.1, CONEMB 3.1, OCOREN 3.1 e DOCCOB 3.0A — não existe DOCCOB 3.1; depois da 3.0A vem a 5.0).

- **Com a transportadora (embarcador):** gera o **NOTFIS** das notas de uma transportadora num período (a partir dos XML das NF-e) e lê o que ela devolve: **CONEMB** (confere cada CT-e com a tabela e mostra os que ainda não mandaram o XML), **OCOREN** (grava a Data da Entrega das notas entregues, só onde ainda não há data; origem "EDI") e **DOCCOB** (abre a Conferência de Fatura já preenchida com número, vencimento, valor e os CT-e).
- **Com o cliente (transportadora):** lê o **NOTFIS** do cliente e cria rascunhos de CT-e (um por destinatário; a chave da NF-e vem do arquivo ou de um XML já importado) e gera, dos CT-e autorizados, o **CONEMB** (com chave e protocolo do CT-e), o **OCOREN** (ocorrência escolhida por CT-e) e o **DOCCOB** (fatura com banco, agência e conta).
- **Dos parceiros (transportadora, redespacho):** lê os arquivos da transportadora parceira para quem as cargas foram repassadas (parceiro achado pelo CNPJ; CT-e pelas notas, com preferência ao repassado a ele): **OCOREN** lança as ocorrências e entregas nos nossos CT-e (origem "EDI", cliente avisado; repetidas e notas de outros ficam de fora), **CONEMB** confere o valor do CT-e do parceiro com o custo previsto e ajusta o custo, **DOCCOB** fecha os custos da fatura num acerto do parceiro (diferença como ajuste) e cria a conta a pagar (Frete de terceiro). Código em `backend/src/ediParceiros.js`.

- **Recebidos automaticamente** (`src/ediEntrada.js`, tabela `edi_recebidos`, rotas `/api/edi/recebidos*`, aba 📬 da tela EDI): os anexos EDI dos e-mails (`caixaEmail.processarMensagem`, qualquer finalidade menos SAC; finalidade `edi` = caixa só para isso) entram por `receber()`: hash do conteúdo (nunca duas vezes), lado pelo CNPJ do cabeçalho (`parceiros` → parceiro; senão embarcador; NOTFIS → cliente). OCOREN aplicado na hora (`ediParceiros.aplicarOcoren` ou data de entrega nas notas via `lerEmbarcador`, agora exportado de `routes/edi.js`); CONEMB/DOCCOB/NOTFIS ficam `aguardando` — **Conferir** reabre o arquivo no passo a passo manual (input com arquivo "virtual"). Tela Hoje: `edi_recebidos`.

- **EDI por SFTP / FTP** (`src/ediConexoes.js`, tabelas `edi_conexoes` e `edi_conexao_vistos`, rotas `/api/edi/conexoes*` só admin, quadro em Manutenção » Integrações): `ssh2-sftp-client` (SFTP, senha ou chave privada) e `basic-ftp` 6.x (FTP/FTPS); lista a pasta (filtro `*.txt; OCO*`), baixa cada arquivo (até 30 MB, 200 por rodada) para `ediEntrada.receber` e depois move para a pasta de processados (com data no nome), apaga ou guarda em `edi_conexao_vistos` (nome+tamanho+data) para não baixar de novo. Agendador a cada 5 min respeitando o intervalo de cada conexão; protocolo `simulador` com OCOREN/CONEMB de exemplo. Senha/chave com `criptografar`, nunca devolvidas.

Cada parceiro às vezes muda um campo ou outro do padrão: se ele mandar o manual dele, o layout fica em `backend/src/edi/arquivos.js` (uma linha por registro, com os tamanhos).

## Emissão de CT-e (para transportadoras)

Para a transportadora que usa o Nexofrete, tudo fica no menu **🚛 Operação de Transporte**. Os submenus são CT-e, MDF-e, Ocorrências de entrega, Romaneios, EDI, Veículos e motoristas e Configuração fiscal (esta só para o administrador).

O submenu **📄 CT-e** monta, transmite e imprime o CT-e (modelo 57, modal rodoviário, versão 4.00).

**Modo demonstração (para apresentar e treinar sem certificado):** em Configuração fiscal → Ambiente, escolha **Demonstração (simulada)**, salve e clique em **🧪 Gerar certificado de demonstração**. A SEFAZ passa a ser simulada dentro do próprio servidor: emite, imprime o DACTE (com a tarja "DEMONSTRAÇÃO — NÃO ENVIADO À SEFAZ"), consulta, cancela e faz carta de correção, sem internet. A assinatura digital, a chave de acesso e o ambiente são conferidos de verdade; nada é enviado e nada tem valor fiscal. Para emitir de verdade, envie o certificado A1 (.pfx) da empresa e troque o ambiente para Homologação — o certificado de demonstração é recusado fora desse modo, e os CT-e de demonstração ficam marcados na lista.

**Antes de emitir (administrador), em Emissão de CT-e → ⚙️ Configuração fiscal:**

1. Preencha os dados da empresa. O botão **Preencher pelo CNPJ** busca razão social, endereço e código IBGE do município.
2. Informe o **RNTRC** (ANTT), o regime tributário, a série e o próximo número do CT-e.
3. Envie o **certificado digital A1** (.pfx) com a senha. Ele fica guardado criptografado.
4. Clique em **Testar conexão com a SEFAZ**. O retorno esperado é "107 - Serviço em Operação".
5. Comece em **Homologação** (testes, sem valor fiscal). Quando os testes derem certo, mude para **Produção**.

**No dia a dia** (quem tem a permissão "Emitir CT-e"):

1. Clique em **+ Novo CT-e** e em **📄 Ler XML da NF-e**. Isso preenche remetente, destinatário, peso, volumes, valor da carga e o início e fim da prestação.
2. Lance os componentes do frete, à mão ou com **🧮 Calcular pela tabela**. Para usar a tabela, cadastre a própria empresa em Cadastros → Transportadoras, com a tabela de preço dela.
3. Confira o ICMS. O sistema sugere o CFOP e a alíquota interestadual (7% ou 12%) e avisa casos especiais.
4. **Salvar e transmitir**. Se autorizado, o DACTE abre para imprimir.

**NF-e dos clientes viram rascunho de CT-e sozinhas.** Há dois jeitos de fazer:
- **Pelo e-mail:** em Manutenção → Leitura automática de e-mail, cadastre a caixa que recebe as notas dos clientes (por exemplo nfe@suaempresa.com.br, pasta INBOX) e escolha "NF-e dos clientes viram rascunho de CT-e". A caixa é lida no intervalo configurado, ou na hora pelo botão **📥 Buscar NF-e no e-mail**.
- **Pelos arquivos:** em **📄 Importar NF-e**, escolha vários XML ou ZIP.
- **Pela SEFAZ:** em **📡 NF-e da SEFAZ**, as NF-e em que a empresa é a transportadora, buscadas em Fiscal e contabilidade → NF-e contra o CNPJ (Distribuição DF-e), viram rascunhos de CT-e (marque quais). Com "NF-e em que somos a transportadora vira rascunho de CT-e sozinha", a busca automática já gera os rascunhos; o rascunho aparece com o selo "📡 veio da SEFAZ". A tela Hoje avisa as NF-e de carga sem CT-e.

O que o sistema faz com cada nota:
- Notas do mesmo remetente para o mesmo destino, no mesmo e-mail, viram um CT-e só.
- O rascunho já sai com:
  - remetente e destinatário;
  - tomador CIF/FOB pela nota;
  - início e fim da prestação, com o local de entrega da nota;
  - CFOP e ICMS (alíquota interna ou 7%/12%);
  - carga somada;
  - frete pela tabela de preço da própria empresa, quando cadastrada.
- Não viram CT-e:
  - notas de outra transportadora;
  - notas sem frete (modFrete 9);
  - notas que já estão em CT-e;
  - e-mails já lidos.
- Na lista, o rascunho aparece com "✉ chegou por e-mail" e os avisos do que conferir.

Depois de autorizado, também dá para baixar o XML, consultar na SEFAZ, registrar carta de correção e cancelar com justificativa. Se a SEFAZ rejeitar, o motivo aparece na lista: corrija e transmita de novo, que o número continua o mesmo. Se a SEFAZ não responder, **Tentar de novo** consulta primeiro, para não emitir o mesmo CT-e duas vezes.

**Redespacho, subcontratação e expedidor/recebedor:** no formulário, escolha o **tipo de serviço**. No redespacho, clique em **📄 Ler XML do CT-e anterior** e escolha o CT-e da transportadora que contratou. O sistema preenche o documento anterior, o remetente, o destinatário, as NF-e, a carga e o expedidor, e a prestação passa a começar no expedidor. Assim o ICMS sai pela UF certa: por exemplo, um redespacho a partir de Guarulhos/SP. O tomador pode ser o expedidor ou o recebedor. No redespacho intermediário, só são obrigatórios o expedidor e o recebedor.

**CT-e complementar e de substituição** (botões na lista, em CT-e autorizado):
- **➕ Complementar** cobra um valor a mais, como estadia, reentrega ou diferença de frete. Ele usa os mesmos participantes do original e você lança só os componentes e o ICMS do valor extra. Cada CT-e aceita até 10 complementares. O complementar não entra no acompanhamento de entregas nem no MDF-e.
- **♻ Substituir** corrige valores, impostos, carga ou o tomador de um CT-e autorizado há até 60 dias. Antes, o tomador precisa registrar na SEFAZ o evento "Prestação do serviço em desacordo". Quando o substituto é autorizado, o original fica como "Substituído" e as ocorrências e o romaneio passam para o substituto.

**Contingência (SEFAZ fora do ar):** em Configuração fiscal → Contingência, marque **Contingência ligada** e escreva o motivo. Os CT-e passam a ser autorizados pela SEFAZ Virtual de Contingência da UF: SVC-RS para SP, MS, MT, PE, AP e RR, e SVC-SP para as demais. O DACTE sai marcado "emitido em contingência". Desligue assim que a SEFAZ voltar. O CT-e de substituição não pode ser emitido em contingência.

**Situação da SEFAZ** (`src/sefazServicos.js`, `/api/sefaz/status`): a cada 15 min, `statusServico` da SEFAZ da UF e da SVC, gravado em `sefaz_status` (7 dias). Duas falhas seguidas = fora do ar: aviso na tela Hoje (`sefaz_status`) com a sugestão de ligar a contingência, e outro quando a SEFAZ volta com a contingência ligada. Em Configuração fiscal, o quadro Contingência mostra as últimas verificações e o botão Verificar agora.

**IE na SEFAZ** (`/api/sefaz/cadastro?doc=&uf=&ie=`): Consulta Cadastro (`CadConsultaCadastro4`, NF-e 4.00) na UF; endereços próprios de BA, GO, MG, MS, MT, PE, PR, RS e SP, e SVRS para as demais (a UF que não oferece o serviço volta "indisponível"). Resultado guardado 24 h em `sefaz_cadastros`. Usada no cadastro do cliente (botão 🔎 SEFAZ, com "Usar a IE ...") e na emissão do CT-e (aviso quando a IE do tomador está não habilitada ou não confere).

Se um CT-e foi enviado à SEFAZ de origem, ficou sem resposta e depois foi reemitido na contingência, a lista mostra **⚠ Chave pendente**. Quando a SEFAZ voltar e a contingência for desligada, clique nesse aviso. Se a origem também tiver autorizado aquela chave, o sistema oferece cancelá-la.

O CT-e 4.00 não tem mais inutilização de numeração nem CT-e de anulação: a SEFAZ eliminou os dois nessa versão. No lugar da anulação, use o evento de desacordo seguido do CT-e de substituição.

**Averbação do seguro de carga:** configure em Configuração fiscal → Seguro da carga e averbação:
- a averbadora: AT&M (usuário, senha e código AT&M) ou Porto Seguro/AverbePorto (usuário e senha);
- a seguradora, o CNPJ dela e a apólice.

Com a averbação automática ligada:
- cada CT-e autorizado é averbado na hora, e o protocolo e o número aparecem na lista (🛡);
- o MDF-e é declarado à averbadora;
- cancelamentos e encerramentos também são enviados à averbadora;
- o MDF-e montado dos CT-e já sai com a seguradora, a apólice e os números de averbação.

Se a averbadora estiver fora do ar ou recusar, a lista mostra o motivo. Use **🛡 Averbar**, no CT-e, ou **🛡 Averbar pendentes**, que tenta de novo os CT-e dos últimos 30 dias. A senha fica criptografada no banco.

Algumas observações:
- CT-e de homologação volta da AT&M com protocolo "TESTE".
- No modo demonstração, a averbação é simulada.
- Desligue a averbação automática se o seguro da carga for do embarcador.

Testes automáticos do CT-e: `npm test` dentro de `backend`. A validação nos schemas oficiais precisa do `xmllint`.

## MDF-e (manifesto da viagem)

Em **🚛 Operação de Transporte → 📋 MDF-e**, o sistema emite o MDF-e (modelo 58, rodoviário, versão 3.00) na SEFAZ Virtual do RS (SVRS), que autoriza o MDF-e de todos os estados. Ele usa o mesmo certificado e o mesmo ambiente do CT-e, inclusive o modo demonstração. A série e o próximo número ficam em Configuração fiscal.

1. Cadastre os caminhões, as carretas e os motoristas em **🚛 Veículos e motoristas**: placa, RENAVAM, tara, capacidade, tipo de rodado e carroceria, CPF e CNH. Para veículo de agregado ou TAC, informe também os dados do proprietário.
2. Monte o MDF-e de um destes jeitos:
   - Em **+ MDF-e dos CT-e autorizados**, marque os CT-e da viagem.
   - Num romaneio (Operação de Transporte → Romaneios), clique em **📋 Emitir MDF-e**. Ele já traz o veículo e o motorista do romaneio.

   Sai um MDF-e por UF de descarregamento. O sistema sugere as UFs do percurso e soma o valor e o peso da carga.
3. Confira o veículo, a carreta, os motoristas, o seguro (seguradora, apólice e averbação) e, se houver, o CIOT, o vale-pedágio e o contratante. Depois clique em **Salvar e transmitir**. O DAMDFE abre para imprimir e vai com o motorista.
4. No fim da viagem, clique em **🏁 Encerrar**. Enquanto houver MDF-e aberto para a placa, a SEFAZ recusa outro (rejeição 686). O botão **Não encerrados na SEFAZ** mostra o que ficou aberto.

Com o MDF-e autorizado, também dá para **incluir motorista** (troca durante a viagem), consultar e cancelar. O cancelamento só vale antes de o caminhão sair; depois disso, encerre.

**🛡 Gerenciamento de risco (GR).** Na lista de MDF-e, *🛡 Gerenciamento de risco* configura a gerenciadora (**Buonny, Telerisco, Opentech, Tecnorisk** ou **Simulador**), as credenciais (senha criptografada) e as regras da apólice: validade da liberação (dias), limite de valor por veículo e valores que exigem rastreador, escolta e SM; e se a pendência só avisa ou **impede a transmissão** do MDF-e.
- Liberação de motorista (CPF) e veículo (placa): **Consultar na GR** ou **Registrar à mão** (resultado, protocolo, validade) a consulta feita no site da GR. Situação na coluna **GR** de Veículos e motoristas e no MDF-e.
- Rastreador (tecnologia e ID) no cadastro do veículo.
- No MDF-e, o quadro **Gerenciamento de risco** confere tudo para o valor da carga, marca a escolta e envia/cancela a **SM** (só com motorista e veículo liberados).
- Tabelas `gr_consultas` e `gr_sm`; código em `src/gr/` (`provedores.js`: uma interface por gerenciadora). As gerenciadoras reais aguardam o manual da API e as credenciais do contrato.

## Painel gerencial

Fica em **🚛 Operação de Transporte → 📊 Painel gerencial**. Acessa quem emite CT-e ou tem a permissão do Financeiro ou de Relatórios.

- **Visão geral do período:** este mês, mês passado, 3 meses, ano, 12 meses ou datas à escolha. O painel compara com o período anterior de mesmo tamanho e mostra:
  - faturamento;
  - CT-e emitidos e peso transportado;
  - frete por kg e ticket médio por CT-e;
  - frete sobre o valor da mercadoria;
  - entregas no prazo;
  - quanto há a receber.

  O CT-e complementar soma no faturamento, mas não conta como carga nova.
- **Faturamento por mês:** cobre os últimos 12 meses, mostra os números ao passar o mouse e tem versão em tabela.
- **Clientes e rotas:** mostra faturamento, CT-e, peso, frete por kg e % de entregas no prazo de cada cliente e de cada rota (origem → destino).
- **Resultado por viagem:** cada MDF-e soma a receita dos CT-e que leva. Em **Lançar custos** você informa combustível, pedágio, motorista, terceiro/agregado e outros. O painel mostra a margem da viagem e marca ⚠ prejuízo quando ela é negativa.

## Faturamento e contas a receber

Fica em **🚛 Operação de Transporte → 🧾 Faturamento / 📈 Contas a receber**. Acessa quem emite CT-e ou tem a permissão do Financeiro.

1. **⚙️ Cobrança (PIX e banco):** cadastre a chave PIX da empresa, a cidade, os dados bancários para depósito, o prazo padrão de vencimento e as instruções do rodapé (multa e juros, por exemplo).
2. **➕ A faturar:** mostra os CT-e autorizados que ainda não estão em fatura, separados por cliente (quem paga o frete). Há dois jeitos de faturar:
   - marcar os CT-e e clicar em **Gerar fatura dos marcados**;
   - clicar em **Faturar tudo**, que gera uma fatura por cliente com o período inteiro.

   O sistema não deixa um CT-e entrar em duas faturas, nem misturar clientes na mesma fatura.
3. **🧾 Faturas:** na fatura dá para:
   - imprimir;
   - **enviar por e-mail**: a fatura vai no corpo do e-mail e anexada, com o QR Code do PIX;
   - copiar o PIX copia e cola;
   - baixar o **DOCCOB** (EDI);
   - prorrogar o vencimento;
   - **dar baixa**: o recebimento pode ser parcial, lançado em várias vezes, e um valor acima do saldo entra como juros/multa;
   - estornar um recebimento;
   - cancelar a fatura (só sem recebimentos), e os CT-e voltam para "A faturar".
- **PIX com baixa automática (API Pix do banco, padrão Bacen):** em ⚙️ Cobrança, ligue a API com a URL da API, a URL do token (OAuth2 client_credentials), client_id, client_secret, certificado .pfx (mTLS, gravado em `dados/pix-certificado.pfx`) e parâmetro extra (ex.: `gw-dev-app-key`). A fatura passa a sair com cobrança **dinâmica** (`PUT /v2/cobv/{txid}` com vencimento, multa e juros, ou `/v2/cob/{txid}`); saldo ou vencimento mudou → a antiga é retirada (`PATCH status=REMOVIDA_PELO_USUARIO_RECEBEDOR`) e outra é criada. A baixa sai pela conferência de 5 em 5 minutos (`GET /v2/pix`) e pelo webhook `POST /api/pix/webhook` (só gatilho: cada txid é consultado na API antes de baixar). Um PIX baixa uma vez só (`origem_chave = pix:<endToEndId>`). Banco fora do ar → PIX estático. **Simulador** com "Simular pagamento do PIX". Código em `src/faturamento/pixApi.js`; tabela `pix_cobrancas`.
4. **📈 Contas a receber:** mostra o total a receber, o vencido, o que vence em 7 dias, o recebido no mês e o que falta faturar. Também separa por tempo de atraso e lista os clientes que mais devem.
5. **➕ Serviços extras** (código **104**): cobrança de reentrega, devolução, estadia, armazenagem e descarga.
   - **⚙ Preços:** padrão da empresa e por cliente (quem paga o frete): % do frete, valor fixo, R$ por hora/dia depois da franquia ou % da mercadoria por dia, com mínimo. Valor zero não cobra.
   - **Sozinho:** ocorrência de entrega não feita por motivo do cliente (fechado, ausente, horário, reentrega pedida, balanço, endereço, mudou) → reentrega pendente; "Devolvido ao remetente" → devolução pendente; botão **📍 Cheguei** no app do motorista + baixa → estadia pendente com as horas acima da franquia. Falha da transportadora não gera cobrança.
   - **Aprovar** (ajustando valor/horas) ou cancelar com motivo; **Gerar CT-e complementar / NFS-e** das aprovadas: um CT-e complementar por CT-e com um componente por serviço (REENTREGA, DEVOLUCAO, ESTADIA, DESCARGA) e o ICMS na alíquota do original; armazenagem em NFS-e (cTribNac 11.04.01). Os documentos saem como rascunho; documento excluído/cancelado/rejeitado → "Reabrir". A tela Hoje avisa o que está para aprovar e para cobrar. Código em `src/servicosExtras.js`.

O QR Code é o **PIX estático do Banco Central** (BR Code). Ele já vem com o valor do saldo e a identificação da fatura (FAT + número), funciona em qualquer banco e não precisa de contrato nem integração. O recebimento pelo PIX é conferido no extrato (Caixa e bancos → Conciliação) ou baixado aqui. Para boleto registrado, veja "Boleto registrado (CNAB 240)".

## Notas fiscais (embarcador)

Em **Documentos → 🧾 Notas fiscais** (código **403**). Regras em `src/notasFiscais.js`, DANFE em `src/danfe.js`, rotas em `/api/notas`.

- **DANFE A4 com várias folhas:** `danfeFolha` monta a 1ª folha e um `<template class="danfe-cont">` (cabeçalho repetido + tabela de itens); `src/danfePaginar.js`, embutido na página (a CSP da rota só aceita script embutido), mede a altura real e move as últimas linhas para folhas novas até cada uma caber em 280 mm, e numera "Folha x/y". Itens em `table-layout: fixed`, linhas com `break-inside: avoid`.

- **Consulta de notas** (substitui "Todos os registros" no menu): filtros em duas linhas (`.nf-filtros`/`.nf-linha-filtros`: busca, transportadora, entrega, situação; período, período pela, ordem) e os demais em "Mais filtros" (`<details id="nfMaisFiltros">`); resumo em quadros compactos (`.nf-resumo`); colunas Transportadora / CT-e e Entrega (entregue com data/origem/recebedor, atrasada, em trânsito com previsão e última ocorrência, aguardando CT-e); `GET /api/notas` aceita `entrega=entregue|pendente|atrasada` e `transportadora=`, a busca acha também CT-e, transportadora e redespacho, e os totais trazem `entregues`, `nao_entregues`, `atrasadas`. No alto, Lançar registro manual (`btnNovoRegistro`), Tela cheia e Excluir marcadas (`POST /api/fretes/excluir-lote`); no detalhe, Histórico de rastreamento (`epVerOcorrencias`) e Abrir o registro do frete (`epAbrirRegistro`). As janelas do registro (`painelFormRegistro`, `painelCanhoto`, `painelBuscarEndereco`) passam para o `body` ao carregar, para abrirem de qualquer tela. A 402 fica fora do menu (`.nav-escondido`) e abre pelo Ctrl+K 402; "Aguardando CT-e" da Visão geral abre a consulta filtrada (`window.abrirConsultaNotas`).
- **Conferir com o ERP** (`#vgFatConferir`, `public/js/faturamentoDia.js`): lê as linhas coladas (nº da NF = número de 4 a 9 dígitos fora de parênteses, preferindo 5+; valor = 1º valor em reais) e chama `POST /api/notas/conferir-dia` (`conferirDia`: notas do sistema no dia, com o que tira da soma; as dos números colados em outra data; as de `notas_sem_frete`). A comparação nota a nota é feita na tela.
- **Notas sem frete** (`notas_sem_frete`): `registrarSemFrete` em `tratar_nfe` guarda chave, número, série, emitente, data e motivo das NF-e puladas (sem circulação/baixa de estoque, complementar, entrada/devolução, exportação); `faltandoNaSequencia(rows, semFrete)` não conta esses números como faltando e devolve `sem_frete` (linha cinza `.nf-sem-frete` na 403); faixas e itens têm `anterior`/`proxima`.
- **NF-e dentro de outro registro:** a junção da NF-e pelo número (`tratar_nfe`) só pega registro principal (`frete_principal_id IS NULL`). `soltarNotasDentroDeOutroRegistro` (`src/notasFiscais.js`, roda em `completarTodos` e no reenvio) acha linhas de CT-e a mais com `chave_nfe`: NF diferente da do principal (ou principal já com NF-e) vira registro próprio (sem `frete_principal_id`/`vinculo_cte`, recalcula o frete e o alerta do principal); mesma NF e principal sem chave, a chave/XML passam para o principal.
- **NF-e enviada de novo** (chave já existe, erro 23505 em `tratar_nfe`): `notaJaImportada` completa o registro pelo XML (`xml_nfe_original` se faltava, `numero_nf`, `data_emissao_nf`, cliente, UF, valor; `completar()` quando série/emitente diferem do XML ou falta a operação); `faltandoNaSequencia` agrupa pela série sem zeros à esquerda e pelo CNPJ só com dígitos; o `enviarXmls` da 403 mostra a resposta de cada arquivo e responde onde a nota está e por que pode não aparecer (`frete_principal_id`, cancelada, denegada, CT-e cancelado). A consulta de notas (`src/notasFiscais.js`) usa `consultaCliente(..., { comCteCancelado: true })`: CT-e cancelado não esconde a NF-e.
- **Mesmo pedido em mais de uma NF-e:** `tratar_nfe` (`src/routes/upload.js`) só junta pelo pedido num registro sem `chave_nfe` (CT-e, planilha, manual) cuja NF é a mesma ou vazia; senão cria registro novo e anota "Mesmo pedido X da NF Y" nas duas. As notas que a regra antiga apagou saem do registro de auditoria (`importar_nfe` "novo registro"/"vinculou ao registro" do mesmo registro com NF diferente): `GET /api/notas/substituidas` (`notasSubstituidas`), aviso `#nfSubstituidas` na 403 com "Enviar os XML".
- **Falta a nota → Enviar o XML:** na linha amarela da sequência, o botão `data-nf-enviar-xml` (admin ou `pode_enviar_xml`) escolhe XML/.zip e manda para `POST /api/upload/nfe` ou `/api/upload/zip` (o mesmo do Enviar XML) e recarrega a lista.
- **Faturamento do dia na Visão geral** (`#vgFat`, `public/js/faturamentoDia.js`): `GET /api/notas/faturamento-dia?data=AAAA-MM-DD` (padrão hoje, fuso de Brasília) soma as NF-e emitidas na data (`valor` = só as de venda, base também de `estados`, `dias`, `semana_passada` e `ticket_medio`; `valor_total`/`notas_total` = venda + bonificação; `valor_venda`/`valor_bonificacao` à parte), entre as de venda e bonificação (`fretes.nf_operacao IN ('venda','bonificacao')`, sem canceladas/denegadas, uma vez por chave; `valor_venda`/`valor_bonificacao` e `fora` com `outras`, `sem_xml`, `lendo`). A operação vem do CFOP dos itens do XML (`classificarOperacao` em `src/notasFiscais.js`, colunas `nf_natureza`, `nf_cfops`, `nf_operacao`, lidas na importação e, nas notas antigas, ao ligar); `GET /api/notas?operacao=faturamento|venda|bonificacao|outra|sem_xml` e devolve notas, valor, peso, volumes, clientes, ticket médio, os 5 estados (UF do destinatário) com `pct`, `outros`, os 14 dias até a data (`dias`) e o mesmo dia da semana anterior (`semana_passada`). Clique no estado ou em "Ver as notas do dia" abre a 403 filtrada (`abrirConsultaNotas({ de, ate, uf, abrir: true })`); 14 dias em linhas (`.vg-fat-lin`: dia, barra deitada e valor exato na horizontal, o mais recente em cima, dia sem nota em linha fina, média como linha tracejada vertical em `--m`), igual na imagem; clique num dia muda a data; recarrega o dia da tela ao voltar para a Visão geral, a cada 2 min e no evento `nexofrete:notas-alteradas` (disparado ao fim do Enviar XML e dos envios da 403).
- **Visual do Faturamento do dia:** três cartões `.vg-fat-card` (resumo com `.vg-fat-hero`, `.vg-fat-pill` da comparação, `.vg-fat-kpi` com ícone e `.vg-fat-mix` venda x bonificação; estados com a posição e os 3 clientes; 14 dias), em 3 colunas acima de 1500 px, 2 até 760 px e 1 no celular.
- **Os 3 maiores clientes do dia** (`clientes_top` em `faturamentoDia`): só venda, agrupados pela raiz do CNPJ (8 dígitos; CPF ou nome inteiros), com `filiais`, `cidade`/`uf` (quando é uma só) e `pct`; no painel (`.vg-fat-cli` ouro/prata/bronze; clique abre a 403 com `destinatario` = raiz), na imagem e no texto.
- **Texto para o WhatsApp** (`textoMensagem(d)` em `public/js/faturamentoDia.js`): mensagem com os números do dia (negrito `*...*`), destaques (estado com 30%+ do dia; estado com média por nota 2× a do dia), "parcial até as HHhMM" no dia de hoje; botão "Copiar texto" (`clipboard.writeText` ou `execCommand('copy')` fora de https) e legenda do `navigator.share`.
- **Imagem do faturamento do dia** (`#vgFatImagem`): `desenharImagem()` em `public/js/faturamentoDia.js` desenha num canvas 1080 px (escala 2, tema claro fixo) o resumo do dia com o logo e o nome de `/api/empresa`; a janela oferece copiar (`ClipboardItem`, só em contexto seguro), compartilhar (`navigator.share` com arquivo) e baixar `faturamento-AAAA-MM-DD.png`.
- **Relatórios de entregas (324)** (`src/relatoriosEntregas.js`, `src/routes/relatoriosEntregas.js`, `public/js/relatoriosEntregas.js`): relatórios 35 a 50 — previstas, realizadas, atrasadas, hoje, próximos 7 dias, pendentes, em trânsito, por transportadora/cliente/cidade/estado, ocorrências (categorias por texto, `so_problemas`), reentregas (CT-e filho `vinculo_cte = reentrega` + ocorrências), comprovantes (campos `canhoto_*`), rastreamento por transportadora (`rastreio_ultima_em`, `rastreio_problema`) e SLA. `GET /api/relatorios-entregas` (catálogo) e `GET /api/relatorios-entregas/:numero?de=&ate=&transportadora=&cliente=&cidade=&uf=` (`{colunas, linhas, resumo}`), permissão `pode_ver_relatorios`, escopo por cliente do usuário. Período padrão: últimos 30 dias. `window.abrirNotaDetalhe(id)` abre o detalhe da nota (filtro `id` em `/api/notas`).
- **Relatórios financeiros (329)** (`src/relatoriosFinanceiro.js`, montado por `src/relatoriosEntregas.js`; rota `/api/relatorios-financeiros` (`.financeiro`, permissão `pode_ver_financeiro`, tela `financeiro_emb` em `acessoTelas`)): relatórios 51 a 60 sobre os CT-e (critério `CONTA` dos Indicadores; a pagar = CT-e − glosa) e as `faturas_frete` (a pagar = `valor_informado` ou `valor_ctes − total_glosas`); 59 usa as notas `nf_operacao = venda` e o frete da nota (`frete_rateado` ou o CT-e, mais os CT-e filhos). Faturas: `drill: numero`, `drillValor: id` (o detalhe são os CT-e da fatura); `abrir: 'fatura'` abre os CT-e numa janela (relatório 55 com `?detalhe=<id>`).
- **Pátio e portaria (420 a 423, embarcador)** (`src/patio.js`, `src/routes/patio.js`, `public/js/patio.js`, `public/patio.html` + `js/patioMotorista.js`; tabelas `patio_docas`, `patio_visitas`, `patio_eventos`, `patio_config`; tela `patio` em `acessoTelas` com o modelo "Portaria e pátio"; módulo `patio` em `permissoes.MODULOS`): visita agendado → aguardando (check-in) → chamado → em_doca → liberado → saiu (ou cancelado / nao_compareceu). `simular()` (puro, `test/patio.test.js`) dá a alocação e a previsão: prioridade [na janela + tolerância → pela hora agendada; atrasado/sem agendamento → pela chegada], doca compatível (operação, `veiculos`) que libera primeiro, tempo = informado > média real da doca/operação em 60 dias (≥ 3) > `minutos_padrao`, +5 min de deslocamento. `alocarFila()` chama sozinho quando `alocacao_automatica` (no check-in, no fim e na saída). Check-in aceita o link do QR (`?c=`), o código de 8 letras ou a placa (agendamento de ontem a amanhã). Saída de carregamento grava `fretes.data_saida` das `frete_ids`. Público: `GET /api/patio-publico/:codigo` e `/:codigo/qr.svg` (sem login, com limite de requisições).
- **Ordens de coleta e descarga (424, embarcador)** (`src/ordensColeta.js`, `src/routes/ordensColeta.js`, `public/js/ordensColeta.js` na aba `data-pa-aba="ordens"` do Pátio, `public/coleta.html` + `js/coletaPublica.js`): tabela `ordens_coleta` (token do link, notas e `frete_ids`, totais, `coletar_em`/janela, resposta e `visita_id`). Candidatas: CIF, 45 dias, sem CT-e, sem saída e fora de ordem aberta (`ABERTAS`). `POST /api/ordens-coleta` (`enviar: true` manda o e-mail com o documento anexo; se o e-mail falhar, volta `aviso`), `/:id/enviar`, `/:id/cancelar` (cancela o agendamento ainda não chegado), `/:id/documento`. Público (sem login, limite por minuto): `GET /api/ordem-coleta-publica/:token`, `POST .../aceitar` (cria ou altera a visita do pátio com `patio.criar`/`atualizar`; devolve o código do motorista) e `.../recusar`. `situacao()`: rascunho, aguardando confirmação, sem resposta (4 h), confirmada, atrasada, no pátio, coletada, não compareceu, recusada, cancelada (pela visita do pátio). Descarga (`tipo = 'descarga'`, `dfe_ids`, `fornecedor`): `candidatasDescarga()` lista as NF-e de compra de `dfe_recebidos` (destinatária, autorizada, não desconhecida, 60 dias, sem `notas_entrada` lançada, fora de ordem aberta), com transportadora, volumes, peso e origem lidos do XML (`doXmlCompra`); `GET /api/ordens-coleta/candidatas?tipo=descarga`; aceitar cria a visita com `operacao = 'descarga'` e o fornecedor; `situacao()` dá "Descarregada" na saída.
- **Painel de expedição (425, embarcador)** (`src/expedicao.js`, `GET /api/ordens-coleta/expedicao[?fob=1]`, `public/js/expedicao.js` na aba `data-pa-aba="expedicao"` do Pátio, atualiza a cada 20 s): notas de venda dos últimos 45 dias sem saída e sem CT-e, mais as expedidas hoje (`data_saida` ou `data_emissao_cte` de hoje); a ordem aberta de cada nota por `LATERAL` em `ordens_coleta.frete_ids` e a visita do pátio; `etapa()` (sem ordem, rascunho, enviada, sem resposta, confirmada, atrasada, no pátio, expedida hoje); por transportadora, alertas (`DIAS_PARADA` = 2) e indicadores. "Pedir coleta" chama `window.OrdensColeta.nova('coleta', { transportadora, ids, depois })`.
- **Kanban gerencial (426) e Minha doca (427)** (`public/js/kanbanPatio.js`, abas `kanban` e `doca` do Pátio): `GET /api/patio/kanban` (`patio.kanban()`: visitas agendadas nas próximas 24 h, no pátio e que saíram hoje, por status, com `etapaKanban()` = minutos na etapa e o alerta: atrasado, não veio, espera > 60 min, chamado > 15 min, doca além de `minutos_previstos`/média/padrão, liberado > 20 min); quadro de notas com as etapas de `/api/ordens-coleta/expedicao`. Os botões dos cartões e da tela da doca usam os `data-checkin`, `data-chamar`, `data-iniciar`, `data-finalizar`, `data-saida`, `data-voltar` do `js/patio.js`. Minha doca usa `/api/patio/painel` e guarda a doca em `localStorage.patioMinhaDoca`.
- **Cargas (430 a 433, embarcador)** (`src/cargas.js`, `src/routes/cargas.js` em `/api/cargas`, `public/js/cargas.js`, seção `pagina-cargas` com `data-cg-aba`; tela `cargas` em `acessoTelas`): tabelas `embarques` (notas, modalidade fracionada/lotação, veículo, capacidade, frete previsto, `ordem_id`), `pre_conhecimentos` (frete esperado por nota, componentes, origem tabela/lotação, enviado), `transportadora_capacidades` (veículos, kg e m³ por dia) e `tabelas_lotacao` (valor da viagem por destino e veículo). Regras puras testadas: `ocupacao`, `ratear` (peso, senão valor, senão igual), `conferir` (2% ou R$ 2), `opcoesLotacao`, `avisoCapacidade`. Programado por dia = embarques abertos (`EMB_ABERTO`) + ordens de coleta enviadas/aceitas fora de embarque. Fechar o embarque gera os pré-conhecimentos; `POST /embarques/:id/ordem` cria a ordem de coleta (`ordensColeta.salvar`, com `enviar` opcional).
- **Pedidos por referência (411)** (menu Finanças » Faturamento; `src/pedidosReferencia.js`, `src/routes/pedidosReferencia.js` em `/api/pedidos-referencia`, `public/js/pedidosReferencia.js`, seção `pagina-pedidos-referencia`, prefixo `prf`): a planilha do ERP "Pedido grupo por referência" (uma linha por pedido × produto; `tipo()` = Nr. pedido + Cód. produto + Qt. pedida, reconhecida em `pedidosPasta.processar` antes da Timeline, que também tem "nr pedido") vai para `pedidos_itens` (os pedidos da planilha são trocados inteiros; `pedidos_config.itens_leitura` guarda a última). `qtd()` lê "1.250" como 1250 (milhar do ERP). `GET /pedidos?de=&ate=&busca=&operacao=&faturados=1` agrupa por pedido (itens, unidades, caixas, NF por Nr. documento ou `fretes`, status do WMS); `POST /relatorio` {pedidos} soma por `codigo`: unidades, `caixas()` = fechadas (floor de unidades ÷ embalagem) + avulsas, e o mesmo por pedido; `POST /planilha` (arquivo). Campo Cliente / grupo (`nomeGrupo`, sugerido quando todos os pedidos são do mesmo cliente) vira o título; cartões de Pedidos e Volumes em destaque e resumo por pedido (`porPedido()`). Impressão A4 deitada com a logo `img/nexofrete-horizontal-fundo-claro.svg`, o nome do grupo, os totais grandes e caixinha por referência; Excel com Por referência, Referência x pedido e Por pedido, no navegador.
- **Antecipados (409)** (da planilha só de antecipados — `tipo().so` — `importar()` grava todos os pedidos: `lerTudo().todos` com `antecipado`; os não ANTECIPADO entram com `cobranca = 'a_prazo'`, cartão A prazo, e vão para `a_cobrar` se o ERP mudar o prazo para ANTECIPADO; a Timeline com PRAZO continua só com os antecipados. `pedidos_antecipados.valor_cobrar` = parte da nota cobrada antes, `PUT /:pedido {valor_cobrar}`, usada no e-mail — linha VALOR A COBRAR ANTECIPADO e assunto —, nas somas dos cartões e no Excel; `copiado()` passa `a_cobrar` e `a_prazo` para `enviado`; `resumo.todos` conta o período inteiro) (menu Finanças » Faturamento; `src/antecipados.js`, `src/routes/antecipados.js` em `/api/antecipados`, `public/js/antecipados.js`, seção `pagina-antecipados`, prefixo `ant`): pedidos com PRAZO contendo "ANTECIP" na planilha do ERP (NR_PEDIDO, CNPJ/CdCPF_CGC, NM_CLIENTE, NM_CURTO, ESTATUS_PEDIDO, DT_PEDIDO, VL_IPI, VL_ST, VL_ST_INTERNA, TOTAL_PRODUTOS, TOTAL_PEDIDO, CdChamada/NmCurto = vendedor, NmPreco = tabela, PRAZO) gravados em `pedidos_antecipados` (dados JSONB; `cobranca` a_cobrar/enviado/pago/nao_cobrar com quem e quando; `copiado_em/por`; `obs`). `tipo(buffer)` reconhece a planilha pela coluna do prazo (`COLUNAS.prazo`: PRAZO, CONDICAO_PAGAMENTO, FORMA_PAGAMENTO, NM_CONDICAO...; antecipado = `/ANTEC/i`) (`so` = sem DT_PEDIDO_LIBERADO: não passa pela importação da Timeline em `pedidosPasta.processar`, para não sobrescrever o `erp_pendentes`); reimportar atualiza os dados e mantém a cobrança. Os outros campos também aceitam vários nomes (`COLUNAS`: NM_VENDEDOR, VL_TOTAL_PEDIDO, VL_PRODUTOS, VL_ICMS_ST, NM_TABELA_PRECO...); o upsert faz `dados || jsonb_strip_nulls(novo)` (a planilha sem um campo não apaga o que outra trouxe) e, sem total, `lista()` usa o `valor_faturado` da Timeline (`total_da_timeline`). `importar()` também grava o prazo de todos os pedidos da planilha em `pedidos_prazo` (só o que mudou), usado quando a busca por número não acha o pedido (`nao_achou`: prazo, se estava na planilha, se está no sistema). A busca só de dígitos ignora o período e o cartão; o grupo `faturados` (tem NF por `fretes` ou `erp_pendentes`, cobrança a_cobrar/enviado) sai de A cobrar/Enviado. `registrarLeitura()` grava em `pedidos_config.antecipados_leitura` {com, sem} a última planilha do ERP com e sem a coluna do prazo (arquivo, linhas, coluna, antecipados, prazos encontrados, `faltam` = campos sem coluna, `colunas` = os títulos da planilha), que a tela mostra acima da lista. `GET /api/antecipados?cobranca=&busca=&de=&ate=` (com o status do WMS, a NF e `leitura`), `POST /planilha` (arquivo), `POST /copiado` {pedidos} (a_cobrar → enviado), `PUT /:pedido` {cobranca, obs}. Na tela, o campo `#antBusca` é o mesmo elemento entre os redesenhos (`desenhar()` o devolve no lugar, com o foco e a seleção) e `carregar()` descarta respostas de buscas antigas (`seqCarga`). O e-mail para o financeiro é montado no navegador (o cliente sai com o nome completo, NM_CLIENTE, em `nomeCli()` e no assunto; o nome curto não entra): `assunto()`, `emailHtml()` (tabela com estilos na linha, para colar no Outlook/Gmail) e `emailTexto()`; `copiarFormatado()` põe text/html e text/plain na área de transferência (ClipboardItem com HTTPS; sem HTTPS, `execCommand('copy')` com o evento copy). "Abrir no e-mail" = `mailto:` com Para (guardado no localStorage `nexofreteAnt.para`) e assunto; o corpo fica copiado para colar.
- **Mesa de operação em abas** (padrão da tela 408; `src/mesaAbas.js`, `GET /api/mesa/abas?aba=&busca=`): `abas()` separa os pedidos dos últimos 60 dias em sem_lib (integrados sem e-mail do comercial) / emitir (integrados liberados; os emitidos no fim) / sep_sem (em separação sem separador) / sep_com (com separador) / nao_conferiu ("Em conferência") / nao_faturou ("Finalizados", aguardando nota) / cancelados (com `linha()`: horas paradas, vermelho pelo limite, motivo, emissão, prioridade, `lib_comercial` — a última liberação do comercial —, `etq_em`/`etq_por`/`etq_qtd` da impressão das etiquetas no WMS; sep_sem/sep_com mostram as colunas Lib. comercial e Etiquetas impressas, e o tempo de sep_sem conta de `sep_inicio` ou, sem ele, de `etiquetas_em`); emitir ordena prioritários › agendados › antigos, `BLOQUEIO` (observação) e sem liberação comercial vão para o fim, e `acumulado`/`cabe` contra o pode mandar. **Controle de volumetria** (`.mxa-vol`, `cartaoVolumetria()`): `abas()` devolve `volumetria` {etapas: separacao/conferencia/nota/mapa com volumes e pedidos, pedidos: [...]} contada sobre `pedidos()` inteiro (a busca não muda): conta do cartão 3 (Em separação) até o pedido ter `nf` e `mapa` (`fretes.numero_mapa`, agora em `pedidos.pedidos()` como `mapa`; nos pendentes, `dados.numero_mapa`), fora os cancelados e os já coletados/entregues; volumes = `qtd_etiquetas` ou, sem elas, os da nota (`volVolumetria`). `na_expedicao` = soma, `pode_mandar` = capacidade − em processo (o "até aqui cabe" usa o mesmo número). `coletado_hoje` (`coletadoNoDia()`): notas com `numero_mapa` e `COALESCE(mapa_data_referencia, data_coleta)` = hoje, agrupadas por mapa (descrição, transportadora, notas, volumes, peso), no cartão `.mxa-coletado`; os "ver" abrem `detalheVolumetria()`/`detalheColetado()` (`janelaMesa()`). `POST /api/mesa/emitir` {pedidos, desfazer} → `mesa_emissoes`; na aba emitir, o botão da linha é `🔄 WMS` (`wmsBtn()`/`atualizarWms()`: `POST /api/wms/consultar-carga` {carga} → `wms.consultarCarga()`, recarrega a aba e a ficha aberta do pedido); o Emiti ficou só no lote (Emiti os selecionados); `POST /api/mesa/pendencia` {chave aba:pedido, resolver, reabrir} → `mesa_pendencias` (resolvido some até o dia seguinte; a coluna Motivo saiu da tela: os motivos gravados foram copiados uma vez para `pedidos_observacoes_hist` com `origem = 'motivo'`, marcados em `mesa_pendencias.motivo_no_hist`). **Observação com histórico:** em todas as abas a coluna Observação é editável na linha (`editorObs()`: frases de `GET /api/pedidos/frases`, Enter salva, Esc cancela, `PUT /api/pedidos/observacao/:pedido`), com `obs_em`/`obs_por` (vermelho com 3 dias ou mais, `OBS_VELHA`) e o selo 🕘 `obs_qtd` que abre o histórico (`GET /api/pedidos/observacao/:pedido/historico` → `pedidos.historicoObservacao()`); `salvarObservacao()` grava em `pedidos_observacoes_hist` (numero_pedido, texto — NULL = removida —, usuario_nome, em, origem) quando o texto muda; a observação atual de cada pedido entrou no histórico na atualização; a ficha mostra a observação, Editar e o histórico; a atualização automática de 60 s espera enquanto a caixinha está aberta. "Motivos e limites" virou "Limites". **Ordenar:** clique no título (`CHAVE_ORD`, `ordenar()`): crescente, decrescente, volta à ordem da aba; vazios no fim; guardado por aba em `localStorage` (`nexofreteMesa.ordem.<aba>`) e usado no Excel e no PDF; na aba emitir, com ordem, some a linha "até aqui cabe"; `PUT /api/mesa/abas/config` {motivos, limites} → `mesa_config.motivos/limites` (`MOTIVOS_PADRAO`, `LIMITES_PADRAO`). A visão anterior fica em "Fluxo em colunas". Exportar (só no navegador): `COLS_EXP(aba)` define as colunas; Excel pela `window.exportarExcel` (esta aba ou todas, uma folha por aba, tempos em horas) e PDF numa janela A4 deitada para imprimir/salvar. **Mesa dinâmica:** "Ao vivo" (`ligarTimer()`: tique de 1 s com a contagem `#mxaVivoTxt`, recarrega a cada 60 s com `carregar({ auto: true })`, pausa com `.mxa-editor` ou a ficha no meio da tela; a ficha ao lado não pausa); `oQueMudou()` compara a leitura anterior (pedidos da aba aberta, totais das outras) e mostra o aviso `.mxa-aviso` por 2 min; `mesa_vistos` (dia, aba, numero_pedido, primeiro_em; 7 dias) grava o que está em cada aba nas leituras sem busca/filtro (`movimento()`): `entrou_em` por linha (selo NOVO por 1 h, pela hora do servidor), `entraram_hoje`/`sairam_hoje` por aba (cartões com ▲▼ e a barrinha de atrasados) e `vistos_desde`. A busca `?busca=` acha pelo cliente, nome curto, nº do pedido, nº do Mercus (o número de `pedido_cliente`, igual ao digitado) e vendedor (parte do nome); cada linha traz `mercus`, mostrado embaixo do pedido e na coluna Mercus da exportação. Linhas com `valor` (`valor_faturado`) e `vendedor` (primeiro `pedidos_antecipados.dados->>'vendedor'` — coluna NmCurto da planilha Pedidos Antecipados, em `pedidos.pedidos()`, que vale também para a ficha, o resumo/WhatsApp e a busca; sem ele, `fretes.erp_vendedor`, da coluna NM_VENDEDOR/VENDEDOR/NOME_VENDEDOR/NM_REPRESENTANTE/REPRESENTANTE da Timeline; nos pendentes, `dados.erp_vendedor`); coluna Valor só quando há valor. Resumo da aba (`.mxa-resumo`), filtros de um clique (`FILTROS`, guardado em `nexofreteMesa.filtro`) e vendedor; caixinha de marcar em todas as abas com a barra de lote (`.mxa-lote`: copiar/cobrar, mesma observação, priorizar, resolvido — `emLote()` um a um); barra de idade (`.mxa-idade`) e "verificar" acima de 30 dias; frases rápidas (as 3 primeiras de `motivos[aba]`) nas linhas sem observação; ícones de copiar e de prioridade na linha; teclado (↑↓/j k, Espaço, Enter, O, R, 1–7, /, Esc; `focar()`, `focoPed`); ficha ao lado (`#modalMesa.mx-lateral`, `body.mx-lat-aberta`, `fecharFicha()`; acompanha a linha em foco).
- **Mesa de operação (408)** (menu Finanças » Faturamento; `src/mesaOperacao.js`, `src/routes/mesa.js` em `/api/mesa`, `public/js/mesaOperacao.js`, seção `pagina-mesa-operacao`, prefixo `mx`): `painel()` usa `pedidos.pedidos()` dos últimos 60 dias (agora com `previsao` = `data_entrega_prevista`) e devolve indicadores do dia, `COLUNAS` (situações agrupadas, tempo na etapa por `desde()`, cor por `LIMITE_COLUNA`/`corDoTempo()`; 60 cartões por coluna, prioritários primeiro) e as exceções das `REGRAS` (gravidade 1 a 3, ação sugerida). Tratativas em `mesa_tratativas` (chave `regra:pedido`, dono, status, comentários JSONB; `POST /api/mesa/excecao` assumir/soltar/comentar/resolver/reabrir; resolvida some e volta 24 h depois se a condição continuar) e prioridade em `mesa_prioridades` (`POST /api/mesa/prioridade`). `GET /api/mesa/pedido/:pedido` = ficha (linha do tempo e tratativas; a impressão das etiquetas (`etqFicha()`: `etiquetas_em`, `usuario`, `qtd_etiquetas`; "ainda não impressas" se integrado sem impressão) fica num quadro no passo Integrado no WMS (na última integração), e o Início da separação usa só `sep_inicio` (com o separador); o passo Início da conferência ganha `blocoConf()`: Box, etiquetas conferidas/pendentes, % e as pendentes do pedido — com a conferência em aberto, a ficha chama `POST /api/mesa/pedido/:pedido/conferencia` → `wms.conferenciaAgora()` (1 vez por minuto por pedido) e se redesenha). Atualiza a cada 60 s; Tela cheia (`body.mx-tv`). Volumes da expedição: `indicadores.volumes` (etiquetas = `qtd_etiquetas`; impressas hoje = `sep_inicio` hoje; na expedição = Em separação + Em conferência; separados hoje; aguardando impressão; capacidade padrão em `mesa_config.capacidade_volumes` e a do dia em `mesa_capacidade_dia` (data, volumes, motivo), via `PUT /api/mesa/capacidade` {padrao, hoje, hoje_motivo, amanha}; `capacidades()` usa a do dia ou a padrão; `pode_mandar` = capacidade − na expedição); `volumes` por coluna e por cartão. Ao redesenhar a aba (marcar pedido, ordenar, atualização automática), `desenharAbas()` guarda e devolve a rolagem da lista (`.nf-rolagem`) e da página quando continua na mesma aba (`cont.dataset.mxaAba`); ao trocar de aba volta ao topo. **2ª liberação pela expedição do WMS:** `pedidosWms.gravar()` chama `registrarExpedicoes()` (tabela `pedidos_wms_expedicoes`: numero_pedido, expedicao_numero, data_inicial, cancelada, visto_em; semeada com as expedições já gravadas); com o pedido numa expedição diferente da gravada (e a nova não cancelada), limpa `DA_EXPEDICAO` (impressão, separação, conferência, OS, apontamento, Box) e o `mesa_emissoes` antes do upsert; linhas repetidas do mesmo pedido ficam com `melhor()` (ativa; entre ativas, número maior) e a antiga cancelada não sobrescreve a nova. `expedicoesDos()` → `wms_expedicoes` em `pedidos.pedidos()`; com mais expedições do que datas, `wms_integracoes` usa as datas das expedições (selo 🔁, filtro Só 2ª liberação, Excel); `reint(datas, exps)`/`reintPd()` listam as expedições; a ficha mostra um passo por expedição; a regra `reliberado` também pega `wms_expedicoes.length > 1`; na aba emitir o tempo conta da expedição nova. Excel (Só esta aba) e PDF levam só os pedidos marcados quando há algum (`selExp()`/`doMarcados()`; os botões mostram a quantidade); Todas as abas exporta tudo. `conferenciaAgora()` (ficha) também grava conferente, início e fim da conferência (`lerConferencia`) e a separação da OS (`lerSeparacao`, sem sobrescrever o apontamento); com `conf_fim`, `blocoConf()` mostra só a conferência finalizada; `semApontamento()` avisa no passo Início da separação quando não há apontamento do separador (status EM SEPARACAO ou conferência já feita). Cabeçalho da ficha (`.mx-cab`): número com a situação em pílula colorida (`.mx-sit-*`), os selos numa linha (`.mx-selos`), o cliente em negrito e destino/vendedor/volumes/peso/status do WMS em etiquetas (`.mx-cab-meta`). Na ficha, o título traz o selo `#mxExp` (`.mx-exp`, mesmo tamanho do número) com a expedição (`exp_wms`) e o Box; o clique copia o número e confirma no próprio selo. Selo `#mxMercus` (`.mx-exp.mx-mercus`) com o pedido do Mercus (`pedido_cliente` = `fretes.pedido_mercus`, PEDIDO_CLIENTE da Timeline, só os dígitos); o clique copia o número, que também vai no resumo. Botões `#mxCopiarResumo` (📋 Copiar resumo) e `#mxWhats` (💬 WhatsApp) na linha da prioridade: `resumoPedido()` monta o texto (negrito com `*`, passos feitos de `passos`, próximo passo, etiquetas, conferência e observação); o WhatsApp abre a **Imagem do pedido** (`public/js/pedidoImagem.js`, `window.nexoImagemPedido.abrir(dados, texto)`: canvas 1080 px de largura em 2x, altura medida numa primeira passada, com logo de `/api/empresa`, selos de expedição/Mercus, situação, avisos, etapas de `passos` — feito/próximo/pendente — etiquetas, conferência, observação e a marca Nexofrete; janela igual à do Faturamento do dia, com Copiar imagem (`ClipboardItem`), Compartilhar (`navigator.share` com arquivo), Baixar PNG e Copiar texto do `resumoPedido()` editável); não abre mais o `wa.me`.
- **Relatórios de pedidos (407)** (menu Finanças » Faturamento » Relatórios; `src/relatoriosPedidos.js`, números 107 a 116, montados por `src/relatoriosEntregas.js` na tela `pedidos`; rota `/api/relatorios-pedidos`, aberta a quem abre a tela Pedidos; seção `pagina-relatorios-pedidos`, prefixo `rpd`): usam `pedidos.pedidos()` (mesmo filtro do ERP e restrição de cliente) com os filtros cliente, separador/usuário do WMS, nº do pedido e transportadora. 107 separados sem NF-e (horas desde o fim da separação, faixa, NF no ERP sem XML), 108 em separação/conferência sem separador, 109 liberados e integrados aguardando separação (coluna No WMS: integrado, não chegou ao WMS), situação `Integrado` em `situacaoPedido()` (status INTEGRADO no WMS, sem separação iniciada; cartão e filtro na tela Pedidos), 112 parados além do limite (`LIMITE`: aguardando e integrado 24 h, em separação/conferência 4 h, separado 8 h; "Só problemas" manda `so_problemas=1`) — os quatro sem período (últimos 120 dias) e com a coluna "O que fazer" —; 110 tempo de cada etapa do pedido à coleta (`pedido_em` = a mais antiga entre `liberado_em` e `lib_comercial` → liberação → WMS → etiquetas → início/fim da separação → fim da conferência → NF → coleta = `saida_em` (`fretes.data_saida` com hora) ou `data_coleta` ou `emissao_cte`; `e0`..`e5` em horas com `horasDia()` — mesmo dia com uma ponta só com a data = 0 h —, `total_nf_dias`, `total_dias`, gargalo entre as 6 etapas; o resumo "Gargalo mais comum" é texto (antes saía NaN); médias e etapa mais demorada), 111 produtividade por separador e conferente (drill; o período é o da data da separação/conferência — `trabalhados()` busca os pedidos de até 60 dias antes de `de` e filtra por `sep_inicio`/`conf_inicio` —; uma linha por pessoa e função, grupo `NOME · conferência` para conferente; etiquetas/h, kg/h e min/etiqueta só com os pedidos que têm início e fim), 116 entrada × saída por dia (drill), 113 resumo por situação (drill), 114 com observação (o 115, etiquetas por usuário, foi tirado junto com as colunas Usuário e Data/Imp. Etq). Excel, PDF e impressão vêm da tela de relatórios.
- **Pedidos (405) e Pré-notas fiscais (406)** (menu Finanças » Faturamento; colunas renomeadas na tela e no Excel: Situação Wms, Liberação Erp, Data Inicial Wms, Expedição Wms, Início da Separação, Final da Separação — a importação da planilha do WMS aceita os nomes antigos e os novos; o grupo vale para os dois módulos, com `data-modulo` em cada item) (`src/pedidos.js`, `GET /api/pedidos` e `/api/pedidos/pre-notas`, `public/js/pedidos.js`, seção `pagina-pedidos` com `data-pd-aba`): pedidos = notas com `numero_pedido` (período pela data do pedido) + `erp_pendentes` ainda sem registro; `situacaoPedido()` (aguardando nota, faturado, em embarque, coleta pedida, coletado/em trânsito, entregue, cancelado) pelo embarque, ordem de coleta, saída, CT-e e entrega. Pré-notas = `erp_pendentes` + `fretes.pre_nota` dos últimos 60 dias, comparadas com `relatoriosOperacional.divergencias()`; `situacaoPrenota()` (a faturar, parada > 3 dias, NF sem XML, faturada confere/mudou, cancelada no ERP). Quem não vê todos os fretes só vê os pedidos do próprio cliente. **Busca** (`?busca=`): filtrada no SQL das notas (`LIKE` em pedido, Mercus, cliente, nome curto, CNPJ, NF, cidade e transportadoras, ou o pedido achado antes em `pedidos_wms`/`pedidos_observacoes`) e nos pendentes antes de juntar o WMS (`bate()`); embarque e ordem de coleta vêm numa consulta só (`unnest(frete_ids)` com `&&` no índice GIN), não mais uma subconsulta por linha. Na tela, `pedirLista()` numera as cargas e descarta a resposta de uma busca mais antiga; o campo ganha `.pd-buscando` enquanto espera. **Campos da planilha de pedidos (WMS):** a Timeline traz também `NM_CURTO`, `EXPEDICAO` e a hora de `DT_PEDIDO_LIBERADO` (`fretes.cliente_nome_curto`, `expedicao`, `pedido_liberado_em`; a expedição vale sempre a mais nova). Os dados do WMS ficam em `pedidos_wms` (por `numero_pedido`: status, data inicial, usuário, etiquetas, separação início/fim, cancelado, liberação, expedição; `origem` planilha/wms), gravados por `src/pedidosWms.js` (`POST /api/pedidos/wms`, planilha com os títulos da planilha de pedidos; recusa a planilha inteira quando a maioria dos valores de uma coluna não é do tipo dela). `situacaoPedido()` ganhou Em separação e Separado (antes da nota) e Cancelado pelo WMS. A importação do ERP grava `numero_pedido` na nota que chegou antes da planilha (achada pela NF). **Filtro pelo status do ERP:** a Timeline grava `ESTATUS_PEDIDO`/`TIPO_PEDIDO` em `fretes.erp_estatus_pedido`/`erp_tipo_pedido` (o mais novo) e em `erp_pendentes.dados` (`estatus_pedido`, `tipo_pedido`); `pedidos_config` (padrão `filtrar`, status `{A}`, tipos `{P}`; `PUT /api/pedidos/config`) filtra a lista em `pedidos()` (`passaFiltro()`) e os candidatos do WMS em `cargasParaConsultar()`. **Liberações comerciais repetidas** (`liberacoes_comerciais_hist`, uma linha por pedido e data de e-mail; `gravarDoEmail()` grava sempre e conta `novas_liberacoes`; `dosPedidos()` devolve `liberacoes`; `pedidos()` dá `lib_comercial_qtd`/`lib_comercial_lista`/`lib_comercial_ultima`, `relib_comercial` e o filtro `?relib=1`; o `liberado()` dos relatórios e da mesa usa a última; regra `reliberado` na Mesa de operação; PDF aceito no Carregar planilhas e na pasta). **Cancelado no ERP** (Timeline com `ESTATUS_PEDIDO = C`: `importarLinha()` grava em `erp_pendentes` com o status C e conta em `cancelados`; `pedidos()` deixa passar o C mesmo com o filtro do ERP, tira o que nunca chegou ao WMS, marca `cancelado_erp` e `alerta_cancelado` = no WMS com Data Inicial e sem cancelamento lá; na Mesa, aba cancelados com `onde` ERP/WMS/ERP e WMS e o alerta no topo). **2ª liberação pelo WMS** (`pedidos_wms_integracoes`: pedido + data; `lerPlanilha()` junta as datas da coluna de Data Integração/Data Inicial — não do `dth inicio` — em `integracoes`; `registrarIntegracoes()` grava e conta os que já tinham outra data; `integracoesDos()` → `wms_integracoes` em `pedidos()`; selo `.mx-reint` na tela Pedidos e na Mesa; filtro `reint=1` em `/api/mesa/abas`, que vale também para a 2ª liberação por e-mail — `lib_comercial_qtd > 1` —, com o selo roxo nas listas da Mesa). **Frases prontas da observação** (`pedidos_config.obs_prontas`, `pedidos.obsProntas()`/`salvarObsProntas()`; `GET /api/pedidos/frases`, `PUT` com quem edita registros; até 40, sem repetir; editadas na janela da observação). **Observações dos pedidos** (tabela `pedidos_observacoes` por `numero_pedido`, até 500 caracteres; `pedidos.salvarObservacao()`, `PUT /api/pedidos/observacao/:pedido` com quem edita registros, texto vazio apaga; entra na busca e no Excel). **Liberação comercial** (`src/liberacaoComercial.js`, tabela `liberacoes_comerciais` por `numero_pedido`): `POST /api/pedidos/liberacao-comercial/pdf` (até 20 PDFs; texto pelo `unpdf`, dependência nova) → `lerEmail()` acha a data do cabeçalho (`dataDoEmail()`: "Data Qua, 2026-11-25 17:55", "Enviado: quarta-feira, 25 de novembro de 2026 17:55", "Date: 25/11/2026 17:55") e os "Nr. Pedido: N - Cliente: ..."; grava `origem = 'email'` ficando a data mais antiga, sem trocar `origem = 'manual'`. `PUT /api/pedidos/liberacao-comercial/:pedido` (vazio apaga). **Carregar planilhas** (`POST /api/pedidos/planilhas`, até 10 arquivos, quem edita registros; botão e arrastar para a tela): `pedidosWms.tipoDaPlanilha()` lê os títulos — `NR_PEDIDO` = Timeline do ERP (`importacaoErp.importarBuffer`), colunas só do WMS (`SO_DO_WMS`) = planilha do WMS (`pedidosWms.importar`, gravação em lote com `UNNEST`; colunas novas `conferente`, `conferencia_inicio`, `conferencia_fim`); as duas = as duas importações; nenhuma = recusada. **Timeline mais rápida** (`importacaoErp.importarLinhas()`): `importarLinha()` por linha; `erp_linhas_vistas` guarda a assinatura (sha1 das linhas do pedido) e o `frete_id` aplicados — linha igual, com a nota ou a espera (`erp_pendentes`) ainda lá, é contada em `sem_mudanca` e não é aplicada; as demais vão 4 em paralelo (linhas do mesmo pedido em ordem); `{ forcar: true }` (Carregar tudo de novo) aplica tudo; `reconciliarCtesSoltos()` só quando algo mudou. **Atualizar Tudo automático do Excel** (`ferramentas/atualizar-planilha-excel.ps1` + `ferramentas/instalar-atualizacao-planilha.bat`): tarefa "Nexofrete - Atualizar planilha" no Agendador do Windows (`schtasks /SC DAILY /RI /DU /IT`, rodando `wscript.exe atualizar-planilha-oculto.vbs` — sem janela; o Terminal do Windows 11 ignora o `-WindowStyle Hidden`) que abre o Excel por COM, atualiza cada tabela ligada a consulta (`ListObject.QueryTable` e `Worksheet.QueryTables`: `BackgroundQuery = $false` + `Refresh($false)`, conferida pelo retorno do `Refresh` — True atualizou, False cancelada; o `RefreshDate` não muda quando a atualização é por script —, com as linhas) e as conexões que não alimentam tabela (`Connection.Refresh()`), espera (`CalculateUntilAsyncQueriesDone` e `Refreshing`) e confere — nenhuma atualizada = não salva e anota o motivo —, salva e fecha (`-Visivel` mostra o Excel; `testar-atualizacao-planilha.bat`); com `~$`: trava esquecida (não está em uso) é apagada, planilha aberta no Excel do mesmo usuário (`GetActiveObject`) é atualizada e salva ali mesmo, aberta em outro computador é pulada; log em `atualizacao-planilha.log` na pasta, cuja última linha `pedidosPasta.config()` devolve em `excel_ultima`. **Pasta das planilhas** (`src/pedidosPasta.js`, tabela `pedidos_pasta`: caminho, intervalo, `arquivos` = {nome: "mtime:tamanho"}): `agendar()` (cron a cada minuto, roda quando passou `intervalo_min`) → `verificar()` lê a pasta (sem subpastas; .xlsx/.xls/.csv; sem `~$`; espera 20 s depois da última gravação), carrega os novos ou alterados com `processar()` (o mesmo do botão; Timeline primeiro) e grava o resultado; não move nem apaga. Além do intervalo, `vigiar()` usa `fs.watch` na pasta: ao salvar uma planilha (ou chegar um PDF), espera 25 s (o arquivo parar de gravar) e roda `verificar()`; `religarVigia()` no início, ao salvar a configuração e a cada minuto (volta a vigiar se a pasta mudar ou o vigia cair); `config().vigiando`. `GET/PUT /api/pedidos/pasta` (PUT só admin), `POST /api/pedidos/pasta/verificar` {todos}. Andamento: `GET /api/pedidos/pasta/andamento` (arquivo i/n, etapa, linhas feitas/total; `importacaoErp.importarBuffer(buffer, usuarioId, aoAndar)` avisa a cada 25 linhas), lido pela janela a cada 0,7 s para a barra. "Quantidade de Volumes (CXS)" → `qtd_etiquetas`. Sem coluna de cancelamento, `cancelado` vem do status (`/CANCELAD/`). Placa, motorista, % conferência, itinerário, tipo do pedido e Imprimir saíram da tela (Resumida) e do Excel (continuam em `pedidos_wms` quando a consulta ao WMS os grava). CSV do WMS (`lerCsv()`: ";" sem aspas, UTF-8 ou Windows-1252; colunas depois de PRODUTO/DESCRIÇÃO lidas da direita quando o texto tem ";"): Acompanhamento da Separação (Número do Pedido, Status, Data Integração, Data Inicio/Fim Sep., Nome Separador, Data Fim Conf., Nome Conferente, Data Finalizado; "Data Início Conf." lida por `diaQuebrado()` — vem "08/05/0026 00:00:00": só o dia, ano corrigido para 20xx, também da data 1926 que o Excel cria; a tela mostra só o dia com `dhDia()` e não calcula a duração) e Dados de Expedição (COD_EXPEDICAO, CARGA, DTH_INICIO, DTH_FINALIZACAO, SITUACAO_EXPEDICAO). Linhas repetidas do pedido são juntadas (`juntar()`: nomes juntos, início mais cedo, fim mais tarde); `pessoa()` descarta "APONTAMENTO ..."; `dataHora()` recusa ano antes de 1990; no `gravar()`, data sem hora não troca a mesma data com hora. Filtro **Sem liberação comercial**: `GET /api/pedidos?sem_lib=1` (não cancelados sem `lib_comercial`, junto com a situação); `sem_lib_comercial` na resposta é a contagem do chip; o título da coluna também liga o filtro. Na tela: coluna Liberação comercial com ✏ (quem edita registros). **Ligação com o WMS** (`src/wms.js`, `/api/wms`, só admin): `wms_config` (url, usuário, senha com `criptografar()` do `rastreioLonngren`); `POST /api/wms/testar` → `diagnosticar()` segue até 5 redirecionamentos, lê o HTML (`lerHtml`: título, formulários e campos só pelo nome, pistas de tecnologia) e os scripts da página (`caminhosApi`: caminhos /api, /auth...), e `montarTexto()` monta o diagnóstico sem senha nem valores. O WMS é o Imperium (PHP, `POST /auth/login` com `username`/`password`, cookie `PHPSESSID`): `Sessao` guarda os cookies e segue os redirecionamentos, `entrar()` lê o formulário de login (campos escondidos e o botão) e detecta senha recusada; `POST /api/wms/testar-tela` abre `wms_config.url_expedicao` já logado e `descreverTela()`/`textoTela()` descrevem filtros (nome, rótulo, opções), tabelas (títulos e nº de linhas) e o Exportar, sem os dados. **Consulta automática:** `urlBusca()` reaproveita o endereço copiado do navegador (`/expedicao?submit=Buscar&...&control=roll`) trocando `dataInicial1`/`dataInicial2` pelos últimos `dias` e limpando os outros filtros; `lerGrid()` lê a tabela `grid-expedicao` pelos títulos e o "Total de N registros" (avisa quando vieram menos linhas); `paraPedidos()` faz uma linha por carga (= pedido; "SEM TRANSPORTADORA" não vira placa; CANCELADA → `cancelado`) e grava em `pedidos_wms` com `origem = 'wms'` (colunas novas: `expedicao_numero`, `tipo_pedido`, `placa`, `motorista`, `itinerario`, `expedicao_fim`, `conferencia_pct`, `imprimir`). `agendar()` (node-cron a cada 5 min) chama `talvezConsultar()`: ligado (`ativo`), dentro de `hora_inicio`/`hora_fim` (hora de Brasília no banco) e passado o `intervalo_min` (o dobro depois de falha). `GET /api/wms/situacao` e `POST /api/wms/consultar` (quem edita registros, 1 a cada 2 min). `situacaoPedido()` usa o status do WMS antes da nota (Em separação, Em conferência, Separado). Complemento por carga: `cargasParaConsultar()` (pedidos numéricos dos últimos 60 dias em `fretes`/`erp_pendentes`, sem `pedidos_wms` ou não FINALIZADO/CANCELADO, fora dos que vieram no período e de `wms_cargas_consultadas` recentes: 2 h achado, 12 h não achado; sem dados primeiro), até `wms_config.por_carga_max` (padrão 40), com `urlBusca(c, null, null, carga)` (só `codCargaExterno`) e 0,7 s entre as buscas. `buscarCarga()` faz uma carga; `consultarCarga()` (`POST /api/wms/consultar-carga`, "🔎 buscar" da linha, 1 por segundo por usuário) e `buscarTodos()` (`POST /api/wms/buscar-todos`: todos os candidatos, até 3000, em segundo plano, para ao pausar; com a lista da tela tira os finalizados com usuário/fim da separação/fim da conferência e os de `wms_cargas_consultadas` há menos de 15 min — `pulados`; primeiro uma busca pelo período de 31 dias — se veio só a 1ª página (`total` maior que as linhas) e faltam mais de 31 pedidos, repete dia a dia — grava as expedições e tira da lista os que vieram (`periodo`), lendo a OS de cada expedição uma vez — `osFeitas`, também passado a `buscarCarga()` —; depois os que faltam pela carga, 0,4 s entre as buscas (`completarOs(..., { semApontamento: true })`; no fim uma `buscarApontamentos()` do período grava os separadores); andamento em `situacao().busca` com `etapa`, `os_feitas`/`os_total` e `restante_s`, desenhado por `barraWms()` em `#pdWmsBarra` na tela Pedidos, lido a cada 2 s; com `consultar()` rodando, `buscarTodos()` não recusa: cria a busca com a etapa "esperando a consulta automática" e começa quando a trava solta (até 15 min); `situacao().consulta` = `consultaAtual` {origem, desde, etapa, feitas/total}, mostrada por `barraAuto()`; `travaVelha()` solta a trava de uma consulta presa há mais de 20 min). Com a integração pausada, nenhuma das duas consulta. **OS da expedição:** `lerOs()` acha quem imprimiu e a data em `/expedicao/os/index/id/<expedicao_numero>`: no Imperium, a tabela de histórico (Data | Usuário | Mapa | Etiqueta | Andamento), linha "Etiquetas Impressas" ou, no pedido separado por mapa, "Mapas Impressos" (a mais antiga, se houver reimpressão; `tipo` 'etiquetas' ou 'mapa', gravado em `pedidos_wms.impressao_tipo` e exposto como `impressao_tipo`/`etq_tipo`; com histórico e sem essa linha, `null`; `conferenciaAgora()` também grava a impressão quando ainda não havia, e a ficha chama essa leitura quando o pedido tem expedição e não tem impressão); sem histórico, rótulo de impressão, tabela usuário/data ou nome e data perto de "etiqueta". `lerSeparacao()` lê o separador e o início/fim da separação (tabela OS | Responsavel | Atividade | Inicio | Fim, atividade de separação; senão as linhas de separação do histórico) para `separador`, `separacao_inicio` e `separacao_fim`; `lerOs()` junta as duas leituras. **Separador pelo apontamento:** `/expedicao/index/apontamento-separacao` — no Imperium a tela é AngularJS e a busca é `buscar-separacoes-ajax` (por expedição, só vale a resposta com um plano dela — `temExp()` —; senão últimos 7 e depois 120 dias, porque sem datas o WMS pode devolver só os planos de hoje de outras expedições; a busca por período da rodada vai pelo menos 3 dias para trás; depois dela, `expedicoesSemSeparador(15)` busca uma a uma as expedições em separação sem `separacao_inicio`, revezando por `pedidos_wms.apont_consultado_em` (30 min); `expedicoesSemOs()` ordena as não finalizadas primeiro e pela `os_consultada_em` mais antiga; `conferenciaAgora()`, chamada pela ficha, também busca o apontamento quando falta início ou fim da separação; relativa à tela; tentado como POST de formulário, GET e POST JSON, com `X-Requested-With`; o modo que respondeu fica em `modoAjax`), lida por `lerSeparacoesJson()` (lista de planos em qualquer nível; campos pelo nome: exped*, equipe/separador — sem CPF, cliente ou usuário —, ini*, fim/final, status) ou `lerApontamentos()` se vier HTML; nunca `aplicar`/`validar`/`finalizar`. Com formulário comum, `formularioBusca()` escolhe o formulário com botão Buscar e campo Expedição e recusa qualquer um com botão que grave (`PERIGOSO`: adicionar, iniciar, finalizar, excluir...); `buscarApontamentos()` envia só esse formulário (por expedição, sem datas e, se vier vazio, os últimos 120 dias; ou por período), `lerApontamentos()` lê a tabela Planos de Separação (Equipe sem o CPF, Expedição em várias linhas, Data Início/Finalização, Status) e `separacaoDaExpedicao()` junta os planos (fim só com todos finalizados); `gravarSeparacao()` grava em todos os pedidos da expedição. Roda em `completarOs()` e uma vez por rodada pelo período. `POST /api/wms/testar-separacao` (admin). `os_leitura = 3` marca as lidas assim (as lidas antes voltam a ser lidas); a OS é relida a cada 2 h enquanto faltar quem imprimiu ou o fim da separação (expedição FINALIZADA: uma vez depois do fim); `completarOs()` grava `usuario` e `etiquetas_impressas_em` em todos os pedidos da expedição e `os_consultada_em`; roda no `buscarCarga()` (se o pedido ainda não tem usuário) e no fim de cada rodada (`expedicoesSemOs()`, a cada 2 h até aparecer). `lerResumo()` lê o quadro Resumo: na busca por uma carga, `Qtd. Etq. Válidas` vira `qtd_etiquetas`. `POST /api/wms/testar-os` (admin) com `descreverOs()`. **Conferência:** `lerConferencia()` lê na OS o conferente e o início (tabela Ordens de Serviço, atividade de conferência: "CONF. EXPEDIÇÃO"), o fim (coluna Fim ou a linha "Conferencia finalizada..." mais recente do histórico) → `pedidos_wms.conferente`, `conferencia_inicio`, `conferencia_fim` (`completarOs()`, `os_leitura = 5`; as de leitura 4 são relidas; relida a cada 2 h enquanto faltar `conferencia_fim`). `situacaoPedido()`: conferência começada e sem fim = Em conferência; com fim = Separado. Na tela: colunas Conferente, Início Conferência e Fim Conferência (Planilha, Resumida, busca e Excel). **Andamento da conferência:** `lerAndamentoConf()` lê na OS o Box e o quadro Etiquetas (Qtd. Etiquetas, Etq. Conferidas, Etq. Pendentes, % Conferencia); `linksEtiquetas()` acha o endereço do Visualizar Etiquetas (href/onclick/script com "etiq", nunca imprimir/reimprimir/cancelar/finalizar/gravar; completa `/id/` com o nº da expedição) e `lerEtqPendentes()` lê a tabela Etiquetas pendentes de conferência (Pedido, Etiqueta, Produto, Descrição, Grade, Volume, Carga); `gravarAndamentoConf()` grava `box`, `etq_conferidas`, `etq_pendentes`, `conferencia_pct`, `etq_pendentes_lista` (JSONB) e `conf_lida_em` em todos os pedidos da expedição; roda também em `completarOs()` (a lista só com pendentes e a conferência começada) e aparece no Testar OS. **Quem imprimiu as etiquetas:** `usuario` e `etiquetas_em` (de `pedidos_wms.usuario`/`etiquetas_impressas_em`) voltaram como colunas Data/Imp. Etq e Usuário (imprimiu) na Planilha e no Excel, e "impressas ..." na Resumida. **Atualizar do ERP (banco)**: `src/erpBanco.js` (tabela `erp_banco`, rotas `/api/pedidos/erp-banco` — GET config sem a senha, PUT e POST `/testar` só admin, POST `/atualizar` e GET `/andamento` para quem edita registros) lê do SQL Server (pacote `mssql`, `readOnlyIntent`, sem criptografia de transporte, instância nomeada `HOST\INSTANCIA` ou `HOST,porta`) as visões cadastradas com `SELECT * FROM [esquema].[visao]` (nome validado por `lerVisao()`: só letras, números e _), converte as datas para texto dd/mm/aaaa hh:mm:ss pelo relógio do SQL (`useUTC` + campos UTC), monta a planilha em memória (`paraPlanilha()`) e passa por `pedidosPasta.processar()`, como o Carregar planilhas; Timeline primeiro; senha com `criptografar()`; agendamento opcional (`ativo`, `intervalo_min`, `hora_inicio`/`hora_fim`). Na tela (`public/js/pedidos.js`): botão `#pdErpAgora`, `⋯ Mais › Ligação com o ERP (banco)` (`abrirErp()`, lê os arquivos .odc do Excel no navegador, em UTF-16 ou UTF-8) e a situação `#pdErpSit`. Arquivos `.odc` ficam fora do git (têm senha).
- **Mapa de carregamento pela planilha do ERP** (`src/importacaoErp.js`): a Timeline de pedidos traz `NR_MAPA_CARREGAMENTO`, `DS_MAPA_CARREGAMENTO`, `DT_REFERENCIA_MAPA` e `AJUDANTE_1_MAPA` → `numero_mapa`, `mapa_descricao`, `mapa_data_referencia` (e `data_coleta`) e `mapa_ajudante`. `aplicarMapa()` grava sempre o da planilha mais nova (`COALESCE(novo, atual)`), na importação e ao aplicar a linha de `erp_pendentes` quando a NF-e chega. Nos modelos de planilha de outros ERPs, os mesmos campos estão em `CAMPOS_IMPORTACAO`. A importação separada do relatório do mapa (`POST /api/importacao-erp/mapa-carregamento`) saiu; `src/importacaoMapa.js` ficou só com `paraData()`. **Transportadora do mapa** (`src/transportadoraMapa.js`): `TRANSPORTADORA_MAPA` ("NOME CNPJ:...", `separar()`) → `mapa_transportadora` e `mapa_transportadora_cnpj`; `lerMapaDaLinha()` reconhece a exportação com as colunas do fim deslocadas (transportadora em `DS_MAPA_CARREGAMENTO`, ajudante em `TRANSPORTADORA_MAPA`, saída em `AJUDANTE_1_MAPA`). `aplicar()` troca `fretes.transportadora` pelo nome do cadastro (CNPJ) quando `mesma()` diz que é outra empresa (a da NF-e segue em `transportadora_nfe`); `prazoPeloMapa()` usa `calcularParaRegistro` com a transportadora do mapa para gravar `prazo_dias_tabela` antes do CT-e (o trigger calcula `data_entrega_prevista` com a `data_coleta`). Comparação: inconsistência `MAPA` em `nfeCte.inconsistencias()` e relatório 106 (Operacional, `situacao()`). Com CT-e de outra transportadora, `prazoPeloMapa()` roda também no fim de `calcularEGravar()` (o frete fica pelo CT-e, o prazo pela do mapa). Entregas a acompanhar (`/relatorios/entregas-previstas`, `LEVA()`): com mapa, a transportadora é `fretes.transportadora` (a do mapa), com `pelo_mapa` e `transportadora_cte`; `rastreioLdrio.notasEmAberto()` inclui as notas coletadas pela transportadora do portal (CNPJ do mapa). Sem tabela da transportadora do mapa para o destino (`calcularParaRegistro` com erro), `prazoPeloMapa()` grava `fretes.mapa_sem_tabela` e não mexe no prazo: aviso "sem tabela: carga direta?" em Entregas a acompanhar e no 106 enquanto `carga_direta` não for marcada.
- **Carimbo da versão** (`src/carimbo.js`): `pacote()` = o mais novo entre `pacote.json.gerado_em` (empacotador) e a data do arquivo mais novo do servidor (a atualização pela tela mantém a data dos arquivos do pacote — `fs.utimesSync` em `copiarPorCima`); `atualizadoEm()` = `dados/ultima-atualizacao.json`, gravado ao aplicar a atualização. Em `/api/status` (login e rodapé do painel: "Nexofrete v… · data · atualizado em …"), `/api/sobre` e no console ao ligar.
- **Pessoas: funcionários e férias (270 a 272)** (`src/ferias.js`, `src/routes/ferias.js` em `/api/ferias`, `public/js/ferias.js`, seção `pagina-ferias` com `data-fe-aba`; tela `ferias` em `acessoTelas`, e `ferias.pode()`: admin, `pode_gerenciar_usuarios` ou a grade): tabelas `funcionarios` (admissão obrigatória), `ferias` (período aquisitivo, gozo, abono, adiantar 13º, status programada/aprovada/cancelada, `aviso_em`) e `ferias_config` (e-mails, dias de antecedência, e-mail diário às 7h20 por `node-cron`). Regras puras testadas: `periodos()` (aquisitivo e concessivo), `saldoPeriodo()` (vencidas, vencendo 90 dias, a programar, programadas, em aquisição), `validar()` (mínimo 5 dias, até 3 períodos com um ≥ 14, abono ≤ 10, saldo, sobreposição; avisos de concessivo, art. 134 §3º com feriados nacionais e Sexta-feira Santa, aviso de 30 dias). Avisos em `hoje.js` (área `rh`), no sino (`routes/notificacoes.js`) e no e-mail diário; documento do aviso de férias em `GET /api/ferias/:id/aviso`. **Situação atual no cadastro** (`funcionarios.ferias_vencimento`, `ferias_conceder_ate`, `ferias_dias_gozados`): `comAjuste()` acha o período cujo fim é o vencimento (até 45 dias), troca o concessivo pelo "conceder até" e cria férias "de cadastro" (`inicial: true`, só nas contas) com os dias gozados que faltam nos registros e com os períodos anteriores inteiros; usado no painel, na programação (`salvarFerias`/`validar`) e nos avisos; `situacaoAtual()` dá vencimento, conceder até, gozados, programados e restantes em `funcionarios()` (`ferias_atual`). `salvarFuncionario` recusa vencimento fora da véspera do aniversário da admissão. **Formulário de férias** (`formularioFerias()`, `GET /api/ferias/formulario?ids=` ou `?departamento=`, sem nada = todos os ativos): HTML A4 para imprimir/salvar em PDF, uma página por funcionário, com os dados e a situação atual preenchidos e os campos das datas (3 períodos), abono, 13º, regras da CLT e assinaturas.
- **Sem repetição entre relatórios**: o Scorecard (`GET /api/fretes/relatorios/scorecard`) usa a nota do relatório 69 (`relatoriosEntregas.rodar(req, 69, 12 meses)`), mais % retido e sinistros só informativos; 26/27/28 tiram as diferenças de `nfe_cte_aceites` (códigos NF_SEM_CTE, CTE_SEM_NF, DESTINATARIO, CIDADE, VALOR, PESO) e o 26 usa `dias` (padrão 3), como a 322; catálogo com `atalho` (16 → `r:cobIndevidas`; 62 → relatório 50) e `trabalho` (destino do `Navegar.ir` para a tela com as ações); `window.abrirRelatorio(pagina, numero)` abre um relatório de outra tela. Menu: cada tela num lugar só (Transportadoras, Tabelas de preço e Veículos e motoristas em Cadastros; Relatórios financeiros em Gestão).
- **Relatórios de planejamento (331)** (`src/relatoriosPlanejamento.js`, montado por `src/relatoriosEntregas.js`, tela `planejamento` na rota `/api/relatorios-entregas`, permissão `pode_ver_relatorios`): 81 analítico de transportadora (um CT-e por linha, critério `CONTA`), 82 curva ABC de clientes (notas de saída) e fornecedores (`nf_entrada`, `emitente_nome`), 83 rotas por transportadora (UF de origem pelos 2 primeiros dígitos da `chave_nfe`), 84 volumetria (dia até 62 dias, senão mês; `drill: periodo`), 85 simulação de histórico (notas com CT-e recalculadas em todas as tabelas com `contextoDestinos()` exportado de `routes/records.js`, a mesma conta do Melhor transportadora; até 2000 notas; uma coluna `t0..t7` por transportadora) e 86 curva ABC dos CT-e a mais por cliente (filhos `frete_principal_id` e complementares; detalhe = os CT-e). `curvaAbc(linhas, k)`: A até 80% acumulado (a linha que cruza ainda é A), B até 95%. Menu: grupo Gestão » Planejamento, um item por relatório (`data-rel`, aberto com `window.abrirRelatorio`; a seção guarda `data-rel` para o menu acender o item certo).
- **Relatórios operacionais (332)** (`src/relatoriosOperacional.js`, tela `operacional` em `/api/relatorios-entregas`): 87 NF-e × pré-nota (`fretes.pre_nota` JSONB: a linha da planilha do ERP, gravada por `importacaoErp` ao aplicar a linha de `erp_pendentes` na nota e, enquanto não há NF-e, a cada planilha; `divergencias()` compara valor, volumes, peso (2%), transportadora (nome contido), destino e cliente), 88 e 94 atalhos (13 e `r:consolidacao`), 89 arquivos pendentes por transportadora (`SEM_CTE`: CIF, 3 a 120 dias sem CT-e; `CTE_SEM_NOTA`; `edi_recebidos` aguardando/erro), 90 relação de CT-e com a situação, 91 integração (registros `auditoria.acao = 'importar_cte'`; origem pelo usuário automático, `origemCte()`), 92 produtividade (decisões em `fretes`, `auditoria`, `edi_recebidos.tratado_por`, `contestacoes`), 93 vigência (`vigencia_desde + validade_meses`), 95 restrição (`cliente_doc`/`cliente_por_raiz`, `descarga_clientes`), 96 doca (`patio_visitas`), 97 justificativas, 98 documentos por dia/mês, 99 pendências (situação de hoje) e 106 transportadora do mapa × NF-e × CT-e (`transportadoraMapa.situacao()`). 92, 93, 95 e 96 só para quem vê todos os fretes (`soTodos`). Menu: Operar » Controle operacional (`data-grupo="controle"`).
- **Recursos comuns das telas de relatórios (324 a 332)** (`public/js/relatoriosEntregas.js`, `telaRelatorios`): filtros `filial` (CNPJ do emitente; na 328, `unidade_id`), `nf` e `cte` (lista, sem zeros à esquerda), `status` (`fretes.status`; na 328, `romaneios.status`), com as listas em `GET .../filtros?tela=` (`opcoesFiltro`); situação da linha filtrada na tela; totalizador (`<tfoot>`, colunas somáveis); gráfico de barras (agrupados/período: coluna escolhida; listas: contagem por situação); Excel com o total; PDF pela impressão do navegador; drill-down: relatório com `detalhe(req, q, de, ate, valor)` responde `drill` (coluna-chave) e, com `?detalhe=<valor>`, devolve os documentos do grupo (`notasDoGrupo`, `notasDoPeriodo`, `listaAuditoria`, `viagensDe`); `abrir` diz o que os dois cliques abrem (`nota`, `romaneio`).
- **Relatórios de rotas e operação (328, transportadora)** (`src/relatoriosOperacao.js`, montado por `src/relatoriosEntregas.js`; rota `/api/relatorios-operacao` (`require('./src/routes/relatoriosEntregas').operacao`, permissão `pode_emitir_cte`/`pode_ver_relatorios`/`pode_ver_financeiro`, tela `romaneios` em `acessoTelas`); tela `telaRelatorios({ tela: 'operacao', campos: placa/motorista, pode })`): relatórios 71 a 80 pelos romaneios (`condicaoUnidades`). Km planejado: comprimento de `rota_planejada.geometria` ou unidade → cidades (`municipios`, × 1,3); km realizado: soma das distâncias entre posições de `veiculo_posicoes` (precisão ≤ 200 m); desvio: `monitoramento.distanciaAteLinha` × `config().desvio_km`; capacidade `veiculos.cap_kg`/`cap_m3`; custo: `acertos` (frete + vale-pedágio), `ajudantes.diaria`, `abastecimentos` da placa no dia, estimado por `frota.painel().custo_km`.
- **Relatórios de auditoria (327)** (`src/relatoriosAuditoria.js`, montado por `src/relatoriosEntregas.js`; tela `telaRelatorios({ tela: 'auditoria' })`): relatórios 11 a 24. Base `auditar()`: CT-e do período (`data_emissao_cte`, sem cancelados/complementares) com `valor_total_cte` × `valor_total_frete` (ou `valor_total_calculado`) e a tolerância de `toleranciaAuditoria.valorDe`, mais `auditoriaDetalhada.conferirFrete()` (componentes, taxa não prevista, peso, ICMS/CFOP). 14, 15 e 24 usam `resultadoAuditoria.gerar()` (só filtro de transportadora). 21: peso cubado e considerado lidos da `explicacao` do `auditoria_calculo`. 22: km estimado com `roteirizacao/municipios` (linha reta × 1,2) entre `cte_cidade_inicio`/`cte_cidade_fim`; frete por km × mediana da transportadora. 23: CT-e filho `vinculo_cte` redespacho/redespacho_nota. `GET /api/relatorios-entregas?tela=auditoria` e `GET /api/relatorios-entregas/11..24`. **100 a 105** (no mesmo módulo): 100 frete complementar (`vinculo_cte = 'complementar'` ou `tipo_cte = '1'`, com o CT-e original pelo `frete_principal_id`), 101 espelho de embarque (`EMB_CHAVE`: `numero_mapa`; sem mapa, data de saída/coleta/emissão + transportadora; detalhe = as notas), 102 espelho de pré-conhecimento (notas CIF sem CT-e com `valor_total_frete`/`valor_total_calculado` e as parcelas de `auditoria_calculo`), 103 CT-e por faixa de valor (`FAIXAS_VALOR`, `estratos()`), 104 fretes por componente (soma de `conferirFrete().componentes` + `cte_icms_valor`; detalhe = os CT-e do componente) e 105 estratificação das notas por faixa de peso (`FAIXAS_PESO`, frete da nota com reentregas e rateio).
- **Relatórios NF-e × CT-e (326)** (`src/relatoriosNfeCte.js`, montado por `src/relatoriosEntregas.js`; tela `telaRelatorios({ tela: 'nfecte' })`): relatórios 25 a 34 — NF-e de cada CT-e (notas cobertas via `cte_coberto_por`, CT-e filhos pela nota de origem), NF-e sem CT-e (mesma regra de "Nota sem CT-e" do NF-e × CT-e), CT-e sem NF-e identificada (chaves citadas no XML × `chave_nfe`, `conferir()` para vínculo suspeito), conferência de valores (valor/peso do XML × notas, `valor_total_cte` × `valor_total_frete`/`valor_total_calculado`), notas por transportadora/destinatário/rota (região › UF)/período (emitidas, expedidas `data_saida`/`data_coleta`, com CT-e, entregues), chaves de acesso (DV módulo 11; resposta com `copiar`) e duplicados (`src/duplicidade.js` + CT-e filho sem vínculo + `alerta_cobranca_dupla`). `GET /api/relatorios-entregas?tela=nfecte` e `GET /api/relatorios-entregas/25..34`.
- **Desempenho das transportadoras (325)** (`src/relatoriosDesempenho.js`, montado por `src/relatoriosEntregas.js`; mesma tela em `public/js/relatoriosEntregas.js`, `telaRelatorios({ tela: 'desempenho' })`): relatórios 61 a 70 — ranking, índices de prazo, atraso e ocorrências, custo médio por entrega, por kg e por NF-e, comparativo (vs média), avaliação (notas por critério e conceito) e histórico de 12 meses. Custo pelos CT-e do período (mesmo critério dos Indicadores; CT-e de várias notas via `cte_coberto_por`), prazo pelas notas entregues no período, ocorrências pelas notas emitidas. Nota geral: prazo 35%, custo 30% (relativo entre as transportadoras), ocorrências 15%, comprovante 10%, rastreamento 10%. `GET /api/relatorios-entregas?tela=desempenho` (catálogo) e `GET /api/relatorios-entregas/61..70`.
- **Etiquetas de volume das notas** (`src/etiquetasNota.js`, botão `#nfEtiquetas` e no detalhe da nota): 100 × 70 mm, em quadros (logo da empresa quando ela é a emitente, como na DANFE | Remetente com endereço e CEP do `enderEmit` | Pedido | NF-e | Volume "x de y"; Destinatário; Endereço de entrega; Transportadora | Peso líquido | Peso bruto, soma de `vol/pesoL` e `pesoB` ou `peso_liquido`/`peso_bruto` da nota). No ZPL as linhas são `^GB` e o logo PNG vira `^GFA` (JPEG fica sem logo). Uma por volume (`qVol` do XML ou `qtd_volumes`), destinatário/endereço do XML (`enderDest`), transportadora do XML (`transporta`), do CT-e, do registro ou o redespacho (`transportadoraDe`), editável na janela (`transp` JSON no GET, `transps` no POST). `GET /api/notas/etiquetas?ids=&faixas=id:1-5;id2:3` (HTML para o driver), `GET /api/notas/etiquetas/zpl` (ZPL 203/300 dpi; texto longo estreita a fonte para não imprimir por cima), `POST /api/notas/etiquetas/zebra` (manda para `empresa.zebra_ip:zebra_porta`, RAW 9100; `{ teste: true }` imprime um teste), `GET/PUT /api/notas/etiquetas/config` (PUT só admin).
- **Atualização automática da Visão geral** (`#vgAutoMin` em `dashboard.html`, bloco em `public/js/dashboard.js`): a cada 30 s confere se passou o tempo escolhido (localStorage `nexofreteVgAutoMin:<usuário>`, padrão 5 min) com a tela aberta e a aba visível e chama `carregarResumo()` (sem animar os gráficos) e o evento `nexofrete:notas-alteradas`; `carregarResumo` dispara `nexofrete:visao-geral-atualizada` ("atualizado às").
- **Consultar nota na Visão geral** (`#vgBuscaNota`): `GET /api/notas?busca=…&rapida=1&limite=8&ordem=recentes` devolve só as primeiras notas (sem totais, sem período; `limite` até 30) e a lista mostra cliente/cidade, transportadora/CT-e e entrega; clique abre o detalhe da nota (o mesmo da 403), Enter abre a 403 com a busca e o período "Tudo" (sem gravar a escolha de período).
- **Sequência:** `GET /api/notas?ordem=numero|numero_desc|recentes` (padrão da tela: `numero`, guardado no navegador); nas ordens por número a resposta traz `faltando` (`faltandoNaSequencia`: números pulados por emitente e série entre as notas do filtro, saltos acima de 500 ignorados), mostrados como linhas de aviso na lista. Dois cliques na linha abrem o detalhe; cada linha tem DANFE e a chave para copiar. A tabela rola dentro da tela (`.nf-rolagem`: altura da janela, cabeçalho `sticky`), com as barras sempre visíveis.

- **Dados completos da nota**, lidos do XML na importação (e do XML guardado nas notas antigas, ao ligar o sistema — `nf_dados_em` marca as já lidas): série, emitente (nome e CNPJ), valor dos produtos, peso bruto e líquido separados, data/hora de saída e endereço de entrega (`entrega_endereco`, com o grupo `<entrega>` quando a nota tem local de entrega diferente).
- **Consulta** com filtros (número, chave, cliente, pedido, emitente, destinatário, série, cidade, UF, período por emissão ou saída, situação) e totais; **Excel**; **XML** da nota e **.zip** dos XML filtrados (`GET /api/notas/zip`).
- **Endereço de entrega e redespacho** (`src/enderecoEntrega.js`, `daNfe`): ordem redespacho (bloco "REDESPACHO:" do `infCpl`) > `<entrega>` > "LOCAL DE ENTREGA / ENDEREÇO DE ENTREGA / ENTREGAR EM..." do `infCpl` > `<enderDest>`. `lerEndereco` (tipos de logradouro em `TIPO_LOGRADOURO`, com as abreviações dos Correios VLA, TRV/TRAV, LGO, PRC, PC. e o "R" sem ponto no começo do endereço; número colado no fim do nome da rua (ou "N 4550") vira o número; `separarRotulos` separa rótulos grudados ("RAFAELMUNICIPIO:"); BARRACÃO/BRCAO/ASA/MODULO no complemento; hífen colado (sem espaços) faz parte do nome da rua; quebra de linha (real ou o texto "\n" no `infCpl`) vira separador; separadores pela metade (" -X", "X- ", "1013-JARDIM", " ,") são normalizados; sem separador depois do número ("30 PARI SAO PAULO CNPJ: ..."): `acharCidade` tira o que vem depois de CNPJ/CEP/FONE/TEL/IE antes de testar os finais do pedaço, e o bairro é o trecho entre o número e a cidade; `completarRedespachoPeloCadastro` também completa o CEP que falta quando a cidade do cadastro é a mesma; sem cidade no texto: `src/cepCidade.js` (faixas de CEP das capitais na hora; `completarCidadePeloCep` consulta a BrasilAPI para as outras, guardando em `cep_consultas`); "BAIRRO" na frente do bairro é tirado; avisos de boleto/WhatsApp cortam o texto (`FIM_BLOCO`); redespacho só com nome e CNPJ: `completarRedespachoPeloCadastro` (em `src/notasFiscais.js`) preenche o que falta com o cadastro da transportadora (`do_cadastro: true`) ao ler a nota, ao ligar o sistema e quando `transportadorasRedespacho.garantir` completa o cadastro pelo CNPJ; `VERSAO_LEITURA`: ao subir, as notas "conferir" com `fretes.endereco_versao` menor são relidas ao ligar o sistema — suba a versão sempre que melhorar a leitura) separa nome, CNPJ (com dígito), IE, logradouro e número (separadores claros primeiro, para "RODOVIA BR 101 KM 25" ficar inteiro), complemento, bairro, cidade/UF (conferida em `roteirizacao/municipios`, inclusive sem UF quando o nome é de um estado só) e CEP; `conferir` quando falta cidade do IBGE, UF ou rua. Gravado em `entrega_endereco` (com `origem` e `texto`), `redespacho_endereco`, `endereco_origem`, `endereco_conferir`/`endereco_conferir_motivo`; `endereco_lido_em` faz a releitura das notas antigas em `completarTodos` (menos `endereco_corrigido`). `PUT /api/notas/:id/endereco` (`qual` entrega/redespacho; "Editar registros") corrige à mão e, no redespacho, grava a `cidade_redespacho`. O `xmlParser` usa a leitura nova para a cidade do redespacho quando os formatos antigos não acham. Filtro `endereco` (conferir, redespacho, local, manual), total `conferir_endereco` e campos no BI. Testes em `test/enderecoEntrega.test.js`.
- **DANFE** (`GET /api/notas/:id/danfe`): HTML A4 retrato a partir do XML — emitente, chave com código de barras Code 128, protocolo, destinatário, local de entrega, duplicatas, cálculo do imposto, transportador/volumes, itens e dados adicionais —, para imprimir ou salvar em PDF.
- **Páginas na 403:** `listar` devolve `pagina`, `paginas`, `por_pagina` (1000); sem `pagina`, a ordem `numero` abre na última. Na tela, `carregar(pagina)` (filtro novo volta à página padrão; edições mantêm a página), só a resposta do pedido mais recente vale, e o Excel junta todas as páginas. `public/js/periodo.js`: a troca de/até e a busca só acontecem com datas de ano ≥ 1990 (o campo de data passa por 0002, 0020... enquanto se digita o ano).
- **Layout da DANFE** (`src/danfe.js` + `src/danfePaginar.js`): o dos ERPs (Alterdata): canhoto com destinatário/valor, logo de `empresa.logo` (só se o CNPJ do emitente é o da empresa, `empresaDanfe()`), quadro DANFE com Saída/Entrada e "FL x / y", fatura (`cobr/fat`) numa linha (sem `fat`, as duplicatas), CST = `orig` + CST/CSOSN, folhas de altura fixa (284 mm) com os dados adicionais no rodapé de todas; `infCpl` quebrado em linhas de 86 caracteres (Courier), 9 no quadro e o resto em "Continuação - informações complementares" na última folha (a paginação leva o bloco junto).
- **DANFE em lote** (`GET /api/notas/danfes?ids=…` ou com os filtros da tela, até 300): uma página com um DANFE por folha (`danfeLote` em `src/danfe.js`, quebra de página entre as notas) para imprimir ou salvar tudo num PDF; nota cancelada com a marca CANCELADA.
- **Eventos da nota** (`GET /api/notas/:id/eventos` e `/:id/eventos/:ev/xml`): os XML de evento guardados em `documento_eventos` (cancelamento, Carta de Correção, Comprovante de Entrega), no detalhe da nota.
- **Denegação**: `protNFe` com cStat 110/301/302/303 no XML ou no recibo da SEFAZ importado marca `nf_denegada` (e `nf_cancelada`, para o frete se comportar como nota cancelada); o DANFE sai com a marca "USO DENEGADO".

## CT-e recebidos (embarcador)

Em **Documentos → 🚛 CT-e recebidos** (código **404**). Regras em `src/ctesRecebidos.js`, rotas em `/api/ctes-recebidos`, tela em `public/js/ctesRecebidos.js`.

- **📡 CT-e na SEFAZ** (`src/sefazServicos.js`, rotas `/api/sefaz/ctes`): Para não trazer tudo (admin): `PUT /api/sefaz/ctes/nsu {nsu}` (`definirNsuCtes`: próxima consulta depois deste NSU, até o `max_nsu`; libera a consulta se houver o que buscar), `POST /api/sefaz/ctes/so-novos` (`pularParaNovosCtes`: uma consulta para saber o maior NSU e pula os antigos) e `cte_dist_config.importar_desde` (CT-e com `dhEmi` anterior e seus eventos ficam como `antigo`, sem importar). NF-e contra o CNPJ: `PUT /api/contabil/dfe/nsu` (`dfe.definirNsu`). distribuição DF-e do CT-e no Ambiente Nacional (`CTeDistribuicaoDFe`, `cteDistDFeInteresse`, por NSU), com o certificado A1 e o ambiente da Configuração fiscal. Cada `procCTe` entra por `importarXmlInterno` (o mesmo caminho do XML enviado à mão); os `procEventoCTe` vêm depois dos CT-e do lote. CT-e emitido pelo próprio CNPJ fica de fora. Cada documento fica registrado em `cte_dist_docs` (resultado e mensagem); o NSU e a próxima consulta em `empresa.cte_dist_estado`. Regra da SEFAZ: com 137 (nada novo) ou 656, só 1 hora depois. Busca automática (`cte_dist_config.ativo`) a cada hora; no modo demonstração, simulada.

- **Dados completos do CT-e**, lidos do XML (`parseCTe` em `src/utils/xmlParser.js`) e gravados em colunas próprias: série, remetente e destinatário (nome e CNPJ/CPF), municípios de origem e destino, modal (`cte_modal`: 01 rodoviário … 06 multimodal), CFOP, ICMS (CST, base, alíquota e valor — também ICMSOutraUF, ICMS60 e Simples Nacional) e protocolo. Os CT-e antigos são lidos do XML guardado ao ligar o sistema e ao abrir a tela (`cte_dados_em`; o gatilho `trg_fretes_cte_reler` limpa a marca quando o XML do CT-e muda).
- **Consulta** com filtros (número/chave/NF/pedido, transportadora, tomador, remetente, destinatário, município e UF de origem e destino, modal, tipo de serviço, CFOP, período, situação — os cancelados também aparecem) e totais de frete e ICMS; **Excel**; **XML** do CT-e e **.zip** dos filtrados com os XML dos eventos (`GET /api/ctes-recebidos/zip`).
- **DACTE** do CT-e recebido (`GET /api/ctes-recebidos/:id/dacte`): o mesmo desenho do DACTE emitido (`src/cte/dacte.js`, agora com o modal do XML), montado a partir do XML; tarja CANCELADO no CT-e cancelado.
- **Eventos guardados** (`documento_eventos`): todo XML de evento importado (Carta de Correção, Cancelamento, Comprovante de Entrega...) fica guardado uma vez só (hash), mesmo antes de o documento chegar. Aparecem no histórico do frete (`GET /api/fretes/:id/historico`) com download (`GET /api/ctes-recebidos/:id/eventos/:ev/xml`). A Carta de Correção do CT-e mostra os campos corrigidos (`infCorrecao`) e o protocolo do retorno da SEFAZ.

## Auditoria de frete em detalhe (embarcador)

Regras em `src/auditoriaDetalhada.js`. **Resumo da diferença** no topo do Detalhe (`resumoDiferencaHtml` em `public/js/dashboard.js`): frase com a diferença em R$ e % (ok, na tolerância, a mais, a menos), tabela × cobrado com barras, "Onde está a diferença" (componentes de `/auditoria-detalhada`, ou as taxas da linha enquanto ela não chega, peso, volumes, ICMS, apontamentos e o "Restante" não explicado), aviso de trecho/tabela errada (>2× ou <½) e "Glosar a diferença" (`registrarGlosaAuditoria(id, sugerido)`). O cartão do kanban mostra a % e "Na tolerância". **Fila no Detalhe** (`filaAuditoria`: divergentes sem decisão, com os filtros da tela, por cobrado a mais): ◀ ▶, "Aprovar e próximo" (`aprovarEProximoAuditoria`; `aprovarComJustificativaAuditoria` devolve true/false) e teclas ← → A G Esc (ignoradas com outra janela por cima ou digitando num campo do Detalhe). **Tolerância por transportadora e por componente** (`src/toleranciaAuditoria.js`, tabela `auditoria_tolerancias`: `transportadora_id` NULL = todas, `componente` 'total' ou frete_peso/pedagio/tde/...): regra mais específica primeiro, depois a geral de `configuracao_auditoria`; a conferência automática do banco usa a função `tolerancia_auditoria(tabela, nome, base)` (transportadora pela tabela usada ou pelo nome); `auditoriaDetalhada` e a tela (`tolAud`, com `transportadora_id_tol` vindo das divergências) usam a mesma regra. `PUT /api/auditoria-config/tolerancias` (admin) grava a lista e `reconferir()` refaz a conferência automática dos fretes não decididos (também ao mudar a tolerância geral).

**Regras automáticas da auditoria** (`src/regrasAuditoria.js`, tabela `auditoria_regras`, `fretes.regra_auditoria_id`; tela `public/js/regrasAuditoria.js` em Manutenção do sistema, abaixo da tolerância). Condições `diferenca_ate` (excesso = −`dif_negociado_tabela` ≤ maior entre R$ e % de `valor_total_frete`), `componente_ate` (todos os componentes a mais/não autorizados de `auditoriaDetalhada.conferirFrete` são o componente da regra e somam o excesso) e `taxa_nao_prevista` (componente `nao_autorizada`, opcionalmente um só e com teto); ações `aprovar` e `glosar` (glosa com `glosa_motivo_codigo`). Candidatos: `Frete Retido` com excesso, sem decisão, glosa, fatura, alertas que pedem pessoa e contestação aberta; primeira regra na `ordem` decide; `aprovado_por_nome` = "Regra automática: nome" (o gatilho não desfaz). Rotas em `/api/auditoria-config/regras` (GET; admin: PUT grava e aplica, `POST /simular` com as regras do corpo sem gravar, `POST /aplicar`, `POST /:id/desfazer` devolve os não faturados à fila e desliga). `agendar()` roda a cada 10 min.

**Fila por responsável** (`src/responsaveisAuditoria.js`, `transportadoras.auditor_id`; `GET/PUT /api/auditoria-config/responsaveis`, PUT só admin, também grava `usuarios.resumo_auditoria` e `configuracao_auditoria.resumo_hora`): as divergências trazem `auditor_id` (transportadora pela tabela usada ou pelo nome, `TRANSP_DO_FRETE`); filtro `#afFiltroResponsavel` (todos/meus/sem/analista, guardado em `localStorage`, começa em "meus" para quem é responsável); notificação `meus-retidos`. Tela em Manutenção (`public/js/responsaveisAuditoria.js`, `#audResponsaveis`).

**Resumo diário** (`src/resumoAuditoria.js`): `agendar()` a cada 10 min manda, de segunda a sábado a partir de `resumo_hora` (America/Sao_Paulo), uma vez por dia (`usuarios.resumo_auditoria_enviado`), para quem tem `resumo_auditoria`; responsável recebe só as transportadoras dele. `GET /api/auditoria-config/resumo/previa` e `POST /resumo/teste` (o próprio usuário).

**Nota das transportadoras** (`src/notaTransportadora.js`, `GET /api/contestacoes/notas?de=&ate=`, aba na janela de contestações): 40 pts % divergentes (zero com 50%), 30 pts a mais por R$ 1.000 (zero com R$ 50), 20 pts aceitação das contestações respondidas, 10 pts dias de resposta (zero com 20); sem contestação conta inteiro; faixas A 85+, B 70+, C 50+, D; mínimo 5 CT-e.

**Resultado da auditoria** (`src/resultadoAuditoria.js`, `GET /api/contestacoes/resultado?de=&ate=&transportadora=`, aba "Resultado" na janela de contestações; padrão: últimos 12 meses pela emissão do CT-e, com `consultaCliente`): cobrado a mais (excesso = −`dif_negociado_tabela` acima da tolerância), glosas separadas por origem (`glosa_registrada_por` "Regra automática:", `glosa_motivo` "Contestação nº", demais), créditos de contestação abatidos, barrados (reprovados / não levou), aprovado divergente (pessoa × regra), em apuração (retidos não barrados), decididos por regra e motivos; total, por mês e por transportadora; CSV na tela.

**Desfazer decisão:** `PUT /api/fretes/desfazer-decisao {ids}` volta a "Pendente" (e tira a glosa feita junto) só a decisão da própria pessoa, dos últimos 10 minutos, em frete não faturado; na tela, `avisoDesfazer(texto, ids, aoDesfazer)` em `dashboard.js` (aprovar/glosar no cartão e no Detalhe, aprovação em lote, aprovar/rejeitar no registro).

**Contestação em lote e motivos de glosa** (`src/contestacoes.js`, rotas `/api/contestacoes`, tela `public/js/contestacoes.js` no botão "📨 Contestações" da Auditoria). Motivos padronizados em `MOTIVOS` (valor_acima, taxa_acima, taxa_nao_prevista, peso_divergente, trecho_errado, icms_errado, cobranca_dobro, nao_levou, nota_cancelada, outro), gravados em `fretes.glosa_motivo_codigo` pela glosa (`PUT /api/fretes/:id/glosa` aceita `motivo_codigo`; o diálogo sugere o motivo por `motivoGlosaSugerido`) e no BI ("Motivo da Glosa (padronizado)"). `GET /candidatos?transportadora=&de=&ate=`: CT-e com `dif_negociado_tabela` < 0 fora da tolerância (`toleranciaAuditoria`), sem glosa e fora de contestação aberta, com valor e motivo sugeridos pela conferência do XML (`auditoriaDetalhada.conferirFrete`); cobrança em dobro, não levou e nota cancelada entram com o CT-e inteiro. `POST /` cria (tabelas `contestacoes` e `contestacao_itens`), `POST /:id/enviar` manda um e-mail (HTML + planilha `GET /:id/planilha`) via `email.enviarRelatorio`, `POST /:id/marcar-enviada`, `POST /:id/resposta` (item a item aceito/recusado): aceito sem fatura vira glosa no frete (liberado); aceito já faturado vira crédito (`credito`), que `POST /api/faturas` soma em `total_glosas` (`creditosPendentes` + `abaterCreditos`, detalhe em `faturas_frete.creditos_contestacao`) e a contestação passa a "abatida"; desfazer a fatura devolve o crédito. Resposta pelo link: `public/contestacao.html?c=<token>` (`js/contestacaoResposta.js`), rotas sem login `GET/POST /api/contestacao-publica/:token` (limite de 30/min; token de 48 hex em `contestacoes.token_resposta`, gerado por `ct.token`); a resposta fica em `contestacao_itens.portal_*` e `contestacoes.portal_respondida_em/portal_nome/portal_comentario` (e `portal_aberta_em`) e só preenche o formulário — quem aplica é `POST /:id/resposta`. O e-mail leva o botão (`linkResposta` com `empresa.endereco_publico` ou o endereço do acesso); `GET /:id/link` devolve o link e se o endereço é local; `PUT /endereco-publico` (admin). Notificação "respondida pelo link". Prazo: `contestacoes.prazo_dias` (padrão 10) e `prazo_resposta` (definido ao enviar/marcar enviada; o reenvio é lembrete, assunto "Lembrete:", renova o prazo e soma `lembretes`); `listar` devolve `dias_vencida` e aceita `vencidas=1`; `GET /situacao?transportadora=` (crédito a abater, abertas, valor aberto, vencidas) alimenta o aviso `#cfAvisoContestacoes` da conferência de fatura; `/api/notificacoes` avisa as vencidas (alvo `contestacoes`). **Diferenças que se repetem** (`src/padroesAuditoria.js`, `GET /api/contestacoes/padroes?de=&ate=&transportadora=`, aba na janela de contestações): componente a mais/não previsto (`conferirFrete`) em ≥30% dos CT-e da transportadora ou ≥50% de um cliente, e trecho (cidade/UF) com ≥60% dos CT-e fora da tolerância e mediana ≥2%; mínimo 3 CT-e; sugestão `tabela` quando a dispersão em torno da mediana é pequena (valor ≤10%, % ≤15%), senão `contestar`; tira repetições (trecho explicado por taxa, frete peso explicado por trecho, mesmos CT-e geral × cliente); `candidatos` aceita `ids=` para contestar só os CT-e do padrão. `GET /resumo-motivos?de=&ate=`: glosas por motivo e por transportadora, créditos a abater e abatidos. Ver: "Ver todos os registros" + aprovar pagamento, ver auditoria ou conferir fatura; criar/enviar/responder: aprovar pagamento.

Regras em `src/auditoriaDetalhada.js`. Além do total do CT-e × tabela (conferência automática, `trg_calcular_dif_frete`):

- **Componentes lado a lado** (`GET /api/fretes/:id/auditoria-detalhada`, no detalhe do frete): frete peso, ad valorem, GRIS, pedágio, TDE, TDA, TRT, despacho e descarga — o nome livre de cada componente do CT-e (`vPrest/Comp/xNome`) é classificado e comparado com a parcela gravada no cálculo (`auditoria_calculo.componentes`), com a tolerância da auditoria. **Taxa não prevista**: cobrada no CT-e e zero/ausente na tabela.
- **Cobrado a mais** = soma das parcelas acima da tabela, limitada ao excesso do total do CT-e sobre o total da tabela (parcelas trocadas com o total certo não contam).
- **Peso e volumes** do CT-e (`infQ` 01/02 e 03) × os das notas (inclui as cobertas pelo mesmo CT-e).
- **ICMS**: base (vTPrest com redução), alíquota pela rota (`icmsCte.conferirIcms`), valor (base × alíquota) e CFOP (5xxx no estado, 6xxx entre estados).
- **Histórico do frete** (`GET /api/fretes/:id/historico`): importação, cálculo, liberação/aprovação/reprovação, glosa, cancelamento, registro de atividades (`auditoria.registro_id`), fatura e pagamento.
- Os apontamentos entram no relatório **Auditoria de Frete** e no relatório **Cobranças indevidas** (Auditoria de fretes → Auditoria de frete → 💸 Cobranças indevidas, código **323**, `GET /api/fretes/relatorios/cobrancas-indevidas`): cobrado a mais por componente, transportadora e mês, com Excel.

## NF-e × CT-e (embarcador)

Regras em `src/nfeCte.js`, rotas em `src/routes/nfeCte.js` (`/api/nfe-cte`), tela em **Documentos → 🔗 NF-e × CT-e → Inconsistências e vínculos** (322).

- **Vinculação:** pela chave da NF-e citada no CT-e (infDoc); sem ela, pedido, número da NF dentro da chave (posições 26–34) ou das observações. CT-e que chega antes da nota é juntado quando a nota chega.
- **Um CT-e para várias notas:** o CT-e fica no registro de uma nota e as outras citadas ficam **cobertas** (`fretes.cte_coberto_por`, com o número do CT-e); nenhuma fica "aguardando CT-e". O frete é **rateado** (`fretes.frete_rateado`) pelo peso, senão pelo valor, senão em partes iguais. A conferência pela tabela soma peso, volumes, cubagem e valor de todas as notas. A data de entrega do CT-e passa para as cobertas (gatilho `trg_nf_entrega_notas_cobertas`). Nota que chega depois é coberta na reconciliação após cada importação.
- **Conferência campo a campo** (CT-e × notas dele): valor da mercadoria (`vCarga`, tolerância 0,5% ou R$ 1), peso (5% ou 1 kg), destinatário (CNPJ) e cidade/UF de destino (`xMunFim`/`UFFim`; com redespacho, vale a cidade do redespacho na 1ª perna).
- **Lista única de inconsistências:** nota sem CT-e há N dias, CT-e sem nota, valor, peso, destinatário e cidade diferentes (vínculo suspeito), transportadora diferente, CT-e cancelado cobrado e cobrança em dobro; **aceitar** com motivo (`nfe_cte_aceites`) e Excel.
- **Religar / desligar:** passa o CT-e para a nota certa (candidatas: as citadas e as sem CT-e do mesmo destinatário) ou tira da nota (vira CT-e sem nota); CT-e em fatura não muda. O desligamento fica em `nfe_cte_desvinculos` e a reconciliação não religa sozinha.
- **Pesquisa** por número da NF, do CT-e ou chave: cada CT-e com todas as notas (valor, peso, parte do frete, entrega) e os CT-e a mais da nota.

## Faturas das transportadoras (embarcador)

Em **Auditoria de Frete → 🧾 Conferir Fatura** (código 330). Regras em `src/faturasFrete.js`, rotas em `src/routes/faturas.js`.

- **Importação:** DOCCOB (EDI) ou **planilha** (Excel/CSV, vários arquivos de uma vez) com coluna CT-e ou Chave (e Valor): escolhe a transportadora, marca os CT-e, preenche número, vencimento e valor, e avisa valor cobrado diferente do CT-e, **cobrança repetida** (no arquivo ou CT-e já em outra fatura), CT-e cancelado e não encontrado (`POST /api/faturas/importar`).
- **Associação e conferência:** marcar ou colar os CT-e; tabela × CT-e × fatura, glosas, parecer e documento com código de verificação. Mesma fatura duas vezes e CT-e em duas faturas são barrados.
- **Situação:** Conferida → Aprovada → Liberada p/ pagamento → Paga (`faturas_frete.situacao`). Conferida com ressalvas já nasce **Bloqueada** (bloqueio automático); bloquear à mão pede motivo e desbloquear pede justificativa. Fatura bloqueada não é aprovada, liberada nem paga; o pagamento só entra na liberada.
- **Aprovação com alçada:** `configuracao_auditoria.limite_alcada_fatura` ("Alçada da fatura" nas configurações da auditoria): acima dele, só quem tem "Aprovar valores altos".
- **Vencimentos:** aba com vencidas, hoje, 7 dias, depois e sem vencimento (só não pagas). **CT-e não faturados:** aba por transportadora com os dias desde a emissão (+30, +60).
- **Histórico:** `faturas_frete_historico` guarda cada passo (quem, quando, motivo/justificativa); botão 🕘 Histórico na fatura.
- **Visão geral:** avisa faturas vencidas, vencendo, bloqueadas, aguardando aprovação/liberação e CT-e há mais de 30 dias sem fatura.

## Montar relatório (BI)

Relatórios » Montar relatório (316). Regras em `src/relatorioBi.js`, rotas em `src/routes/relatorioBi.js` (montado em `/api/fretes/bi`, antes das rotas de fretes) e tela em `public/js/relatorioBi.js`.

- **Fontes** (`FONTES`): `fretes`, `ctes` (ctes_emitidos), `receber` (faturas_transporte), `faturas_transportadoras` (faturas_frete), `pagar` (contas_pagar) e `acertos`. Cada uma tem a lista FECHADA de campos em grupos (`[id, rótulo, { tipo, sql }]`; tipo `texto`/`numero`/`inteiro`/`data`/`datahora`/`simnao`; `sql` para códigos por extenso e subconsultas), os campos de data do período, a coluna de situação e as colunas da busca. A tela recebe tudo de `GET /api/fretes/bi/fontes` (só as fontes que o usuário pode ver: `podeFonte` confere as chaves antigas, `vePotudo`, o módulo e a grade de telas da rota de origem; `unidades` aplica `condicaoUnidades`). Campo novo: incluir só em `FONTES`.
- **Relatório** (`gerar(usuario, q)`): `GET /api/fretes/bi?fonte=&campos=&<filtros>&ordem=&dir=&agrupar=&agrupar2=&periodo=&total=&rotulos=` devolve `colunas` (`papel` campo/grupo/qtd/metrica), `linhas`, `total` (agrupado, consulta sem GROUP BY), `cortado` e `limite` (50.000 linhas ou 5.000 grupos; busca uma a mais para saber se cortou). `formato=xlsx` devolve a planilha (`planilha`: número como número, data como data do Excel, autofiltro, TOTAL GERAL e linha de aviso do corte; cabeçalhos `X-Total-Linhas` e `X-Cortado`). Filtros dos fretes em `filtrosFretes` (transportadora, cliente/CNPJ, UF, status, aprovação, períodos da NF/CT-e/entrega, divergência, glosa, sempre com `consultaCliente`); das outras fontes em `filtrosFonte` (`periodo_campo` + `de`/`ate`, `situacao`, `busca`; `GET /bi/situacoes?fonte=`).
- **Modelos** (`bi_modelos`: nome, fonte, campos na ordem, filtros + configuração, compartilhado, dono): `GET|POST /bi/modelos`, `PUT|DELETE /bi/modelos/:id` (só o dono ou o admin).
- **Envio por e-mail**: `envio` JSONB (ativo, para, frequencia diaria/semanal/mensal, dia_semana, dia_mes, hora, dias_uteis, periodo `salvo`/`ontem`/`ultimos7`/`semana_anterior`/`ultimos30`/`mes_atual`/`mes_anterior`), `proximo_envio` (`proximoEnvio`, hora local), `ultimo_envio` e `ultimo_envio_status`. `agendar()` (na subida e a cada 5 min) roda `enviarAgendados`: monta o relatório com o acesso do dono (inativo ou sem Relatórios = erro registrado), manda pelo `email.enviarRelatorio` (planilha anexa + 30 linhas no corpo) e calcula o próximo. `POST /bi/modelos/:id/enviar` manda na hora (teste).

## Indicadores (Relatórios)

Em **Painéis e BI → 🎯 Indicadores dos fretes contratados** (código **309**), tudo numa tela, no período (emissão do CT-e) e, se quiser, de uma transportadora só:

- **Fretes:** contratados (CT-e do período, sem cancelados, não cobrados e barrados), **pagos** (CT-e de faturas com o pagamento registrado), **a pagar** (faturado e não pago, liberado sem fatura, em conferência, retido) e o % do frete sobre o valor das notas.
- **Pagamento da fatura:** em Auditoria de Frete → Conferir Fatura → Faturas conferidas, **💸 Registrar pagamento** na fatura liberada (veja "Faturas das transportadoras"). Colunas `faturas_frete.pago_em`, `valor_pago`, `pago_por`.
- **Gasto** por transportadora, cliente, **região** (Norte, Nordeste, Centro-Oeste, Sudeste, Sul), estado e mês: contratado, pago, a pagar, % sobre a NF e R$/kg.
- **Modalidade:** modal do CT-e (rodoviário, aéreo, aquaviário… lido do XML), lotação × fracionada, CIF × FOB, direta × redespacho × reentrega e tipo de serviço (normal, subcontratação, redespacho).
- **Entregas:** entregues no período, pontualidade (no prazo ÷ entregues com prazo) e atraso médio; pendentes, atrasadas, previstas para hoje e para os próximos 7 dias (situação de agora).
- **Ocorrências:** problemas do rastreio por tipo, por transportadora e por mês, reentregas, sinistros (prejuízo e ressarcido) e entregas com problema agora.
- **Economia da auditoria:** glosas + CT-e barrados (recusados, da transportadora que não levou a carga) = economizado, e o "em apuração" (o que os retidos cobram acima da tabela), por transportadora e por mês.
- **Excel e PDF:** o **⬇ Excel** do painel gera um .xlsx com uma aba por bloco; o **⬇ Excel** do alto de Relatórios exporta as tabelas e os gráficos da aba aberta (uma planilha cada) em qualquer relatório; **🖨 PDF / Imprimir** imprime ou salva em PDF. Código em `src/indicadores.js` e `public/js/indicadores.js`; a planilha sai de `POST /api/indicadores/xlsx`.

## Roteirizar entregas

Em **Fretes contratados → 🗺️ Roteirizar entregas**, ou pelo botão **🗺️ Roteirizar** da carga montada em "Consolidar rotas":

1. Marque as notas que vão no caminhão. Notas para o mesmo endereço viram uma parada só. Nota com redespacho para na transportadora do redespacho.
2. Informe a saída: data, hora, veículo (VUC, 3/4, toco, truck...), placa (para o rodízio), tempo de descarga e o horário em que os clientes recebem.
3. **Roteirizar** devolve:
   - a **sequência de entrega**;
   - a **distância e o tempo de cada trecho**;
   - o **horário de chegada** em cada cliente;
   - as **restrições de circulação** encontradas;
   - as **pausas e pernoites do motorista** (Lei 13.103: 30 min a cada 5h30 de direção e 11h de descanso a cada 10h de jornada).
4. Junto vem o mapa. Com as setas ↑ ↓ você muda a ordem e os horários são recalculados. Também dá para abrir no Google Maps, imprimir o roteiro e exportar para Excel.

**De onde vêm as informações:**
- **Endereço:** do cadastro do cliente ou do XML da NF-e.
- **Localização no mapa:** a rua é procurada no OpenStreetMap e fica guardada no banco. Se não for achada, a parada fica no centro da cidade e aparece marcada como aproximada.
- **Distância e tempo:** pelo OSRM (gratuito, ajustado para caminhão) ou pelo OpenRouteService (perfil caminhão; precisa de uma chave gratuita). Sem internet, o sistema estima pela distância em linha reta.
- **Restrições de circulação:** em **⚙ Restrições e mapa**. Já vêm a ZMRC e o rodízio de São Paulo como **base para conferir na CET/Prefeitura**. Cadastre as das outras cidades com dias, horários, bairros e veículos afetados.

## O que já está pronto

- Login com perfis admin (vê tudo) e cliente (vê só os registros do seu nome)
- Upload de XML de NF-e e CT-e por arraste-e-solte, com leitura automática dos campos
- Vínculo opcional por "Número do Pedido" para juntar NF-e e CT-e no mesmo registro
- Dashboard com indicadores e tabela completa com busca
- Banco de dados PostgreSQL, criado e configurado automaticamente

## Próximos passos sugeridos

- Tela de troca de senha e de cadastro de clientes dentro do próprio sistema
- Tela de edição de registro no dashboard (hoje só via API)
- Exportar para Excel/PDF
- Ajuste fino do parser de XML — se algum campo vier vazio, me envie um XML de exemplo (removendo dados sensíveis) que eu ajusto o mapeamento
