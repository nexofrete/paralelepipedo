# -*- coding: utf-8 -*-
"""Manual do Nexofrete — Partes 4 a 6: transportadora (operação), financeiro e gestão, integrações.

Só caracteres do Latin-1/WinAnsi (sem setas, emojis ou ✓). Negrito: <b>...</b>; "&" como &amp;.
"""


def _g(g):
    return (g['P'], g['h1'], g['h2'], g['h3'], g['lista'], g['passos'], g['aviso'], g['tabela'], g['codigo'], g['parte'])


# ======================================================================
# Parte 4 — Transportadora: operação
# ======================================================================
def parte_operacao(g):
    P, h1, h2, h3, lista, passos, aviso, tabela, codigo, parte = _g(g)
    s = []
    s += parte('Parte 4 — Transportadora: operação',
               'Para a empresa que emite CT-e: menu, cotação, coleta, CT-e, MDF-e, NFS-e, entregas, filiais, frota e portal do cliente.')

    # 29
    s += h1('29. Menu por área, tela Hoje e códigos de tela')
    s.append(P('O menu da esquerda é <b>um só</b>, organizado por área, com as telas da transportadora (TMS) e do embarcador '
               '(fretes contratados) juntas. No alto ficam <b>Hoje</b> (ou <b>Início</b>), <b>Mensagens</b> e <b>Agenda</b>; depois, '
               'quatro blocos: <b>Operar</b> (Operação, Fretes contratados, Pátio e portaria, Auditoria de fretes, Clientes), '
               '<b>Finanças</b> (Financeiro, Faturamento, Fiscal e contábil), <b>Gestão</b> (Frota, Transportadoras, Painéis e BI) e '
               '<b>Administração</b> (Cadastros, Configuração). Cada grupo traz as telas de trabalho em cima e, sob o subtítulo '
               '<b>Relatórios</b>, os relatórios daquela área. O grupo da tela aberta abre sozinho; os que você abrir à mão ficam abertos '
               'e o navegador lembra. No celular, o botão <b>Menu</b> abre o menu como uma gaveta. Cada usuário só vê as telas que tem '
               'permissão de abrir; grupo, subtítulo ou bloco sem nenhuma tela para ele não aparece.'))
    s.append(P('No alto de cada tela, a <b>trilha</b> mostra onde você está (por exemplo, Finanças » Financeiro » Contas a receber). '
               'Os grupos do menu, os itens do alto e os títulos das telas usam <b>ícones de linha</b>, e os botões mais comuns '
               '(Excel, PDF, Imprimir, Editar, Excluir, Atualizar...) também; os subitens do menu ficam só com o nome.'))
    s.append(P('No pé do menu, embaixo do seu nome, fica uma barra de ícones: tema claro/escuro, modo compacto, Minha segurança, '
               'Sobre o sistema e, à direita, Sair. Pare o mouse em cima de um ícone para ver o nome.'))
    s += aviso('nota', 'Até a versão 1.72 havia uma chave <b>TMS | Embarcador</b> no alto do menu, que mostrava uma parte de cada '
                       'vez. Ela saiu: agora as duas partes ficam no mesmo menu, cada tela no grupo do seu assunto. Os códigos '
                       'de tela (Ctrl+K) continuam os mesmos.')
    s += h2('Mapa do menu')
    s.append(P('Onde fica cada tela, o código para abrir pelo "Ir para" (Ctrl+K) e o capítulo deste manual que explica. '
               'Os capítulos seguem a numeração de antes; use esta tabela para achá-los na ordem do menu.'))
    s.append(P('Cada tela aparece em um lugar só do menu. <b>Financeiro</b> é o dinheiro que entra e sai (contas a receber, boletos, '
               'régua de cobrança, contas a pagar, pagamento de fretes contratados, acertos, comissões, caixa e bancos); <b>Faturamento</b> '
               'tem a emissão das faturas (faturas, CT-e a faturar e serviços extras) e, para o embarcador, a Mesa de operação, os Pedidos, as '
               'Pré-notas fiscais e a <b>Consulta de notas</b> (que saiu de Fretes contratados). Os códigos de tela continuam os mesmos.'))
    s += tabela(['Grupo do menu', 'Tela', 'Código', 'Capítulo'], [
        ['Início', 'Hoje (transportadora) ou Fretes contratados (visão geral)', '000, 400', '29, 11'],
        ['Início', 'Mensagens, Agenda', '500, 501', '21'],
        ['Operar · Operação', 'Coletas, Cotações', '001, 010', '31, 30'],
        ['Operar · Operação', 'CT-e, MDF-e, NFS-e', '020, 025, 030', '32, 33, 34'],
        ['Operar · Operação', 'Romaneios, Ocorrências de entrega, Monitoramento', '040, 041, 045', '35'],
        ['Operar · Operação', 'Conferência, Etiquetas, Armazém', '050, 051, 055', '37'],
        ['Operar · Operação', 'Onde está a mercadoria, Transferências, Paletes, Parceiros e redespacho', '060, 061, 066, 065', '36, 35'],
        ['Operar · Operação', 'EDI', '070', '38'],
        ['Operar · Operação', 'Relatórios: Rotas e operação', '328', '35'],
        ['Operar · Fretes contratados', 'Pedidos, Pré-notas fiscais', '405, 406', '14-A'],
        ['Operar · Fretes contratados', 'Enviar XML, CT-e recebidos (Todos os registros, 402, só pelo Ctrl+K)', '401, 404', '12, 14'],
        ['Operar · Fretes contratados', 'Inconsistências NF-e x CT-e, Notas e seus CT-e', '322, 320', '13, 19'],
        ['Operar · Fretes contratados', 'Entregas previstas, Notas sem mapa, Consolidar rotas, Roteirizar entregas', '311, 312, 314, 315', '19'],
        ['Operar · Fretes contratados', 'Relatórios: Entregas e rastreamento, NF-e x CT-e', '324, 326', '19'],
        ['Operar · Cargas', 'Embarques, Pré-conhecimentos, Cargas fracionadas e lotação, Capacidade das transportadoras', '430 a 433', '20-B'],
        ['Operar · Pátio e portaria', 'Painel do pátio, Portaria (check-in), Kanban gerencial, Minha doca, Painel de expedição, Ordens de coleta e descarga, Agendamentos, Docas e regras', '420 a 427', '20-A'],
        ['Operar · Controle operacional', 'Relatórios: NF-e x pré-nota, Arquivos pendentes, Conhecimentos, Integração de CT-e, Produtividade, Vigência e restrição das tabelas, Operação doca, Justificativas, Operação por documentos, Pendências', '332', '19'],
        ['Operar · Auditoria de fretes', 'Fretes auditados, Conferência de CT-e, Cobranças indevidas, Anomalias e duplicidades', '330, 321, 323, 318', '16, 19'],
        ['Operar · Auditoria de fretes', 'Sinistros', '410', '20'],
        ['Operar · Auditoria de fretes', 'Relatórios: Relatórios de auditoria', '327', '19'],
        ['Operar · Clientes', 'SAC (chamados), Portal do cliente', '090, 080', '39'],
        ['Finanças · Financeiro', 'Contas a receber, Boletos, Régua de cobrança', '101, 102, 103', '41 a 43'],
        ['Finanças · Financeiro', 'Contas a pagar, Pagamento de fretes contratados, Acerto de viagem, Comissões', '110, 130, 120, 125', '45, 18, 46'],
        ['Finanças · Financeiro', 'Caixa e bancos, Conciliação, Fluxo de caixa', '150 a 152', '44'],
        ['Finanças · Financeiro', 'Relatórios: Fretes a pagar e pagos, Centros de custo', '329, 302', '19, 47'],
        ['Finanças · Faturamento', 'Mesa de operação, Pedidos, Pré-notas fiscais e Consulta de notas (embarcador), Faturas, A faturar (CT-e sem fatura), Serviços extras', '408, 405, 406, 403, 100, 105, 104', '14-A e 14 (Parte 2) e 41'],
        ['Finanças · Faturamento', 'Relatórios: Margem por CT-e e cliente', '301', '48'],
        ['Finanças · Fiscal e contábil', 'Livros fiscais e contabilidade, Notas de entrada, NF-e contra o CNPJ, GNRE, Pacote do contador', '140 a 144', '49'],
        ['Gestão · Pessoas (RH)', 'Painel de férias, Programação de férias, Funcionários', '270 a 272', '40-A'],
        ['Gestão · Frota', 'Abastecimentos, Manutenções, Documentos, Pneus, Jornada; Relatórios: Custos e alertas', '201 a 250, 200', '40'],
        ['Gestão · Transportadoras', 'Melhor transportadora por destino, Comparar cotações; Relatórios: Desempenho e ranking, Scorecard', '313, 317, 325, 319', '19'],
        ['Gestão · Planejamento', 'Relatórios: Analítico de transportadora, Curvas ABC, Rotas por transportadora, Volumetria, Simulação de histórico', '331', '19'],
        ['Gestão · Painéis e BI', 'Painel da operação (CT-e emitidos), Indicadores dos fretes contratados, Gráficos, Montar relatório (BI)', '300, 309, 310, 316', '48, 19'],
        ['Administração · Cadastros', 'Clientes, Fornecedores, Transportadoras, Veículos e motoristas, Conjuntos, Ajudantes, Produtos, Tipos de mercadoria, '
         'Tabelas de preço, Regiões de atendimento, Tipos de operação, Condições de pagamento, Departamentos, Usuários, Empresa',
         '910, 911, 905, 912, 913, 914, 915, 916, 906, 917, 918, 919, 920, 908, 909', '22, 23, 15'],
        ['Administração · Configuração', 'Filiais, Configuração fiscal, Manutenção (Sistema), Integrações (aba da Manutenção; só administrador)', '901, 902, 903, 904', '36, 32, 24, 53'],
    ], [0.22, 0.46, 0.17, 0.15])
    s += h2('Telas parecidas juntas')
    s.append(P('Algumas telas tratam do mesmo assunto e ficavam em lugares diferentes do menu. Agora cada assunto é <b>um item '
               'só</b> no menu e, no alto da tela, aparece uma barra para trocar entre as telas dele (só as que você pode abrir):'))
    s += lista([
        '<b>Painel de indicadores</b>: Operação própria (CT-e emitidos pela transportadora), Fretes contratados (KPIs do embarcador) e Gráficos.',
        '<b>Auditoria de frete</b>: Fretes auditados, Conferência de CT-e e Cobranças indevidas.',
        '<b>NF-e × CT-e</b>: Inconsistências e vínculos e Notas e seus CT-e.',
        '<b>Parceiros, ranking e escolha</b>: Parceiros e redespacho, Scorecard das transportadoras e Melhor transportadora por destino.',
    ])
    s.append(P('Também passaram a ter <b>uma regra só</b>: a verificação de documento duplicado (a mesma nos avisos da Auditoria '
               'de frete e no relatório Anomalias e duplicidades, capítulo 19) e a alíquota interestadual do ICMS (a mesma no '
               'cálculo do frete pela tabela e na conferência do CT-e). As faturas das transportadoras abrem tanto pela '
               'Auditoria de frete quanto pelo Pagamento de fretes contratados, na mesma janela.'))
    s += h2('Módulos da empresa')
    s.append(P('Em <b>Cadastros » Empresa » Módulos usados pela empresa</b>, o administrador escolhe o que aparece:'))
    s += lista([
        '<b>Transportadora e embarcador (tudo)</b>: o padrão, todo o menu; a primeira tela é a Hoje.',
        '<b>Só transportadora</b>: somem as telas do embarcador (fretes contratados, Enviar XML, Auditoria de fretes, '
        'Pagamento de fretes contratados, relatórios dos fretes contratados); a primeira tela é a Hoje.',
        '<b>Só embarcador</b>: somem Hoje, Operação, Frota, Clientes, o financeiro da transportadora, Filiais (unidades) e '
        'Configuração fiscal; a primeira tela é a Visão geral (no menu, "Início").',
    ])
    s += aviso('nota', 'A escolha esconde os itens do menu, do "Ir para" (Ctrl+K) e da tela Hoje para todos os usuários; '
                       'não apaga nada nem muda permissões. Volte para "tudo" a qualquer momento.')
    s += h2('Recolher o menu e cores pelo tema')
    s += lista([
        'A <b>seta na borda do menu</b> (botão redondo no alto) recolhe o menu: ficam só os ícones e a tela ganha '
        'espaço. Clique de novo para abrir.',
        'Com o menu recolhido, <b>passe o mouse</b> sobre ele para abri-lo por cima da tela, sem empurrar o conteúdo; '
        'tirando o mouse, ele volta a ficar só com os ícones. Parado sobre um ícone, aparece o nome da tela.',
        'O navegador lembra se o menu fica aberto ou recolhido. No celular, o menu continua sendo a gaveta do botão Menu.',
        'O menu acompanha o <b>tema</b> escolhido (Tema claro / Tema escuro, no rodapé do menu): claro no tema claro e '
        'escuro no tema escuro, com o logo na cor certa.',
        'No <b>tema escuro</b>, as letras foram reforçadas para leitura: o texto secundário (rótulos, datas, totais pequenos) ficou mais '
        'claro, os links e números em azul usam um azul mais claro, os botões e abas azuis ficaram um pouco mais escuros para o texto branco '
        'aparecer melhor, e as cores pensadas para o fundo claro (laranja-escuro das observações, vermelho, roxo, avisos) ganharam '
        'versões claras no fundo escuro. Todas as telas e relatórios do menu foram conferidas pelo contraste recomendado para leitura.',
    ])
    s += h2('Tela Hoje (código 000)')
    s.append(P('É a primeira tela de quem emite CT-e ou cuida do financeiro. Mostra, por área, o que precisa de atenção, '
               'em cartões que abrem a tela certa já filtrada. Vermelho é para resolver já, amarelo é para hoje e azul é '
               'só para saber. Atualiza sozinha a cada 5 minutos.'))
    s += lista([
        '<b>Operação:</b> CT-e rejeitados ou com erro, rascunhos, entregas atrasadas, com ocorrência ou previstas para '
        'hoje, coletas a programar, cotações pedidas no portal e MDF-e em aberto.',
        '<b>Financeiro:</b> faturas vencidas e a receber na semana, CT-e a faturar, contas a pagar, boletos rejeitados, '
        'extrato a conciliar, saldo em caixa e bancos, lembretes da régua e falha no envio ao contador.',
        '<b>Frota:</b> manutenção vencida ou vencendo, CNH vencendo e veículos na oficina.',
    ])
    s += h2('Ir para (Ctrl+K ou F2)')
    s.append(P('Em qualquer tela, aperte <b>Ctrl+K</b> (ou F2), digite o código da tela ou parte do nome ("fatura", '
               '"novo cte") e aperte Enter. O código aparece ao lado de cada item do menu e o <b>999</b> mostra a lista '
               'completa para imprimir. O primeiro número é a área; o número seguinte ao da tela abre o "novo" '
               '(001 Coletas, 002 Nova coleta).'))
    s += tabela(['Área', 'Códigos principais'], [
        ['0xx Operação', '000 Hoje · 001 Coletas · 010 Cotações · 020 CT-e · 021 Novo CT-e · 025 MDF-e · 030 NFS-e · '
         '040 Romaneios · 041 Ocorrências · 045 Monitoramento · 050 Conferência · 051 Etiquetas · 055 Armazém · 060 Onde está a mercadoria · '
         '061 Transferências · 065 Parceiros e redespacho · 066 Paletes · 070 EDI · 080 Portal do cliente · 090 SAC (chamados)'],
        ['1xx Financeiro', '100 Faturas · 105 A faturar · 101 Contas a receber · 102 Boletos · 103 Régua de cobrança · 104 Serviços extras · '
         '110 Contas a pagar · 120 Acerto de viagem · 125 Comissões · 140 Fiscal e contabilidade · 141 Pacote do '
         'contador · 142 Notas de entrada · 143 NF-e contra o CNPJ · 144 GNRE · 150 Caixa e bancos · 151 Conciliação · 152 Fluxo de caixa · 153 Importar OFX'],
        ['2xx Frota', '200 Custos e alertas · 201 Abastecimentos · 210 Manutenções · 220 Veículos e motoristas · 230 Documentos · 240 Pneus · 250 Jornada'],
        ['3xx Gestão', '300 Painel gerencial · 301 Margem por CT-e e cliente · 302 Centros de custo · 309 Indicadores dos '
         'fretes contratados · 310 a 323 Relatórios · 330 Auditoria de frete'],
        ['4xx Fretes contratados', '400 Visão geral · 401 Enviar XML · 402 Todos os registros (antiga, só pelo Ctrl+K) · 403 Consulta de notas · 404 CT-e recebidos · 410 Sinistros'],
        ['5xx e 9xx', '500 Mensagens · 501 Agenda · 900 Cadastros · 901 Filiais · 902 Configuração fiscal · 905 Transportadoras contratadas · 906 Tabelas de preço · 907 Cadastros básicos · '
         '908 Usuários · 909 Empresa · 910 Clientes · 911 Fornecedores · 912 Veículos e motoristas · 913 Conjuntos · 914 Ajudantes · 915 Produtos · '
         '916 Tipos de mercadoria · 917 Regiões de atendimento · 918 Tipos de operação · 919 Condições de pagamento · 920 Departamentos · '
         '903 Manutenção · 904 Integrações (aba da Manutenção) · 990 Modo compacto · 991 Tema · 999 Lista de códigos'],
    ], [0.2, 0.8])
    s += h2('Filtro de período')
    s.append(P('As telas com período (Painel e Margem, Frota, Fiscal e contabilidade, Movimentação do caixa, '
               'Ocorrências, Coletas) usam o mesmo filtro: um atalho (Este mês, Mês passado, Últimos 30 dias, Este '
               'ano...) e as datas "de" e "até". Aplica na hora e cada tela lembra a última escolha neste navegador.'))
    s += aviso('dica', 'Nos formulários, <b>Enter</b> passa para o próximo campo e <b>Ctrl+Enter</b> aciona o botão '
                       'principal (Salvar, Lançar, Transmitir). O <b>modo compacto</b> (990) mostra mais linhas na tela.')

    # 30
    s += h1('30. Cotações de frete')
    s += passos([
        '<b>Nova cotação</b>: busque o cliente e informe destino, peso, volumes, cubagem e valor da mercadoria.',
        '<b>Calcular pela tabela</b>: usa a tabela de preço da própria empresa (a do cliente, se houver), com peso '
        'cubado, ad valorem, GRIS, pedágio e taxas, e mostra o prazo do trecho.',
        'Ajuste valores ou aplique um <b>desconto %</b>. A cotação guarda o valor da tabela para comparar.',
        'Envie por <b>PDF</b>, <b>e-mail</b> ou <b>WhatsApp</b>.',
        '<b>Aprovada</b> abre a coleta já preenchida e o CT-e sai com o preço combinado. <b>Recusada</b> pede o motivo.',
    ])
    s.append(P('A cotação vence sozinha na data de validade e pode ser reaberta ou duplicada. No topo aparecem as '
               'cotações em aberto, o valor em negociação e a taxa de conversão.'))

    # 31
    s += h1('31. Coletas')
    s += passos([
        '<b>Nova coleta</b>: digite o nome ou o CNPJ do remetente (o endereço vem do cadastro), a data, a janela de '
        'horário, volumes, peso, destino e quem paga o frete. <b>Repetir</b> cria outra igual.',
        '<b>Programar no caminhão</b>: marque as coletas e escolha ou crie o romaneio. Coletas e entregas saem na mesma '
        'folha e no mesmo código do app do motorista.',
        'No celular, o motorista dá <b>Coletado</b> (volumes, peso, assinatura, foto) ou <b>Não coletado</b> (motivo).',
        '<b>Gerar CT-e</b> cria o rascunho com o remetente, o destino e a carga coletada.',
    ])
    s += lista([
        '<b>Ordem de coleta</b> (no detalhe da coleta): o documento para o motorista levar, com o remetente, o endereço, a janela, '
        'o veículo, o motorista, a carga e os campos para preencher na coleta e as assinaturas.',
        '<b>Etiquetas da coleta</b>: uma etiqueta por volume, antes do CT-e (destino em destaque, destinatário, remetente, VOL x/y e '
        'código de barras), no formato de etiqueta da empresa.',
        '<b>Avisos a quem pediu</b> (com os avisos automáticos ligados na Configuração fiscal): pedido recebido, coleta programada '
        '(dia, placa e motorista), coletada e não coletada, por e-mail e WhatsApp.',
    ])
    s += aviso('nota', 'Ao fechar o romaneio, a coleta sem baixa volta para "A programar". A NF-e que chega por e-mail '
                       'já se liga à coleta do mesmo remetente.')

    # 32
    s += h1('32. Emissão de CT-e')
    s.append(P('No formulário, o quadro <b>Tipo de operação</b> (Cadastros básicos, seção 23) preenche de uma vez o CFOP, o '
               'tipo de serviço (normal, subcontratação, redespacho), o tomador e o tipo de mercadoria. O campo "Produto '
               'predominante" sugere os produtos cadastrados. Sem prazo na tabela de frete, a previsão de entrega usa o prazo '
               'da região de atendimento do destino.'))
    s += h2('Antes de emitir (administrador, Configuração fiscal, código 902)')
    s += passos([
        'Preencha os dados da empresa. Ao digitar o CNPJ, os dados da Receita entram sozinhos (veja a seção 51).',
        'Informe o RNTRC, o regime tributário, a série e o próximo número do CT-e.',
        'Envie o certificado digital A1 (.pfx) com a senha.',
        '<b>Testar conexão com a SEFAZ</b>: o esperado é "107 - Serviço em Operação".',
        'Comece em <b>Homologação</b> e só depois mude para <b>Produção</b>.',
    ])
    s += aviso('dica', '<b>Modo demonstração</b>: para apresentar e treinar sem certificado, escolha o ambiente '
                       '"Demonstração (simulada)" e gere o certificado de demonstração. Tudo é simulado no servidor e '
                       'nada tem valor fiscal.')
    s += h2('No dia a dia')
    s += passos([
        '<b>Novo CT-e</b> e <b>Ler XML da NF-e</b>: preenche remetente, destinatário, carga e o percurso.',
        'Lance os componentes do frete ou use <b>Calcular pela tabela</b>.',
        'Confira o ICMS: o sistema sugere CFOP e alíquota (7% ou 12% interestadual).',
        '<b>Salvar e transmitir</b>. Autorizado, o DACTE abre para imprimir.',
    ])
    s.append(P('<b>NF-e viram rascunho de CT-e sozinhas</b>: pelo e-mail (Manutenção » Leitura automática de e-mail), '
               'pelos arquivos (<b>Importar NF-e</b>), pela SEFAZ (<b>NF-e da SEFAZ</b>: as notas em que a sua empresa é a '
               'transportadora, buscadas em NF-e contra o CNPJ, seção 49), pelo EDI NOTFIS ou pela API do ERP (seção 53). Notas do mesmo '
               'remetente para o mesmo destino viram um CT-e só; notas de outra transportadora, sem frete ou já em CT-e '
               'ficam de fora.'))
    s += h2('Casos especiais')
    s += lista([
        '<b>Redespacho e subcontratação</b>: escolha o tipo de serviço e leia o XML do CT-e anterior.',
        '<b>Complementar</b>: cobra um valor a mais (estadia, reentrega). <b>Substituir</b>: corrige um CT-e autorizado '
        'há até 60 dias, depois do evento de desacordo do tomador.',
        '<b>Contingência</b>: com a SEFAZ fora do ar, ligue a contingência (SVC). Desligue quando ela voltar.',
        '<b>Situação da SEFAZ</b>: a cada 15 minutos o sistema consulta o status da SEFAZ da UF da empresa e da SVC (com o '
        'certificado digital). Em Configuração fiscal, no quadro Contingência, aparecem a última resposta, o tempo e as '
        'verificações anteriores (bolinhas verdes e vermelhas), com o botão <b>Verificar agora</b>. Duas falhas seguidas = '
        '<b>fora do ar</b>: a tela Hoje mostra o aviso e diz se a SVC está no ar para ligar a contingência. Quando a SEFAZ '
        'volta com a contingência ainda ligada, a tela Hoje avisa para desligar.',
        '<b>IE do tomador</b>: ao preencher o tomador (CNPJ, IE e UF), o sistema consulta a SEFAZ da UF dele (guardado por 24 '
        'horas) e avisa, em vermelho no quadro Prestação, se a IE está não habilitada ou não confere com o CNPJ. É só um aviso: '
        'confira antes de transmitir.',
        '<b>Averbação do seguro</b>: com AT&amp;M ou Porto Seguro, cada CT-e autorizado é averbado na hora.',
        '<b>Carta de correção, consulta e cancelamento</b> ficam na lista. Se a SEFAZ não responder, '
        '<b>Tentar de novo</b> consulta antes, para não emitir duas vezes.',
    ])

    # 33
    s += h1('33. MDF-e (manifesto da viagem)')
    s += passos([
        'Cadastre caminhões, carretas e motoristas em <b>Veículos e motoristas</b> (código 220).',
        'Monte o MDF-e pelos CT-e autorizados ou pelo romaneio (<b>Emitir MDF-e</b>). Sai um MDF-e por UF de descarga.',
        'Confira veículo, motoristas, seguro, CIOT, vale-pedágio e contratante, e <b>Salvar e transmitir</b>.',
        'No fim da viagem, <b>Encerrar</b>. Com MDF-e aberto para a placa, a SEFAZ recusa outro.',
    ])
    s += h2('Gerenciamento de risco (GR)')
    s.append(P('Em <b>MDF-e » 🛡 Gerenciamento de risco</b> escolha a gerenciadora (Buonny, Telerisco, Opentech, Tecnorisk ou o '
               'simulador), as credenciais e as regras do plano de gerenciamento de risco da apólice: validade da liberação, '
               'limite de valor por veículo e os valores a partir dos quais a viagem precisa de rastreador, escolta e '
               'solicitação de monitoramento (SM). Dá para só avisar ou impedir a transmissão do MDF-e com pendência.'))
    s += lista([
        '<b>Liberação de motorista e veículo</b>: "Consultar na GR" pede a liberação à gerenciadora; "Registrar à mão" guarda '
        'o resultado da consulta feita no site da GR (resultado, protocolo e validade). A situação aparece em Veículos e '
        'motoristas (coluna GR) e no MDF-e: liberado até a data, vencida, negado, em análise ou sem consulta.',
        '<b>Rastreador</b>: tecnologia e ID no cadastro do veículo.',
        '<b>No MDF-e</b>, o quadro Gerenciamento de risco mostra cada motorista e veículo, as regras da apólice para o valor da '
        'carga, a escolta (marque quando contratada) e a SM. "Salvar e conferir de novo" refaz a conferência depois de '
        'trocar motorista ou veículo.',
        '<b>Enviar SM</b>: manda a viagem (motoristas, veículo e rastreador, carretas, origem, destinos, valor e produto) para '
        'a gerenciadora monitorar; só com motorista e veículo liberados. A SM pode ser cancelada com motivo.',
    ])
    s += aviso('importante', 'Buonny, Telerisco, Opentech e Tecnorisk só liberam a API com o contrato. Até lá a gerenciadora '
                             'escolhida avisa e nada é enviado: registre à mão a consulta do site da GR. O simulador faz o fluxo '
                             'inteiro, sem valor para a seguradora.')

    # 34
    s += h1('34. NFS-e do frete municipal')
    s.append(P('Frete com coleta e entrega no mesmo município sai em <b>NFS-e</b> (ISS), pelo emissor nacional, com o '
               'mesmo certificado do CT-e. Configure a inscrição municipal e a alíquota do ISS e comece em homologação.'))
    s += lista([
        '<b>Nova NFS-e</b>: tomador, descrição, valor, desconto e se o cliente retém o ISS.',
        'Ao transmitir um CT-e com origem e destino na mesma cidade, o sistema oferece trocar por NFS-e.',
        'A NFS-e autorizada entra no faturamento com os CT-e do mesmo cliente. Para cancelar uma NFS-e que está numa '
        'fatura, cancele a fatura antes.',
        'No modo demonstração, a NFS-e é simulada e numerada à parte (não gasta a numeração de produção). A recusada '
        'na demonstração pode ser excluída.',
    ])

    # 35
    s += h1('35. Entregas: ocorrências, romaneio, app do motorista e paletes')
    s += lista([
        '<b>Previsão de entrega</b> na autorização, pelo prazo da tabela, contando só dias úteis e pulando os feriados '
        'nacionais e os cadastrados em <b>Feriados</b>.',
        '<b>Ocorrências</b> (041): coletado, chegada na filial, saiu para entrega, agendada, entregue (com quem recebeu e '
        'foto do canhoto), não entregue, recusa, avaria e devolução. Dá para lançar em lote.',
        '<b>Romaneio</b> (040): monte com motorista, placa e ordem de entrega. A folha sai com QR code do app. '
        '"Dar saída" e "Fechar" atualizam as entregas. Marque os <b>ajudantes da viagem</b> (Cadastros básicos): ao fechar, '
        'a diária de cada um vira conta a pagar.',
        '<b>App do motorista</b> (motorista.html, no celular, sem login): entra com o código do romaneio, vê as entregas '
        'com mapa e dá baixa com nome, assinatura, foto e GPS.',
        '<b>Avisos ao cliente</b> (Configuração fiscal » Avisos de entrega): e-mail e/ou WhatsApp ao destinatário e ao '
        'pagador a cada ocorrência escolhida, com o link de rastreio.',
        '<b>Rastreio público</b> (rastreio.html): o cliente consulta pela chave do CT-e ou CNPJ + NF, sem valores.',
    ])
    s += h2('Tratamento das ocorrências de problema')
    s.append(P('Toda ocorrência de problema (não entregue, recusa, avaria, extravio, <b>falta de volumes</b>, roubo...) entra na aba '
               '<b>Em tratamento</b> das Ocorrências de entrega e fica lá até ser encerrada. Ao lançar à mão, a <b>justificativa</b> '
               '(o que aconteceu e por quê) é obrigatória; na falta de volumes, informe quantos faltaram. Dá para anexar até 10 '
               '<b>fotos</b> (avaria, embalagem, volumes) além do comprovante; o motorista também manda até 6 fotos e a quantidade '
               'que faltou pelo app.'))
    s += lista([
        '<b>Situação</b>: Aberta, Em tratamento, Aguardando terceiro, Resolvida. Filtros: pendentes, prazo vencido, sem '
        'responsável, abertas, em tratamento, aguardando, resolvidas e "só as minhas".',
        '<b>Responsável</b>: clique em <b>Assumir</b> ou <b>Repassar para</b> alguém (com um recado).',
        '<b>Prazo</b> para resolver: 2 dias no "não entregue", 3 na recusa e 7 em avaria, extravio e falta. Dá para mudar, '
        'com o motivo. A tela Hoje avisa os prazos vencidos e as ocorrências sem responsável.',
        '<b>Culpa</b>: o sistema sugere pela ocorrência (cliente ausente: cliente; quebra do veículo: empresa; estrada '
        'interditada: terceiros; carga com o parceiro: parceiro) e dá para corrigir. Culpa do cliente ou de terceiros não conta '
        'contra o desempenho dos parceiros.',
        '<b>Encerrar</b>: escolha a solução (reentregue, devolvido, indenizado, abatido no frete, seguro, cobrado do parceiro, '
        'cliente aceitou, mercadoria localizada...), descreva como foi resolvido, informe o prejuízo (se houve) e a culpa (não '
        'dá para encerrar com a culpa "a definir"). Dá para reabrir, com o motivo.',
        '<b>Encerramento automático</b>: quando o CT-e é entregue (ou devolvido), os "não entregue" e as recusas dele se '
        'encerram sozinhos. Avaria, extravio e falta continuam abertas até alguém decidir.',
        '<b>Histórico</b>: cada passo (aberta, responsável, situação, culpa, prazo, comentários, fotos, encerramento) com data, '
        'hora e quem fez.',
        '<b>Relatório</b> (botão no alto da aba): no período, as ocorrências por tipo, culpa, responsável, solução, cliente e '
        'parceiro, com as resolvidas (e quantas no prazo), as abertas, as vencidas, o tempo médio para resolver e o prejuízo. '
        'Exporta para Excel.',
    ])
    s += h2('Como o celular do motorista acessa o app')
    s.append(P('O app não se instala pela loja: é uma página (motorista.html) aberta no navegador do celular, sem login. O motorista '
               'entra com o <b>código do romaneio</b> ou lendo o <b>QR code</b> da folha impressa. Também dá para copiar o link na tela do '
               'romaneio e mandar pelo WhatsApp. Para o celular chegar ao sistema:'))
    s += passos([
        '<b>No Wi-Fi da empresa</b> (só para testar): no celular, abra http://IP-DO-SERVIDOR:3333/motorista.html. Na rede, sem HTTPS, '
        'o navegador bloqueia o GPS; a câmera da foto do canhoto funciona.',
        '<b>Na rua (4G)</b>: o servidor precisa estar na internet com HTTPS. Os dois jeitos: um túnel (ex.: Cloudflare Tunnel, '
        'gratuito, sem abrir porta no roteador) ou um domínio próprio com redirecionamento de porta e certificado. Quem instala '
        'o servidor faz isso uma vez.',
        'Informe o endereço em <b>CT-e » Configuração » Endereço público do Nexofrete</b> (ex.: https://sistema.suaempresa.com.br). '
        'O QR code da folha e o link da tela do romaneio passam a usar esse endereço.',
        'No celular, depois de abrir o link, use "Adicionar à tela inicial" do navegador: fica um ícone como um aplicativo. '
        'O código vale até o romaneio ser fechado (dá para trocar em "trocar código").',
    ])
    s += aviso('atencao', 'GPS e câmera do celular só funcionam com HTTPS (ou no próprio servidor da rede).')
    s.append(P('<b>Agendamento de entrega</b>. Para o cliente que só recebe com hora marcada (atacadista, '
               'supermercado, centro de distribuição):'))
    s += passos([
        'Em Cadastros &gt; Clientes, abra o cliente, marque <b>Exige agendamento da entrega</b> e escreva em '
        '<b>Como agendar</b> o caminho (e-mail, portal, telefone, antecedência).',
        'Os CT-e para esse cliente (destinatário ou local de entrega) aparecem no filtro <b>A agendar</b> das '
        'Ocorrências (041) e na tela Hoje.',
        'Clique no botão <b>calendário</b> da linha: informe a data, a janela (das / até as), a senha ou protocolo, a '
        'doca, com quem agendou e uma observação para o motorista. Salve.',
        'Entra a ocorrência "Entrega agendada" e a previsão passa a ser a data marcada. Para mudar, use o mesmo botão '
        '(<b>Reagendar</b>); o anterior fica no histórico. Para desfazer, <b>cancelar agendamento</b> com o motivo: a '
        'previsão volta à original.',
    ])
    s += lista([
        'O romaneio mostra o agendamento de cada entrega (e avisa quando é de outro dia); a folha impressa traz '
        '"AGENDADO" com janela, senha e doca.',
        'O app do motorista mostra a janela, a senha, a doca e a observação.',
        'O portal do cliente e o aviso por e-mail/WhatsApp mostram só a data e a janela: senha e doca não saem da '
        'transportadora.',
        'Filtro <b>Agendados</b> e "Entregas agendadas para hoje" na tela Hoje, para conferir se estão no caminhão.',
    ])
    s += h2('Monitoramento de veículos no mapa (045)')
    s.append(P('Com o romaneio em rota (Dar saída, ou "Iniciar a rota" no app), o <b>app do motorista</b> manda a posição do '
               'GPS do celular a cada minuto (o que não foi por falta de internet vai depois). O motorista vê "Localização da '
               'rota ligada" no alto do app e pode deixar a tela sempre ligada: com a tela apagada o navegador pode parar de '
               'mandar a posição.'))
    s += lista([
        '<b>Mapa da frota</b>: cada caminhão em rota com a situação (em movimento, no cliente, parado, sem sinal), a '
        'velocidade, as entregas feitas, a próxima entrega e a <b>chegada prevista</b>. A tela se atualiza a cada 30 segundos.',
        '<b>Clicando no veículo</b>: o trajeto do dia (azul), a rota planejada (tracejada), as entregas numeradas na ordem do '
        'romaneio (verde = feita, vermelho = vai atrasar), onde cada baixa foi dada e os km rodados pelo GPS.',
        '<b>Chegada prevista</b>: pela distância até cada entrega (ruas ~ 1,3 × a linha reta, velocidade média da '
        'roteirização) mais o tempo de cada entrega. Entrega com endereço não achado no mapa fica no centro da cidade e a '
        'previsão é aproximada.',
        '<b>Alertas</b>: parado fora de um cliente além do limite, sem sinal, fora da rota planejada (precisa do serviço de '
        'rotas) e entrega que vai chegar depois do agendamento ou da previsão. Aparecem no cartão do veículo e na tela Hoje.',
        '<b>Limites</b> (engrenagem): intervalo do envio, minutos para "parado" e "sem sinal", km para "fora da rota", tempo por '
        'entrega e por quantos dias guardar as posições (depois são apagadas).',
        'O cliente vê a hora prevista de chegada no portal (detalhe da carga) e no rastreio público, sem a posição do caminhão.',
    ])
    s += aviso('nota', 'O mapa de fundo e a rota planejada vêm do OpenStreetMap/OSRM pela internet do servidor (os mesmos da '
                       'roteirização). Sem eles, os caminhões e as entregas continuam no lugar certo, sem o fundo, e o alerta de '
                       'fora da rota fica desligado.')
    s += h2('Paletes e vale-palete (066)')
    s.append(P('Na carga paletizada os paletes vão e voltam: na <b>coleta</b> o remetente entrega os paletes carregados e '
               'recebe vazios em troca; na <b>entrega</b> o motorista deixa os paletes com a carga e recebe vazios. O sistema '
               'guarda o <b>saldo de paletes</b> de cada cliente (pelo CNPJ) e por tipo (PBR, CHEP, plástico, outro).'))
    s += passos([
        'Na baixa da entrega (app do motorista ou Ocorrências » lançar "Entregue"), abra <b>Carga paletizada? Troca de '
        'paletes</b> e informe o tipo, os paletes deixados com a carga e os vazios recebidos em troca.',
        'Se voltaram menos vazios do que os deixados, sai sozinho um <b>vale-palete</b> numerado com a diferença, em nome '
        'de quem recebeu a carga (o recebedor do CT-e ou o destinatário), com prazo para devolver. No app, o motorista é '
        'avisado antes de colher a assinatura. Imprima o vale (duas vias) em Paletes » Vales-palete para o cliente assinar.',
        'Na baixa da coleta, o mesmo bloco pede os vazios deixados no cliente e os paletes carregados que o motorista levou.',
        'Quando o cliente devolver: Paletes » <b>Devolução</b> (na linha do saldo ou do vale). Os vales dele são baixados do '
        'que vence antes para o mais novo (ou o vale escolhido primeiro).',
        'Vale vencido e não devolvido: marque em Vales-palete e clique em <b>Cobrar (nota de débito)</b>. Sai uma nota de '
        'débito por cliente, com o valor do palete configurado, que entra na fatura dele (Faturamento » A faturar).',
    ])
    s += lista([
        '<b>Saldos por cliente</b>: positivo = paletes nossos com o cliente; negativo = devemos paletes a ele. <b>Extrato</b> '
        'mostra cada movimento com o saldo, os vales e permite excluir lançamentos manuais.',
        '<b>+ Lançar</b>: devolução, envio/retorno de paletes ao cliente ou ajuste de inventário.',
        '<b>Cancelar</b> um vale (contagem errada ou cortesia): o pendente sai do saldo, com o motivo registrado.',
        '<b>Valores e prazo</b> (só o financeiro altera): prazo para devolver (padrão 30 dias), se o vale sai sozinho e o '
        'valor de cobrança de cada tipo.',
        'Apagar a ocorrência de entrega desfaz a troca e o vale (se o vale ainda não teve devolução nem cobrança).',
        'O cliente vê o saldo e os vales (com o documento) no portal, na aba <b>Paletes</b>. A tela Hoje avisa os vales vencidos.',
    ])

    s += h2('Relatórios de rotas e operação (328)')
    s.append(P('Em Operação, <b>Relatórios de rotas e operação</b> (Ctrl+K e 328) traz os relatórios 71 a 80, montados pelos '
               '<b>romaneios</b>: cada romaneio é uma viagem (rota). Lista à esquerda, período (data do romaneio; vem nos últimos 30 '
               'dias), filtros de veículo (placa), motorista, cidade e UF das entregas, totais em cartões, tabela ordenável, '
               '<b>Excel</b> e <b>Imprimir</b>. Vê a tela quem emite CT-e, vê relatórios ou o financeiro; cada um vê os romaneios '
               'das unidades dele.'))
    s += lista([
        '<b>Rota planejada</b>: o traçado que o monitoramento guarda no romaneio; sem ele, a distância é estimada da unidade de '
        'saída pelas cidades das entregas, na ordem do romaneio (linha reta x 1,3, como a roteirização).',
        '<b>Rota realizada</b>: as posições do GPS do app do motorista (ficam guardadas pelo prazo configurado no monitoramento; '
        'romaneio sem app aberto aparece "sem GPS").',
        '<b>Capacidade</b>: capacidade em kg e m3 do cadastro do veículo (pela placa). Peso e m3 vêm dos CT-e e das coletas.',
        '<b>Custo realizado</b>: acerto do terceiro (frete e vale-pedágio), diárias dos ajudantes e combustível lançado para a '
        'placa no dia. <b>Custo estimado</b>: km planejado x custo por km do veículo no painel da frota (últimos 90 dias) + diárias.',
    ])
    s += tabela(['Nr.', 'Relatório', 'O que mostra'], [
        ['71', 'Rotas planejadas', 'Romaneios com veículo, motorista, entregas e coletas programadas, cidades na ordem, peso, volumes e km planejado.'],
        ['72', 'Rotas realizadas', 'Saída, fechamento, duração, entregues, devolvidas, com problema, pendentes e km pelo GPS.'],
        ['73', 'Entregas por veículo', 'Viagens, entregas, % de sucesso, entregas por viagem, peso, volumes, km e frete por placa.'],
        ['74', 'Ocupação de veículos', 'Peso e m3 carregados x capacidade; acima de 100% é sobrecarga, abaixo de 50% veículo ocioso.'],
        ['75', 'Quilometragem por rota', 'Km planejado x realizado, diferença e km por entrega.'],
        ['76', 'Custo por rota', 'Custo estimado e realizado, frete dos CT-e da rota, frete menos custo e custo por entrega.'],
        ['77', 'Entregas por motorista', 'Viagens, entregas, devolvidas, com problema, % de sucesso, % no prazo e minutos por entrega.'],
        ['78', 'Desvio de rota', 'Km a mais, quanto do trajeto passou mais longe da rota que o desvio configurado no monitoramento, o maior afastamento e as entregas fora da ordem do romaneio.'],
        ['79', 'Entregas por viagem', 'Entregas, coletas, cidades, % de sucesso e paradas feitas por hora em cada viagem.'],
        ['80', 'Produtividade operacional', 'Dia a dia (ou mês a mês): viagens, veículos, motoristas, entregas, coletas, volumes, peso, km e médias.'],
    ], [0.1, 0.28, 0.62])
    s.append(P('A tela tem os mesmos recursos das outras telas de relatórios (Parte 2, "Recursos de todas as telas de relatórios"): '
               '<b>Mais filtros</b> (unidade, transportadora parceira, cliente, NF-e, CT-e e situação do romaneio), situação no relatório, '
               'totalizador, gráfico, Excel, PDF e impressão. Clique numa linha de 73 (veículo), 77 (motorista) ou 80 (dia) para ver os '
               'romaneios dela; dois cliques num romaneio abrem o romaneio com os CT-e.'))

    # 36
    s += h1('36. Filiais, transferências e parceiros (redespacho)')
    s += passos([
        '<b>Filiais</b> (901, administrador): cadastre cada filial com a lista de cidades que ela entrega.',
        'Cada CT-e sabe <b>onde a mercadoria está</b> e <b>qual filial entrega</b>.',
        '<b>Onde está a mercadoria</b> (060): marque os "a transferir" e crie a transferência.',
        'Na origem: manifesto, etiquetas, MDF-e, conferência e saída. No destino: conferir a chegada e registrar.',
    ])
    s += h2('Parceiros e redespacho (065)')
    s.append(P('Para entregar onde a empresa não tem filial, cadastre os <b>parceiros</b> (agentes e transportadoras de '
               'redespacho) e repasse as cargas a eles.'))
    s += passos([
        '<b>＋ Parceiro</b>: CNPJ (o nome vem da Receita), contato, PIX, os <b>estados inteiros</b> que ele atende e as '
        '<b>cidades</b> (uma por linha, Cidade/UF), quanto ele cobra por CT-e (% do frete, R$ por kg, valor fixo, mínimo) e o '
        'prazo dele (dias a mais na previsão).',
        'Em <b>Ocorrências de entrega</b>, marque os CT-e e clique em <b>Repassar a parceiro</b>. O sistema mostra quem atende '
        'cada destino, o custo previsto (pela tabela da região, quando houver), a margem que sobra do frete, o prazo, os '
        'serviços, a pontualidade e a nota. Bloqueados e com documento vencido aparecem travados.',
        'Ao repassar: os CT-e ficam como "Entregue ao redespacho", a previsão ganha o prazo do parceiro, o custo previsto '
        'entra na conta dele e sai um <b>código do app</b>: mande o link ao parceiro para ele dar baixa nas entregas (com '
        'foto do canhoto ou assinatura), como o motorista.',
    ])
    s.append(P('<b>Cadastro completo</b> (Editar): CNPJ (nome, inscrição estadual e endereço vêm da Receita), RNTRC, endereço, '
               'o contato principal e outros contatos (financeiro, operação...), dados bancários (banco, agência, conta, tipo) e '
               'PIX, e os <b>serviços</b> que ele oferece (fracionado, lotação, veículo dedicado, coleta, entrega agendada, '
               'expressa, refrigerada, produtos perigosos, reversa, reentrega, armazenagem). Os serviços aparecem na escolha do repasse.'))
    s += lista([
        '<b>Tabela de frete</b> (Abrir » Tabela de frete): uma linha por estado ou cidade, com faixa de peso ("até" kg, vazio = '
        'qualquer peso), % do frete, R$/kg, R$ fixo, mínimo e o <b>prazo daquela região</b>. Vale a linha da cidade antes da do '
        'estado; na mesma região, a menor faixa de peso em que o CT-e cabe. Destino sem linha usa o custo padrão do cadastro. '
        'Ter linha num estado ou cidade também conta como área atendida.',
        '<b>Documentos</b> (Abrir » Documentos): RNTRC e seguro RCTR-C (obrigatórios), RCF-DC, contrato, CND, alvará e licença, '
        'com a validade e quantos dias antes avisar. <b>Renovar</b> preenche o formulário com o documento. RNTRC ou RCTR-C '
        '<b>vencido trava o repasse</b>: o administrador pode liberar aquele repasse (fica na auditoria). A tela Hoje avisa '
        'os documentos de parceiros vencidos e vencendo.',
        '<b>Desempenho</b> (Abrir » Desempenho): no período escolhido, a pontualidade, as cargas, os atrasos (e o atraso médio), '
        'as ocorrências de problema, as devolvidas e as notas, por mês e por estado, com a lista das entregas atrasadas. '
        'Pontualidade = entregues no prazo do parceiro dividido pelas entregues mais as em aberto que já passaram do prazo. '
        'O prazo do parceiro conta do dia do repasse (ou da previsão do CT-e, se for depois) mais os dias dele: CT-e que já '
        'chegou atrasado não conta contra ele.',
        '<b>Ranking de desempenho</b> (no alto da tela): todos os parceiros no período, do melhor para o pior pela nota geral. '
        'A lista de parceiros mostra a pontualidade e a nota dos últimos 90 dias.',
        '<b>Avaliação</b>: na aba Cargas, <b>Avaliar</b> cada entrega (1 a 5 estrelas, comentário obrigatório em nota 1 ou 2), '
        'ou Abrir » Avaliações » Avaliar o parceiro em geral. A <b>nota geral</b> junta a pontualidade (100% = 5 estrelas) e a '
        'média das avaliações, metade cada.',
        '<b>Bloqueio</b> (Abrir » Bloqueio): bloqueie com o motivo (extravio, documento irregular, pendência...). O parceiro '
        'bloqueado some da sugestão e não recebe cargas; as que já estão com ele continuam. Só o <b>administrador</b> libera, '
        'também com motivo. O histórico de bloqueios e liberações fica na aba.',
    ])
    s += lista([
        '<b>Abrir</b> o parceiro: as cargas com ele (atrasadas em vermelho), a conta-corrente e o histórico de acertos.',
        '<b>Conta-corrente</b>: custo de cada CT-e (a pagar ao parceiro), pagamentos, frete que o parceiro recebeu do cliente e '
        'ficou com ele, recebimentos e ajustes. O saldo diz quem deve a quem.',
        'O parceiro que manda <b>EDI</b> (OCOREN, CONEMB, DOCCOB) tem os arquivos lidos em EDI » Dos parceiros (seção 38): '
        'ocorrências lançadas nos CT-e, custos conferidos e a fatura vira acerto e conta a pagar.',
        'Quando o <b>CT-e do parceiro</b> (redespacho contra a sua empresa) é lançado em Fiscal » Notas de entrada, os custos '
        'dos CT-e citados nele saem da conta (a conta a pagar já sai da nota).',
        '<b>Fazer o acerto</b> (financeiro): fecha os lançamentos até a data; se a empresa deve, vira conta a pagar (categoria '
        'Frete de terceiro) com o PIX do parceiro na observação.',
        'O custo do redespacho entra na <b>margem</b> de cada CT-e (Painel gerencial » Resultado). A tela Hoje avisa as '
        'entregas atrasadas com parceiros.',
    ])
    s += aviso('nota', 'Quando a SUA empresa é a contratada (subcontratação ou redespacho de outra transportadora), emita o '
                       'CT-e com o tipo de serviço Subcontratação/Redespacho e informe o CT-e anterior de quem contratou.')

    # 37
    s += h1('37. Etiquetas, conferência (bipagem) e armazém')
    s.append(P('Cada volume ganha uma etiqueta com destino em letra grande, NF, peso, <b>VOL 3/12</b> e código de barras '
               '(100 × 100, 100 × 150 ou 100 × 50 mm; ZPL para impressora Zebra). Na <b>conferência</b>, bipe com leitor '
               'USB/Bluetooth ou a câmera do celular: verde quando certo, vermelho quando o volume é de outro romaneio, '
               'amarelo quando já foi lido. Faltas e sobras ficam registradas.'))

    s += h2('Armazém: armazenagem de mercadoria de clientes (055)')
    s.append(P('Para guardar a mercadoria do cliente (o <b>depositante</b>) e cobrar por mês. Comece pelo <b>Contrato</b> de cada '
               'depositante (o financeiro cadastra): cobra por posição-palete, m³, tonelada ou volume; a <b>diária</b> por unidade, '
               'as taxas de <b>entrada</b> e de <b>saída</b> por unidade, o <b>ad valorem</b> (% ao mês sobre o valor guardado) e '
               'o <b>mínimo</b> do mês.'))
    s += passos([
        '<b>+ Entrada</b>: envie o XML da NF-e (remessa para armazenagem, ou a compra entregue no armazém): depositante, '
        'número, produtos, quantidades, valores e o peso da nota vêm preenchidos. Informe o endereço no armazém (ex.: A-01-02), '
        'os paletes e o m³; o sistema reparte peso, paletes e m³ entre os produtos pelo valor. Lote, validade e endereço podem '
        'ser por produto. Sai o recibo de entrada para imprimir. A mesma NF-e não entra duas vezes.',
        '<b>Estoque</b>: saldo de cada lote com endereço, validade (em laranja quando vence em 30 dias), paletes, peso, valor e '
        'há quantos dias está guardado. <b>Inventário</b>: informe a contagem; a diferença vira um ajuste com o motivo.',
        '<b>- Saída</b>: escolha o depositante, as quantidades de cada lote, o destinatário, a NF de saída e, se a transportadora '
        'leva, o CT-e. Sai a <b>lista de separação</b> com o endereço de cada item. Saída com data passada só usa lotes que já '
        'tinham entrado nessa data.',
        '<b>Pedidos de saída</b>: o cliente pede pelo portal (aba Armazém); clique em <b>Atender</b> e a saída vem preenchida, ou '
        'recuse com o motivo (o cliente vê).',
        '<b>Cobrança mensal</b>: escolha o mês. Armazenagem = soma, dia a dia, do que estava guardado no fim de cada dia × a '
        'diária; mais as taxas de entrada e saída, o ad valorem sobre o valor médio e, se ficar abaixo, o mínimo. "Dia a dia" '
        'mostra a conta. Com o mês fechado, <b>Gerar NFS-e</b> cria o rascunho (serviço 11.04.01) com a memória de cálculo: '
        'transmita em NFS-e e fature como as outras.',
    ])
    s += lista([
        'Cancelar um movimento devolve o estoque como estava (entrada só sem saídas dela); mês já cobrado não deixa mexer: '
        'cancele a cobrança antes (o rascunho da NFS-e é excluído).',
        'A tela Hoje avisa os pedidos de saída do portal, os lotes vencendo e os depositantes com o mês passado a cobrar.',
        'No portal, o cliente vê o estoque, as entradas e saídas e os pedidos dele.',
    ])

    # 38
    s += h1('38. EDI (PROCEDA)')
    s.append(P('Arquivos NOTFIS 3.1, CONEMB 3.1, OCOREN 3.1 e DOCCOB 3.0A, nos dois sentidos: com o cliente, lê o NOTFIS '
               '(cria rascunhos de CT-e) e gera CONEMB, OCOREN e DOCCOB; com a transportadora (embarcador), gera o '
               'NOTFIS e lê o que ela devolve.'))
    s += h2('Dos parceiros (redespacho)')
    s.append(P('Na aba <b>Dos parceiros</b>, a transportadora recebe os arquivos da transportadora parceira para quem repassou '
               'cargas (redespacho, subcontratação; seção 36). O parceiro é achado pelo CNPJ do arquivo (cadastro em 065) e '
               'os nossos CT-e pelas notas fiscais (número e CNPJ de quem emitiu a NF); o CT-e repassado a esse parceiro '
               'tem preferência. Nada é gravado antes de conferir na tela.'))
    s += lista([
        '<b>OCOREN</b>: cada ocorrência do parceiro mostra o nosso CT-e e o que ela vira (entregue, chegada, estabelecimento '
        'fechado...). Marque e clique em <b>Lançar as ocorrências marcadas</b>: entram com origem "EDI", o cliente é avisado '
        'como numa baixa pelo app e a entrega fecha o CT-e. Ocorrência já lançada (mesmo código e hora) aparece como "Já '
        'lançada"; nota que não é nossa ou sem data fica de fora.',
        '<b>CONEMB</b>: compara o valor de cada CT-e do parceiro com o custo previsto na conta-corrente dele. '
        '<b>Usar o valor do parceiro no custo</b> ajusta os custos diferentes e guarda o número do CT-e do parceiro.',
        '<b>DOCCOB</b> (financeiro): mostra a fatura, o previsto na conta-corrente e a diferença. <b>Registrar a fatura</b> '
        'fecha os custos dos CT-e da fatura num acerto do parceiro (a diferença entra como ajuste) e cria a conta a pagar '
        '(Frete de terceiro) com o vencimento, o banco do arquivo e o PIX do parceiro. A mesma fatura não entra duas vezes.',
    ])
    s += h2('Recebidos automaticamente (e-mail, SFTP e FTP)')
    s.append(P('Os arquivos EDI podem chegar sozinhos, sem ninguém escolher o arquivo. O jeito mais simples: crie um e-mail só '
               'para isso (ex.: edi@suaempresa.com.br), cadastre em <b>Manutenção » Integrações » Leitura automática de e-mail</b> '
               'com a finalidade <b>EDI das transportadoras</b> e passe esse endereço para as transportadoras e parceiros. Os anexos '
               'EDI também são lidos em qualquer outra caixa cadastrada (menos a do SAC).'))
    s += lista([
        'O sistema descobre de quem é o arquivo pelo CNPJ do cabeçalho: se está em Parceiros e redespacho, é parceiro; '
        'senão, é uma transportadora contratada (você é o embarcador). NOTFIS é do cliente.',
        '<b>OCOREN</b> é aplicado na hora: as ocorrências entram nos CT-e repassados ao parceiro (o cliente é avisado) ou a data '
        'de entrega entra nas notas da transportadora contratada. Ocorrência que precisa de informação a mais (ex.: entrega '
        'programada sem a data) aparece no resumo para lançar à mão.',
        '<b>CONEMB</b>, <b>DOCCOB</b> e <b>NOTFIS</b> mexem com valores e CT-e: ficam <b>Aguardando conferência</b>.',
        'Na aba <b>📬 Recebidos automaticamente</b> (com o número de pendentes no título): <b>Conferir</b> abre o arquivo no '
        'mesmo passo a passo de quando você escolhe o arquivo à mão; depois, <b>✓ Conferido</b> (ou <b>Ignorar</b>). '
        '<b>Aplicar de novo</b> refaz um OCOREN com erro (ex.: o CT-e chegou depois) e ⬇ baixa o arquivo.',
        'O mesmo arquivo nunca é aplicado duas vezes, mesmo chegando repetido (outro e-mail, outra caixa).',
        'A tela Hoje mostra os arquivos esperando conferência ou com erro.',
    ])
    s.append(P('<b>Pelo servidor da transportadora (SFTP / FTP)</b>: as transportadoras maiores deixam os arquivos num servidor delas. '
               'Em <b>Manutenção » Integrações » EDI por SFTP / FTP</b>, clique em <b>＋ Conexão</b> e preencha o que a transportadora '
               'passar:'))
    s += tabela(['Campo', 'O que é'], [
        ['Protocolo', 'SFTP (o mais seguro, porta 22), FTPS (FTP com TLS) ou FTP (sem criptografia: evite). "Simulador" traz '
         'arquivos de exemplo para conhecer.'],
        ['Servidor, porta, usuário, senha', 'O acesso que a transportadora liberar. No SFTP também dá para usar uma chave '
         'privada SSH (a senha vira a senha da chave). Senha e chave ficam criptografadas.'],
        ['Pasta dos arquivos', 'Onde ela deixa os arquivos (ex.: /saida). "Só os arquivos" filtra pelo nome: *.txt; OCO*.'],
        ['Depois de ler', 'Mover para a pasta de processados (padrão: a pasta/processados, com a data no nome), apagar do '
         'servidor ou deixar lá (o sistema lembra e não baixa de novo).'],
        ['Ler a cada', 'De quantos em quantos minutos o sistema entra no servidor (mínimo 5).'],
    ], [0.3, 0.7])
    s.append(P('<b>🔌 Testar</b> conecta e conta os arquivos da pasta; <b>🔄 Buscar agora</b> lê na hora. A lista mostra a última '
               'leitura e o erro, se houver (servidor não encontrado, senha recusada, pasta inexistente). Os arquivos lidos entram '
               'na aba Recebidos automaticamente, como os do e-mail. Só o administrador cadastra as conexões.'))

    # 39
    s += h1('39. Portal do cliente e SAC (atendimento com protocolo)')
    s.append(P('Página própria para o cliente (portal.html, funciona no celular), com login separado do sistema. '
               'Libere em <b>Portal do cliente » Novo acesso</b>: escolha o cliente, os CNPJ/CPF dele, o nome e o e-mail. '
               'A senha provisória aparece uma vez só.'))
    s.append(P('<b>Endereço de coleta do acesso</b>: ao escolher o cliente do cadastro, o endereço dele (razão social, IE, '
               'endereço, cidade com o código IBGE, UF, CEP e telefone) é preenchido no quadro "Endereço de coleta" do acesso; '
               'cliente fora do cadastro é buscado na Receita pelo CNPJ. Esse endereço vem pronto quando o cliente pede coleta '
               'pelo portal. Sem endereço no acesso, o portal usa o do cadastro de clientes ou o do último CT-e em que o '
               'cliente foi remetente.'))
    s += lista([
        '<b>Cargas</b>: situação, previsão, histórico, DACTE, XML, foto do comprovante e assinatura.',
        '<b>Valores</b> só nos CT-e em que ele é o pagador, e só se o acesso "vê valores".',
        '<b>Quem não vê valores</b> (acesso sem "vê valores", ou CT-e pago por outra empresa): o DACTE sai com o quadro '
        '"Valores do frete não exibidos neste acesso" no lugar dos componentes, do total, do valor a receber e do ICMS, e '
        'valores em R$ nas observações viram "R$ ***". O XML não fica disponível (ele é assinado, traz os valores e não '
        'pode ser alterado), nem sozinho nem no .zip do período. O valor da mercadoria (da nota do próprio cliente) continua.',
        '<b>Financeiro</b>: faturas, boleto e linha digitável. <b>Coletas</b> e <b>cotações</b> pedidas pelo portal.',
        '<b>Pedir coleta</b>: "Coleta no meu endereço" já vem com o endereço do acesso (dá para alterar só nesta coleta). '
        '"Coleta reversa" é para buscar em outro local (fornecedor ou cliente dele) e trazer para a empresa dele: o cliente '
        'informa onde buscar, e a entrega fica no endereço dele, com o frete por conta da empresa dele (destinatário). '
        'A coleta reversa aparece com a etiqueta "Reversa".',
        '<b>Coletas</b>: cada coleta mostra as etapas (pedida, programada, saiu para coletar, coletada), a data em que foi '
        'pedida, a data agendada com o horário, quando saiu e quando foi coletada, o <b>motorista</b> e o <b>veículo com a '
        'placa</b>, os volumes (pedidos e coletados), quem entregou a mercadoria e o CT-e gerado. Motorista e placa vêm do '
        'romaneio em que a coleta foi programada (Coletas » Programar): coleta sem romaneio não mostra motorista. O '
        'documento e o telefone do motorista não aparecem para o cliente.',
    ])
    s.append(P('Visual: entrada com a marca da transportadora (nome e logo do cadastro da empresa), cabeçalho com o '
               'usuário, abas com ícones, resumo com saudação e indicadores, e a cor de cada cartão pela situação. '
               'Segue o tema claro ou escuro do aparelho e funciona no celular.'))
    s += aviso('atencao', 'Para o cliente acessar de fora, o servidor precisa estar publicado na internet com HTTPS. '
                          'Informe o endereço em Configurar (só aceita https:// ou http:// sem aspas e símbolos).')

    s += h2('SAC: chamados com protocolo (090)')
    s.append(P('Cada pedido do cliente (atraso, avaria, comprovante, 2ª via, coleta, cotação, reclamação) vira um '
               '<b>chamado</b> com número de protocolo (AAAAMMDD-0001), assunto, prioridade, responsável, prazo de resposta e '
               'de solução, o CT-e ligado e a conversa inteira. O chamado chega por quatro caminhos:'))
    s += lista([
        '<b>Portal do cliente</b>: aba <b>Atendimento</b> » Abrir chamado (ou "Falar sobre esta carga" no detalhe da carga). '
        'O CT-e citado só é ligado se for do cliente.',
        '<b>E-mail</b>: em Manutenção » Leitura automática de e-mail, cadastre a caixa do SAC com "Chamados do SAC". Cada '
        'e-mail novo abre um chamado (o assunto é adivinhado pelo texto: "não chegou" é atraso, "amassada" é avaria...). '
        'A resposta com [SAC protocolo] no assunto entra no mesmo chamado, sem o texto citado, desde que venha do e-mail de '
        'contato do chamado (de outro endereço vira chamado novo).',
        '<b>WhatsApp</b>: no painel da Twilio, em "A message comes in", ponha o endereço público da empresa seguido de '
        '/api/sac/whatsapp. A mensagem abre um chamado e o cliente recebe o protocolo na hora; as próximas mensagens do '
        'mesmo número entram no chamado aberto. O sistema confere a assinatura da Twilio.',
        '<b>Telefone</b>: <b>+ Chamado</b> » Telefone. Com o nº do CT-e ou da NF, o cliente vem sozinho.',
    ])
    s += aviso('nota', 'Por e-mail e WhatsApp qualquer pessoa escreve: o CT-e citado só é ligado ao chamado quando quem '
                       'escreveu é parte dele (remetente, destinatário, tomador...). Senão o número fica anotado ("citou: 1234") '
                       'e a equipe confere antes de ligar.')
    s += passos([
        'A fila abre em <b>Em aberto</b>; os filtros <b>Meus</b>, <b>Sem responsável</b>, <b>Fora do prazo</b>, '
        '<b>Aguardando o cliente</b> e <b>Encerrados</b> mostram a contagem. Busque por protocolo, cliente, e-mail ou nº do CT-e/NF.',
        'Clique no chamado: à esquerda a conversa, à direita situação, prioridade, responsável, assunto e o CT-e (com a '
        'previsão, a entrega e a última ocorrência).',
        '<b>Responder</b>: o cliente recebe por e-mail (e pelo WhatsApp, se veio de lá) e vê no portal; o chamado fica '
        '"Aguardando o cliente". <b>Responder e resolver</b> encerra. <b>Nota interna</b> só a equipe vê.',
        'Quando o cliente escreve de novo, o chamado volta para "Em andamento" (ou reabre, se estava resolvido) e o prazo de '
        'resposta recomeça.',
        'No fim, o cliente avalia o atendimento no portal (1 a 5 estrelas e comentário).',
    ])
    s += tabela(['Prioridade', '1ª resposta', 'Solução'], [
        ['Urgente', '1 h', '4 h'], ['Alta (atraso, avaria, reclamação)', '4 h', '24 h'],
        ['Normal', '8 h', '48 h'], ['Baixa', '24 h', '120 h'],
    ], [220, 110, 110])
    s.append(P('Os prazos acima são o padrão, em horas corridas, e mudam em <b>Prazos e avisos</b>, junto com o e-mail '
               'de resposta (o "responder para" dos avisos, que deve ser a caixa do SAC), o e-mail da equipe que recebe '
               'cada chamado novo e se o cliente é avisado por e-mail e WhatsApp. Mudar a prioridade de um chamado recalcula '
               'os prazos. No alto da tela: chamados em aberto, tempo médio da 1ª resposta, % resolvidos no prazo, nota média '
               'e os assuntos mais pedidos. A tela <b>Hoje</b> avisa os chamados fora do prazo e os sem responsável.'))

    # 40
    s += h1('40. Frota: abastecimento, manutenção, documentos, pneus e jornada')
    s += lista([
        '<b>Abastecimentos</b>: km, combustível, litros, valor, posto (o nome entra pelo CNPJ) e tanque cheio. O consumo '
        'é medido de tanque cheio a tanque cheio. O km aceita "123.456" (milhar) ou "123,5" (decimal).',
        '<b>Pagamento</b>: à vista (conta já paga — só para quem vê o financeiro), a prazo, pago pelo motorista (vai para '
        'o acerto) ou já lançado.',
        '<b>Manutenções</b>: agendada, na oficina, concluída. Ao concluir, o custo vai para Contas a pagar e o plano '
        'preventivo recomeça. Ao excluir, o plano volta ao km da última manutenção com km.',
        '<b>Plano preventivo</b> por km e/ou tempo, com aviso antes. <b>Custos e alertas</b>: custo por km de cada veículo.',
    ])
    s += aviso('importante', 'Uma conta de frota já paga não é desfeita se o pagamento foi conciliado com o extrato do '
                             'banco, ou se tiver mais de um pagamento: estorne no Caixa e bancos antes.')
    s += h2('Documentos com vencimento (230)')
    s += lista([
        'Cada veículo e motorista mostra os documentos com a validade: do veículo, CRLV/licenciamento, RNTRC, aferição '
        'do tacógrafo, seguro, CIV/CIPP, AET e vistoria; do motorista, CNH, exame toxicológico, MOPP, exame médico e cursos.',
        'Clique no documento para informar número, emissão, validade e com quantos dias de antecedência avisar (padrão 30). '
        'Os obrigatórios que faltam aparecem tracejados ("não cadastrado").',
        'Vencido fica vermelho, vencendo fica amarelo. A tela Hoje avisa os dois.',
        'Documento vencido do veículo ou do motorista (CRLV, RNTRC, tacógrafo, CIV, CNH, toxicológico, MOPP) '
        '<b>barra a transmissão do MDF-e</b> e aparece em vermelho no romaneio.',
        'A CNH continua no cadastro do motorista: atualizar aqui atualiza lá.',
    ])
    s += h2('Pneus (240)')
    s += passos([
        '<b>＋ Pneu</b>: número de fogo (a marcação na lateral), marca, medida, DOT, valor e sulco. O pneu entra no estoque.',
        'Escolha o veículo e o número de eixos: aparece o mapa com as posições (1º eixo simples, os outros duplos: '
        'esquerdo externo/interno, direito interno/externo, e os estepes).',
        'Clique numa posição vazia para <b>montar</b> um pneu do estoque, com o km do veículo.',
        'Clique num pneu montado para <b>rodízio</b> (se a posição de destino tiver pneu, os dois trocam), <b>medir o sulco</b>, '
        '<b>desmontar</b>, mandar para a <b>recapagem</b> ou para a <b>sucata</b> (com o motivo).',
        'Na volta da recapagem, informe o valor (e o vencimento, se quiser gerar a conta a pagar): o pneu ganha mais uma vida.',
    ])
    s += lista([
        'Os km de cada pneu somam o que ele rodou em cada montagem; o custo é compra + recapagens; a lista mostra o R$/km.',
        'Sulco até 3 mm fica amarelo (programe a troca); abaixo de 1,6 mm, vermelho (limite legal). A tela Hoje avisa os montados com sulco baixo.',
        '<b>Histórico</b> mostra cada movimento: onde estava, km, sulco, valor e quem lançou.',
    ])
    s += h2('Jornada do motorista (250)')
    s.append(P('Pela Lei 13.103/2015: jornada de 8h com até 2h extras, no máximo 5h30 dirigindo sem 30 minutos de '
               'descanso (pode ser fracionado), 1h de refeição em jornada acima de 6h e 11h de descanso entre jornadas. '
               'O tempo de espera (carga, descarga, fiscalização) não conta como jornada.'))
    s += lista([
        '<b>No app do motorista</b> (o mesmo do romaneio): o cartão de jornada mostra o que ele está fazendo e os tempos, '
        'e tem os botões Dirigindo, Carga/descarga, Esperando, Pausa, Refeição e Encerrar jornada. Cada marcação '
        'guarda a hora do servidor e a localização.',
        'O app avisa quando falta menos de 30 minutos para as 5h30 dirigindo.',
        'Em cada entrega, o botão <b>Cheguei</b> marca a hora da chegada no cliente: a espera acima da franquia vira estadia '
        'a cobrar (Faturamento » Serviços extras).',
        '<b>No sistema</b> (Frota › Jornada): a lista do período com direção, trabalho, espera, refeição, jornada, horas '
        'extras e os alertas. <b>Ver</b> mostra cada marcação; dá para incluir ou apagar uma marcação (fica o nome de '
        'quem ajustou e o motivo).',
        '<b>Lançar marcação</b>: para quem não usa o app (o escritório lança a jornada do dia).',
        '<b>Espelho do mês</b>: escolha o motorista no filtro; sai o espelho para imprimir e assinar.',
        'A tela Hoje avisa as jornadas abertas com alerta (inclusive jornada esquecida aberta).',
    ])
    s += aviso('nota', 'A identificação do motorista no app é pelo CPF informado no romaneio (campo Documento). Sem o CPF, '
                       'vale o nome; use o CPF para o espelho juntar todas as jornadas dele.')
    return s


# ======================================================================
# Parte 5 — Financeiro e gestão
# ======================================================================
def parte_financeiro(g):
    P, h1, h2, h3, lista, passos, aviso, tabela, codigo, parte = _g(g)
    s = []
    s += parte('Parte 5 — Financeiro e gestão',
               'Faturamento, boleto, cobrança, caixa e bancos, contas a pagar, comissões, centros de custo, margem e contabilidade.')

    # 41
    s += h1('40-A. Pessoas: funcionários e férias')
    s.append(P('Menu Gestão, <b>Pessoas (RH)</b>: Painel de férias (Ctrl+K 270), Programação de férias (271) e Funcionários (272). Vê o '
               'módulo o administrador, quem gerencia usuários ou quem tem a tela "Pessoas: funcionários e férias" na grade de acesso.'))
    s += h2('Funcionários (272)')
    s.append(P('Cadastre cada funcionário com a <b>data de admissão</b> (é dela que saem os períodos de férias), o cargo, o departamento, a '
               'unidade, o e-mail e o gestor. Com a data de desligamento, ele sai das listas.'))
    s.append(P('<b>Férias (situação atual)</b>, no fim do cadastro: <b>Vencimento das férias</b> (o fim do período aquisitivo em aberto, a '
               'véspera do aniversário da admissão), <b>Conceder até</b> (até quando as férias desse período podem ser dadas; preenche '
               'sozinho um ano depois do vencimento), <b>Dias gozados</b> desse período e <b>Dias restantes</b> (30 menos os gozados, '
               'calculado). Vêm calculados pela admissão; ajuste quando o funcionário já tirou férias antes do sistema: o período do '
               'vencimento informado fica com os dias gozados (contando também as férias já registradas no sistema, sem somar duas '
               'vezes) e os períodos anteriores contam como gozados. Um vencimento que não seja a véspera do aniversário da admissão (até '
               '45 dias de folga) é recusado com os vencimentos certos. Esses números passam a valer no painel, nos avisos e na '
               'programação (o saldo do período). A lista de funcionários mostra as quatro colunas; o Conceder até fica vermelho quando as '
               'férias estão vencidas e amarelo quando estão vencendo.'))
    s.append(P('<b>Formulário de férias</b> (botão no alto da lista, com a escolha do departamento ou todos os ativos, ou o <b>Formulário</b> de '
               'cada funcionário): abre a <b>Solicitação de férias</b> para imprimir ou salvar em PDF (no destino da impressão, "Salvar como '
               'PDF"), uma página por funcionário. Vem preenchida com o nome, CPF, matrícula, cargo, departamento, admissão, gestor, o período '
               'aquisitivo, o vencimento, o conceder até, os dias gozados e os restantes (e as férias já programadas). O funcionário escreve o '
               'início e os dias de até 3 períodos, marca se quer vender dias (abono, até 10) e adiantar a 1a parcela do 13o; embaixo, as '
               'regras da CLT, observações e as assinaturas do funcionário, do gestor (de acordo) e do RH. Com o formulário de volta, o RH '
               'lança as datas em Programação de férias.'))
    s += h2('Painel de férias (270)')
    s += lista([
        'Cartões: de férias hoje, quem entra e quem volta nos próximos dias, aviso de férias a entregar, férias vencidas e vencendo.',
        'Listas de quem está saindo, voltando, de férias agora e os avisos a entregar (com o link para imprimir).',
        'A tabela mostra cada funcionário com o período pendente mais antigo, o saldo, a data limite para programar (fim do período '
        'concessivo) e a situação: <b>Vencidas</b> (passou do limite: pagamento em dobro), <b>Vencendo</b> (até 90 dias do limite), '
        '<b>A programar</b>, <b>Programadas</b>, <b>Em aquisição</b> ou <b>Gozadas</b>.',
        '<b>Avisos por e-mail</b>: os e-mails do RH e dos gestores, com quantos dias de antecedência avisar, e o e-mail diário (7h20), que '
        'só sai nos dias com algo a avisar. Os mesmos avisos aparecem na tela Hoje (área Pessoas) e no sino.',
    ])
    s += h2('Programação de férias (271)')
    s += lista([
        '<b>Programar férias</b>: funcionário, período aquisitivo (vem o mais antigo com saldo), início, dias, abono (dias vendidos) e se '
        'adianta o 13º. A prévia mostra o fim, o retorno, a data limite do pagamento e a do aviso.',
        'O sistema segue a CLT: cada período com pelo menos 5 dias; até 3 períodos, um deles com 14 ou mais; abono de até 10 dias; sem '
        'passar do saldo nem cair em cima de outras férias do funcionário. E avisa (sem bloquear): início na sexta, no sábado ou nos 2 dias '
        'antes de feriado; férias fora do período concessivo (pagamento em dobro); menos de 30 dias para o aviso; outras pessoas do '
        'mesmo departamento de férias nas mesmas datas.',
        'O calendário mostra os próximos 12 meses, uma linha por funcionário, com as férias coloridas pela situação (programada, '
        'aprovada, em férias, concluída) e a linha de hoje. Dá para filtrar pelo departamento.',
        'Na lista: <b>Aviso</b> imprime o aviso de férias (art. 135 da CLT) para o funcionário assinar; <b>Entregue</b> registra a data do '
        'aviso; <b>Aprovar</b>, <b>Editar</b> e <b>Cancelar</b> (os dias voltam para o saldo).',
    ])

    s += h1('41. Faturamento e contas a receber')
    s.append(P('A mesma tela atende a duas áreas do menu: <b>Faturamento</b> (Faturas, A faturar e Serviços extras) e '
               '<b>Financeiro » Contas a receber</b> (Contas a receber, Boletos, Régua de cobrança e a configuração da cobrança por PIX e banco). '
               'Aberta por uma delas, mostra só as abas e o título daquela área.'))
    s += passos([
        '<b>Cobrança (PIX e banco)</b>: chave PIX, dados bancários, prazo de vencimento e instruções.',
        '<b>A faturar</b>: os CT-e e NFS-e autorizados sem fatura, por cliente. Gere a fatura dos marcados ou "Faturar tudo".',
        '<b>Faturas</b>: imprimir, enviar por e-mail (com o QR Code PIX e o boleto), prorrogar, dar baixa (parcial, em '
        'várias vezes; o que passa do saldo entra como juros), estornar e cancelar.',
        '<b>Contas a receber</b>: a receber, vencido, vence em 7 dias, recebido no mês e os que mais devem.',
    ])
    s += aviso('nota', 'Dois cliques na baixa, ou a baixa manual junto com o retorno do banco ou a conciliação, não '
                       'geram dois recebimentos: a fatura fica travada enquanto um recebimento é gravado.')
    s += h2('Serviços extras: reentrega, devolução, estadia, armazenagem e descarga (104)')
    s.append(P('Em <b>Faturamento » Serviços extras</b> a transportadora cobra o que vai além do frete. Primeiro, em '
               '<b>Preços</b>, defina o padrão da empresa e, se quiser, o preço de cada cliente (quem paga o frete).'))
    s += tabela(['Serviço', 'Como cobra (exemplo)', 'Documento'], [
        ['Reentrega', '% do frete (50%) ou valor fixo, com mínimo', 'CT-e complementar'],
        ['Devolução', '% do frete (100%) ou valor fixo', 'CT-e complementar'],
        ['Estadia', 'R$ por hora depois da franquia (R$ 80/h depois de 5h)', 'CT-e complementar'],
        ['Armazenagem', 'R$ por dia ou % da mercadoria por dia, depois da franquia', 'NFS-e'],
        ['Descarga / ajudante', 'valor fixo ou % do frete', 'CT-e complementar'],
    ], [0.24, 0.5, 0.26])
    s += lista([
        '<b>Sozinho</b>: a ocorrência de entrega não feita por motivo do cliente (fechado, ausente, horário, reentrega '
        'pedida, balanço, endereço, mudou) cria a <b>reentrega</b> a cobrar; "Devolvido ao remetente" cria a '
        '<b>devolução</b>; no app do motorista, o botão <b>Cheguei</b> marca a hora da chegada e, na baixa, a espera acima da '
        'franquia vira <b>estadia</b>. Falha da transportadora (avaria, veículo quebrado) não gera cobrança.',
        '<b>À mão</b>: Lançar serviço, com o número do CT-e, o serviço, as horas/dias e o valor (vazio = pelo preço).',
        '<b>Para aprovar</b>: confira, ajuste o valor ou as horas (Ajustar) e aprove; ou cancele com o motivo (cortesia, '
        'falha nossa). Cobrança com valor zero não é aprovada.',
        '<b>Aprovadas</b>: marque e clique em <b>Gerar CT-e complementar / NFS-e</b>. Sai um CT-e complementar por CT-e, '
        'com um componente por serviço e o ICMS na mesma alíquota do original, e uma NFS-e para a armazenagem, como '
        'rascunho. Confira, transmita e fature como os outros documentos.',
        'Se o documento for excluído, cancelado ou rejeitado, <b>Reabrir</b> volta a cobrança para "Aprovada".',
        'A tela Hoje avisa as cobranças para aprovar e as aprovadas sem documento.',
    ])
    s.append(P('<b>Nota de débito</b>: a cobrança de paletes não devolvidos (Paletes, capítulo 35) sai como nota de débito, '
               'que não é nota fiscal (é ressarcimento, não serviço). Ela aparece em <b>A faturar</b> junto com os CT-e do '
               'cliente e entra na fatura, no boleto e no PIX como os outros documentos. Na contabilidade vai para "Outras '
               'receitas". Para cancelar uma nota já faturada, cancele antes a fatura.'))
    s += h2('PIX com baixa automática (API Pix do banco)')
    s.append(P('Em <b>Cobrança (PIX e banco) » PIX com baixa automática</b>, ligue a cobrança pela API Pix do banco. A API é '
               'o padrão do Banco Central, igual em todos os bancos: no portal do desenvolvedor do seu banco pegue a URL da '
               'API, a URL do token, o client_id, o client_secret, o certificado (.pfx/.p12) e, se o banco pedir, um '
               'parâmetro extra (ex.: gw-dev-app-key). "Testar conexão" confere se o banco aceitou as credenciais.'))
    s += lista([
        'Cada fatura sai com um PIX <b>dinâmico</b> (cobrança registrada no banco) no QR Code e no copia e cola da fatura, do '
        'e-mail, da régua e do portal: com vencimento (multa e juros) ou imediata. Cliente sem CPF/CNPJ válido vai como imediata.',
        'Mudou o saldo (pagamento parcial, desconto) ou o vencimento: a cobrança antiga sai do banco e outra é criada.',
        '<b>Baixa sozinha</b>: o sistema confere os PIX recebidos a cada 5 minutos ("Conferir PIX recebidos agora" força). '
        'Com o sistema publicado em HTTPS, cadastre no banco o webhook /api/pix/webhook para a baixa sair na hora; o aviso '
        'do banco só dispara a conferência, e o valor é o que o banco confirma.',
        'Cada PIX dá baixa uma vez só. PIX de fatura já paga ou cancelada fica marcado na fatura para devolução ou crédito.',
        'Se o banco não responder, a fatura sai com o PIX estático, como antes.',
        'O <b>Simulador</b> faz o fluxo sem banco: na fatura, "Simular pagamento do PIX" (administrador) mostra a baixa automática.',
    ])

    # 42
    s += h1('42. Boleto registrado (CNAB 240)')
    s.append(P('Bancos: Banco do Brasil, Itaú, Bradesco, Santander, Caixa e Sicoob. Peça ao banco a cobrança registrada com '
               'arquivo CNAB 240, preencha o contrato em <b>Boletos » Configuração</b> e faça a homologação.'))
    s += passos([
        'Na fatura, <b>Gerar boleto</b>: sai na fatura impressa e no e-mail, ao lado do PIX.',
        '<b>Remessa</b>: gere o arquivo e envie pelo internet banking (leva os boletos novos e os pedidos de baixa).',
        '<b>Retorno</b>: todo dia, importe o arquivo do banco. Os pagos dão baixa sozinhos na fatura, na conta do banco '
        'do boleto, com a tarifa lançada. Reimportar o mesmo arquivo não baixa duas vezes.',
    ])
    s += aviso('nota', 'Fatura recebida por outro meio (PIX, depósito, conciliação) gera o pedido de baixa do boleto na '
                       'próxima remessa. Fatura com pagamento parcial não manda o boleto antigo (de valor maior) nos lembretes.')

    # 43
    s += h1('43. Régua de cobrança')
    s.append(P('Em <b>Faturamento » Régua de cobrança</b> (103): manda lembretes das faturas em aberto, uma vez por dia a '
               'partir da hora escolhida, por e-mail e/ou WhatsApp. As etapas (padrão: 3 dias antes, no dia, 3 e 10 dias '
               'depois) têm mensagem editável com {cliente} {fatura} {valor} {vencimento} {quando} {dias} {empresa} {contato}.'))
    s += lista([
        'Cada etapa vai uma vez por fatura e canal; a régua para quando a fatura é paga.',
        'Envio com erro tenta de novo no mesmo dia (até 2 vezes, de 2 em 2 horas) e no dia seguinte.',
        '<b>Exceções</b>: cliente pausado, contato de cobrança próprio e <b>pagamento prometido</b> (pausa a fatura até '
        'uma data, no máximo 90 dias; só quem vê o financeiro).',
    ])

    # 44
    s += h1('44. Caixa e bancos')
    s += lista([
        '<b>Contas e saldos</b> (150): cada conta bancária e o caixa, a partir do saldo de um dia.',
        '<b>Conciliação</b> (151/153): importe o extrato OFX. O que bate é conciliado sozinho; o resto vem com sugestão '
        '(baixar a fatura, pagar a conta, lançar tarifa ou rendimento). Ao baixar uma fatura pela conciliação, o boleto '
        'dela é baixado no banco na próxima remessa.',
        '<b>Lançamentos avulsos e transferências</b>, <b>movimentação</b> com saldo dia a dia e <b>fluxo de caixa</b> '
        '(152) de 30/60/90 dias, que avisa a semana em que o saldo fica negativo.',
    ])

    # 45
    s += h1('45. Contas a pagar e acerto de viagem')
    s += lista([
        '<b>Contas a pagar</b> (110): qualquer saída, em parcelas, com centro de custo. Pagar total ou parcial; o '
        'pagamento pode ser estornado. Ao editar uma conta, o centro de custo só muda se você mexer nele.',
        '<b>Fornecedor, departamento e condição</b>: escolha o fornecedor do cadastro (seção 23, Cadastros básicos) e o CNPJ, '
        'a categoria e a condição de pagamento entram sozinhos. Com uma condição (ex.: 30/60/90 dias), as parcelas vencem '
        'nos dias dela contados da competência, e o valor informado é o total.',
        '<b>Competência</b>: o dia da despesa (data da nota ou do serviço), que define o mês em que ela entra na '
        'contabilidade. Vem com o dia de hoje; corrija quando a nota for de outro mês. Compra parcelada fica toda no mês '
        'da compra; conta que se repete ("o valor é de cada parcela", ex.: aluguel) vai um mês para cada parcela. '
        'Abastecimento e manutenção usam a data do registro; comissão, o último dia do período fechado.',
        '<b>Acerto de viagem</b> (120): motorista próprio (adiantamento e despesas) ou terceiro/agregado (frete, '
        'adiantamento, CIOT, vale-pedágio; retenções do TAC calculadas). Gera as contas a pagar e o demonstrativo para assinar.',
    ])
    s += h2('CIOT e vale-pedágio pelo provedor (pagamento eletrônico de frete)')
    s.append(P('Contratar terceiro (TAC ou agregado) exige o CIOT, gerado por um provedor habilitado pela ANTT (Pamcard, '
               'Repom, e-Frete, Target), e o vale-pedágio pago pela empresa fora do frete. Em <b>Acerto de viagem » '
               '⚙ CIOT e vale-pedágio</b> (administrador) escolha o provedor, o ambiente (homologação ou produção), as '
               'credenciais, a fornecedora do vale-pedágio, os eixos padrão e a forma de pagamento ao contratado.'))
    s += lista([
        'No acerto com terceiro, o quadro <b>CIOT e vale-pedágio</b> mostra o contratado, o RNTRC, o motorista, a placa e os '
        'valores; rota e peso vêm do MDF-e do acerto (sem MDF-e, informe origem e destino).',
        '<b>Declarar CIOT</b>: o sistema confere o que a ANTT exige (CNPJ e RNTRC da empresa, CPF/CNPJ e RNTRC do contratado, '
        'CPF do motorista, placa, rota, frete e peso) e lista tudo o que falta de uma vez. O CIOT vai para o acerto e para o MDF-e '
        'ainda não transmitido.',
        '<b>Comprar vale-pedágio</b>: pelo valor informado ou calculado pelo provedor pela rota e pelos eixos; número da compra, '
        'valor e fornecedora vão para o acerto e para o MDF-e, e o valor vira <b>conta a pagar</b> para a fornecedora '
        '(categoria Pedágio, ligada ao acerto). Fechar e reabrir o acerto não mexem nela; cancelar o CIOT cancela a conta se '
        'ainda não foi paga (paga, a tela avisa para conferir o estorno com o provedor). O demonstrativo do período não conta '
        'o pedágio duas vezes: ele já está no custo da viagem.',
        '<b>Fechar o acerto</b> encerra a operação no provedor com o valor final (frete ± acréscimos e descontos) e o peso. Se o '
        'provedor falhar, o acerto fecha e a tela avisa para usar "Encerrar agora".',
        '<b>Cancelar CIOT</b>: até 24 horas depois da declaração, com motivo; tira o CIOT e o vale-pedágio do acerto e do MDF-e. '
        'Acerto com CIOT aberto não pode ser cancelado antes do CIOT.',
    ])
    s += aviso('importante', 'Pamcard, Repom, e-Frete e Target só liberam a API (manual, endereço e credenciais de homologação) '
                             'com o contrato. Até lá o provedor escolhido avisa que a integração aguarda o contrato e nada é '
                             'enviado. O <b>Simulador</b> faz o fluxo inteiro sem valor legal, para treinar a equipe.')
    s += h2('Piso mínimo de frete da ANTT')
    s.append(P('A Lei 13.703/2018 proíbe contratar o frete abaixo do piso mínimo da ANTT, e a multa é de quem contrata. O piso '
               'de uma viagem é <b>distância (km) x CCD + CC</b>: CCD é o custo de deslocamento (R$ por km) e CC o custo de carga e '
               'descarga (R$ por viagem). Os dois dependem da tabela (A lotação; B só o veículo automotor; C e D as mesmas de alto '
               'desempenho), do tipo de carga (12 tipos, de granel sólido a carga perigosa) e do número de eixos (2 a 9). No retorno '
               'vazio, soma-se fator x km da volta x CCD (fator 0,92, ajustável).'))
    s.append(P('A ANTT muda os coeficientes por resolução (todo ano e quando o diesel varia além do gatilho). Por isso o sistema '
               '<b>não traz os números prontos</b>: eles são cadastrados com a resolução e a vigência.'))
    s += passos([
        'Em <b>Acerto de viagem</b> (ou em Cadastros &gt; Tabelas de Preço), clique em <b>Piso ANTT</b> e abra <b>Coeficientes</b>.',
        'Baixe a <b>Planilha modelo</b> (todas as combinações de tabela, tipo de carga e eixos), preencha o CCD e o CC com os '
        'valores da resolução em vigor (ou da calculadora oficial da ANTT) e use <b>Importar planilha</b>. Também dá para '
        '<b>Colar do Excel</b> (colunas Tabela, Tipo de carga, Eixos, CCD, CC) ou digitar direto na grade.',
        'Confira a grade, informe a <b>resolução</b> e a <b>vigência</b> e clique em <b>Gravar coeficientes</b>. Cada gravação '
        'fica no <b>Histórico</b> (quem, quando, resolução e quantos coeficientes).',
    ])
    s += lista([
        '<b>Calculadora</b>: tabela, tipo de carga, eixos e distância dão o piso na hora, com a conta explicada. O botão da régua '
        'calcula a distância pela rota entre a origem e o destino (Cidade/UF), pelo serviço de mapas da roteirização; sem '
        'internet, é uma estimativa. Confira com a rota real.',
        'No <b>acerto com terceiro</b>, o quadro <b>Piso mínimo da ANTT</b> mostra o piso e avisa em vermelho se o frete '
        'contratado está abaixo. Ao salvar, o piso e os coeficientes do dia ficam gravados no acerto (mudar os coeficientes '
        'depois não altera acertos antigos). O detalhe do acerto mostra o piso e a situação.',
        'Com "Não declarar CIOT com frete abaixo do piso" marcado (padrão), o <b>Declarar CIOT</b> recusa o acerto abaixo do '
        'piso até o frete ser ajustado. A origem e o destino do piso também preenchem a rota do CIOT quando não há MDF-e.',
        'O vale-pedágio é pago à parte e não entra no piso. Sem coeficiente cadastrado para a combinação, o piso não é conferido.',
    ])
    s += aviso('importante', 'Mantenha os coeficientes em dia: quando a ANTT publicar uma resolução nova, grave os valores novos '
                             'com a resolução e a vigência. Gravar os coeficientes exige "Gerenciar tabelas de preço".')

    # 46
    s += h1('46. Comissão de vendedores')
    s += lista([
        '<b>Vendedores</b> (125): percentual e base — sobre o <b>recebido</b> (fatura quitada) ou o <b>faturado</b> (CT-e autorizado).',
        '<b>Carteira</b>: liga cada cliente a um vendedor, com percentual próprio se quiser.',
        '<b>Fechamento</b>: vira conta a pagar (centro Comercial). Cada documento é comissionado uma vez por ciclo.',
        '<b>Estornos</b>: CT-e cancelado ou substituído, e, na base recebido, fatura cujo recebimento foi estornado. Se '
        'for paga de novo, a comissão volta no fechamento seguinte. O desconto dado na fatura reduz a base.',
        'Não dá para cancelar um fechamento que já tem estorno ou nova comissão em outro mais novo: cancele o mais novo antes.',
    ])

    # 47
    s += h1('47. Centros de custo')
    s.append(P('Em <b>Financeiro » Relatórios » Centros de custo</b> (302): filial, veículo, rota, comercial, administrativo e outro. O botão '
               '<b>Criar automático</b> cria um por filial e por veículo. Abastecimento, manutenção e acerto pegam o '
               'centro do veículo. O <b>resultado por centro</b> mostra receita, despesas e o detalhe por categoria.'))

    # 48
    s += h1('48. Painel gerencial e margem por CT-e')
    s += lista([
        '<b>Painel</b> (300): faturamento, CT-e, peso, frete/kg, ticket médio, entregas no prazo e a receber, comparado ao '
        'período anterior; clientes e rotas; resultado por viagem (MDF-e).',
        '<b>Margem</b> (301): receita menos ICMS/ISS, outros impostos, seguro, comissão, custo da viagem e frota própria. '
        'Por cliente, por documento e o demonstrativo do período (até 1 ano por consulta).',
        'Avisos: documentos sem custo, combustível em dobro, custos sem CT-e no período e <b>seguro em dobro</b> (seguro '
        'pelo % da configuração e também contas "Seguro" no período).',
    ])

    # 49
    s += h1('49. Fiscal e contabilidade')
    s += lista([
        '<b>Livro de saídas</b> (140): CT-e com CFOP, CST, alíquota, base e ICMS; NFS-e com ISS pela competência. Só '
        'entram os documentos do ambiente em uso (produção, ou demonstração no modo demonstração).',
        '<b>Ajustes de meses anteriores</b>: CT-e de um mês já fechado cancelado ou substituído agora aparece como ajuste '
        'no mês do cancelamento, com o estorno do ICMS; os eventos vão no pacote.',
        '<b>ICMS devido a outra UF</b> (OUTRAUF) fica fora da base e do débito próprios (é recolhido por GNRE). No '
        'Simples, o ISS não retido não é lançado.',
        '<b>Lançamentos contábeis</b>: receita, impostos, recebimentos (juros à parte), descontos concedidos, contas a '
        'pagar e o adiantamento do acerto.',
        '<b>Regime de competência</b>: receita e impostos na emissão do CT-e/NFS-e; despesa no mês da <b>competência</b> '
        'da conta a pagar (não no dia em que foi cadastrada); o pagamento baixa o fornecedor. Conta cancelada depois '
        'do mês fechado continua no mês dela e sai como estorno no mês do cancelamento.',
        '<b>Regime de caixa</b>: só o que passa pelo caixa. A receita entra no recebimento da fatura (dividida entre '
        'CT-e e NFS-e na proporção dos documentos da fatura), a despesa no pagamento. Emissão, estornos de documentos e '
        'descontos não geram lançamento; ICMS e ISS entram quando pagos (conta a pagar, categoria Impostos). A tela e o '
        'LEIA-ME mostram a receita recebida no período. O livro de saídas é o mesmo nos dois regimes.',
        '<b>Pacote do contador</b> (141): XML de CT-e, MDF-e e NFS-e, livro, lançamentos e LEIA-ME, por download ou '
        'e-mail; o envio automático manda o mês anterior no dia escolhido (o envio à mão do mês inteiro conta).',
    ])
    s.append(P('<b>Notas de entrada e apuração</b> (142): as compras da transportadora (diesel, ARLA, peças, pneus) e '
               'os CT-e de agregados e redespacho em que a empresa é a tomadora.'))
    s += passos([
        '<b>Importar XML (NF-e / CT-e)</b>: escolha um ou vários arquivos. O sistema confere se a nota é para a sua '
        'empresa e se já não foi lançada, e mostra fornecedor, itens, ICMS e as duplicatas.',
        'Confira a <b>data de entrada</b>, a <b>categoria</b> (sugerida pelo NCM: combustível, pneus, manutenção; CT-e '
        'vira frete de terceiro) e o <b>crédito de ICMS</b> sugerido.',
        'Deixe marcado <b>Gerar conta(s) a pagar</b>: sai uma conta por duplicata da nota (sem duplicatas, informe o '
        'vencimento e as parcelas), com a competência na data de entrada.',
        'Clique em <b>Lançar</b>. Nota em papel ou sem XML: <b>Nota sem XML</b>, com fornecedor, número, valor, CFOP e '
        'ICMS digitados.',
    ])
    s += lista([
        '<b>Crédito de ICMS</b> (em Contador e plano de contas): <b>pelas notas</b> (sugere o ICMS dos combustíveis, '
        'lubrificantes e do CT-e tomado; peças e pneus de uso e consumo ficam sem crédito), <b>crédito presumido</b> de '
        '20% do ICMS das saídas (Convênio ICMS 106/96) ou <b>sem crédito</b> (Simples Nacional).',
        '<b>Apuração</b>: débitos das saídas menos os créditos e o saldo credor dos meses anteriores = ICMS a recolher '
        '(ou saldo credor para o mês seguinte). Saldo de antes da primeira nota lançada: informe em Contador e plano '
        'de contas.',
        '<b>Livro de entradas</b> por nota e CFOP de entrada (sugerido: 1653/2653 combustível, 1556/2556 uso e consumo, '
        '1351/2351 frete contratado), para imprimir e em planilha.',
        'Os lançamentos contábeis trazem o crédito (ICMS a recuperar contra a despesa) e a compensação no fim do mês; '
        'o pacote do contador leva os XML de entrada (pasta Entradas) e o livro de entradas.',
        '<b>Cancelar</b> uma nota lançada errada cancela junto as contas a pagar em aberto dela (com pagamento, estorne '
        'antes). Depois dá para lançar o XML de novo.',
    ])
    s.append(P('<b>NF-e contra o CNPJ</b> (143): o sistema busca na SEFAZ (Ambiente Nacional), com o mesmo certificado do '
               'CT-e, todas as NF-e emitidas para a sua empresa, sem pedir o XML ao fornecedor.'))
    s += passos([
        'Clique em <b>Buscar na SEFAZ agora</b> (ou marque <b>Buscar sozinho</b>, a cada hora). O administrador pode escolher '
        '<b>Começar a partir do NSU</b> (a próxima busca traz o que vem depois desse número; 0 = tudo o que a SEFAZ ainda guarda). Primeiro chega o '
        '<b>resumo</b> de cada nota: fornecedor, valor e situação.',
        'Dê <b>Ciência</b> na nota (ou marque <b>Dar ciência automaticamente</b>): com a ciência, a SEFAZ libera o XML '
        'completo. Se ele não vier na hora, use <b>Baixar XML</b> mais tarde.',
        'Clique em <b>Lançar</b>: abre o mesmo lançamento das Notas de entrada (categoria, crédito, contas a pagar).',
        'Faça a <b>manifestação final</b>: Confirmar a operação, Desconhecer (não comprou) ou Operação não realizada '
        '(com justificativa). É definitiva na SEFAZ; o prazo costuma ser de 180 dias da emissão.',
    ])
    s += lista([
        'Filtros: <b>Para lançar</b>, <b>Sem manifestação final</b>, <b>Já lançadas</b>, <b>Carga sem CT-e</b>, <b>Como '
        'transportador</b> (notas em que a sua empresa aparece como transportadora: chegam completas e não pedem '
        'manifestação) e Todas.',
        '<b>Emitir CT-e</b> na nota em que a sua empresa é a transportadora: monta o rascunho do CT-e (remetente, '
        'destinatário, carga e o frete pela tabela), como as NF-e que chegam por e-mail. Em CT-e (020), o botão <b>NF-e '
        'da SEFAZ</b> mostra todas essas notas para gerar os rascunhos de uma vez. Marcando <b>NF-e em que somos a '
        'transportadora vira rascunho de CT-e sozinha</b>, a busca automática já gera os rascunhos. Nota de outra '
        'transportadora ou sem frete fica com o motivo e não é tentada de novo.',
        'NF-e cancelada pelo emitente fica marcada como cancelada. Nota que não é compra pode ser <b>ignorada</b> (sai '
        'das pendências).',
        'A SEFAZ só aceita nova consulta 1 hora depois de responder que não há nada novo; a tela mostra o horário '
        'liberado. No modo demonstração aparecem três notas de exemplo.',
        'A tela Hoje avisa as NF-e de compra prontas para lançar e as que estão sem manifestação.',
    ])
    s += aviso('importante', 'O SPED não é gerado aqui: o contador importa os XML do pacote (saídas e as entradas lançadas). '
                             'A apuração da tela é uma prévia para conferência; o crédito de cada nota (em especial o '
                             'diesel com ICMS monofásico) deve ser confirmado com o contador.')
    s += aviso('dica', 'Nas planilhas (CSV) geradas pelo sistema, um texto que começa com =, +, - ou @ vira texto puro, '
                       'para o Excel não executá-lo como fórmula.')

    s += h2('GNRE: ICMS do frete devido a outra UF (144)')
    s.append(P('Quando o frete começa num estado em que a transportadora não tem inscrição estadual, o CT-e sai com o ICMS '
               'devido a outra UF (CST 90, ICMSOutraUF) e o imposto é pago por <b>GNRE</b> para a UF de início, antes de a '
               'carga sair; a guia paga acompanha o transporte. Em <b>Fiscal e contabilidade » GNRE</b>:'))
    s += passos([
        'A tela lista, por UF, os CT-e com ICMS de outra UF que ainda não têm guia (com a base, a alíquota, o ICMS e se a '
        'carga já está num romaneio ou já saiu).',
        'Marque os CT-e (um ou vários da mesma UF) e clique em <b>Dados para a guia</b>: UF favorecida, receita <b>100030 '
        '(ICMS Transporte)</b>, dados do emitente, CT-e de origem (número e chave), período de referência, vencimento e '
        'valor, cada um com botão de copiar, e o botão do Portal GNRE (www.gnre.pe.gov.br). Dá para imprimir.',
        'No portal, gere a guia (cada UF pode pedir campos extras; o portal mostra quais) e pague.',
        'Volte e clique em <b>Registrar a guia</b>: digite ou cole a <b>linha digitável</b> (ou o código de barras). O '
        'sistema confere os dígitos verificadores e o valor da guia com o ICMS dos CT-e (diferença só com confirmação: '
        'multa, juros). Anexe o PDF da guia, se quiser.',
        'A guia vira uma <b>conta a pagar</b> (categoria "ICMS de outra UF (GNRE)", fornecedor SEFAZ-UF, com a linha '
        'digitável na observação). Pague em Contas a pagar e anexe o comprovante na guia (clipe).',
    ])
    s += lista([
        '<b>UFs com inscrição</b> (engrenagem): nas UFs marcadas a empresa é inscrita e o ICMS do frete que começa lá entra '
        'na apuração mensal daquela UF, sem GNRE por CT-e. Também o prazo de vencimento da guia.',
        'O <b>romaneio</b> avisa, em vermelho, o CT-e de outra UF que vai sair sem a guia paga. A tela <b>Hoje</b> mostra os '
        'CT-e sem guia e as guias a pagar hoje ou vencidas.',
        'Na <b>contabilidade</b> (competência), a guia baixa o "ICMS devido a outra UF" lançado com o CT-e; no regime de '
        'caixa, entra como ICMS sobre o frete quando paga.',
        'Cancelar a guia (antes de pagar) cancela a conta a pagar e o CT-e volta para a lista. Guia paga de CT-e cancelado '
        'depois: peça a restituição à SEFAZ da UF (a tela avisa).',
    ])
    s += aviso('nota', 'A guia é gerada no Portal GNRE: o envio automático pelo webservice da GNRE ainda não está no '
                       'sistema (precisa de teste com o certificado e o ambiente de homologação da GNRE).')

    # 50
    s += h1('50. Tabela de frete por cliente')
    s.append(P('Em <b>Cadastros » Tabelas de Preço</b>, na tabela geral, <b>Copiar para um cliente</b> com desconto ou '
               'acréscimo em % (e se vale para todas as filiais). Na cotação, no CT-e e no prazo, vale primeiro a tabela '
               'de quem paga o frete; destino fora dela usa a tabela geral, com aviso.'))
    return s


# ======================================================================
# Parte 6 — Integrações e cadastros
# ======================================================================
def parte_integracoes(g):
    P, h1, h2, h3, lista, passos, aviso, tabela, codigo, parte = _g(g)
    s = []
    s += parte('Parte 6 — Cadastros e integrações',
               'CNPJ automático, rastreamento pelas transportadoras, API para ERP, webhooks e modelos de planilha.')

    # 51
    s += h1('51. CNPJ e CPF nos cadastros')
    s.append(P('Em todo cadastro com CNPJ (transportadora, empresa, configuração fiscal, CT-e, NFS-e, coleta, cotação, '
               'vendedor, contas a pagar, acerto, MDF-e, posto, oficina, régua, tabela de preço e licença), basta digitar '
               'o número:'))
    s += lista([
        'A <b>máscara</b> entra sozinha (00.000.000/0000-00 ou 000.000.000-00).',
        'Dígito verificador errado: o campo fica vermelho na hora.',
        'CNPJ certo: o sistema busca na Receita e preenche razão social, fantasia, IE (quando o serviço informa), '
        'logradouro, número, complemento, bairro, cidade com o código IBGE, UF, CEP, telefone e e-mail. <b>Só nos '
        'campos vazios</b>: o que já foi digitado fica. Empresa que não está ativa na Receita gera aviso.',
        '<b>CNPJ alfanumérico</b> (a partir de julho de 2026, ex.: 12.ABC.345/01DE-35) é aceito e validado; os dados vão à mão.',
    ])
    s.append(P('<b>CNPJ alfanumérico gravado como foi digitado.</b> O servidor guarda as letras (sempre em maiúsculas) '
               'em todos os cadastros: transportadora, empresa, configuração do CT-e, tomador da NFS-e, vendedor, '
               'contas a pagar, proprietário e vale-pedágio do acerto, posto e oficina da frota e cliente da tabela de '
               'preço. O dígito verificador é conferido pela regra nova da Receita (cada letra vale o seu código menos 48), '
               'que também vale para o CNPJ só de números. A busca de transportadora repetida e a NFS-e (tag CNPJ) '
               'também usam o CNPJ com letras. Como os serviços públicos de consulta ainda não trazem esse CNPJ, '
               'a tela avisa "CNPJ alfanumérico: preencha os campos à mão" em vez de dar erro.'))
    s += aviso('nota', 'A consulta é feita pelo servidor em três serviços públicos (BrasilAPI, CNPJ.ws e ReceitaWS) e '
                       'fica guardada 30 dias. Sem internet, aparece o aviso para preencher à mão.')

    # 52
    s += h1('52. Rastreamento pelas transportadoras')
    s.append(P('A Data da Entrega das notas é preenchida sozinha todo dia às 6h30 e pelo botão em Entregas previstas: pela '
               'SSW, pelos portais da <b>Andrade e Abreu</b> (Lonngren) e da <b>LD Rio Pizzo</b> (Central de Canhotos) e pelo '
               'EDI OCOREN. Veja a seção 19 (rastreamento automático) para configurar cada um no cadastro da transportadora.'))

    # 53
    s += h1('53. Integração com ERP: API e webhooks')
    s.append(P('Em <b>Manutenção » 🔗 Integrações</b> (menu Configuração » Integrações, código 904, só administrador). Na mesma '
               'aba ficam também e-mail, WhatsApp, pasta de XML, planilha automática do ERP e leitura por IA (capítulo 24).'))
    s.append(P('Cada empresa usa um ERP; a '
               'integração serve para qualquer um que chame um endereço web.'))
    s += h2('NF-Stock (Alterdata)')
    s.append(P('No alto da tela, o quadro <b>NF-Stock (Alterdata)</b> liga o Nexofrete ao NF-Stock, onde a Alterdata guarda os XML '
               'fiscais da empresa. Funciona nos dois sentidos:'))
    s += lista([
        '<b>Buscar os XML no NF-Stock</b>: a cada 30 minutos (ou o intervalo escolhido) o sistema pede os documentos novos a partir '
        'do último NSU. A NF-e emitida pela empresa entra como em "Enviar XML"; a NF-e de outro emitente vai para NF-e contra o '
        'CNPJ (nota de entrada, ou carga sem CT-e quando a empresa é a transportadora); o CT-e de transportadora vai para CT-e '
        'recebidos; os eventos (cancelamento, carta de correção) são aplicados; o CT-e emitido pela própria empresa e a NFS-e '
        'ficam só registrados. Evento de <b>NFS-e</b> (cancelamento ou cancelamento por substituição): se a NFS-e foi emitida pelo '
        'sistema, ela passa a cancelada; de outra NFS-e, o evento fica só registrado.',
        '<b>Enviar os documentos emitidos</b>: os CT-e (e os eventos deles), MDF-e e NFS-e autorizados em produção, a partir da '
        'data escolhida, vão para o NF-Stock. O sistema confere se a Alterdata importou cada um: Importado, Recusado (com o motivo '
        'que ela devolveu, ex.: erro de schema) ou Falhou (sem conexão; tenta de novo sozinho até 6 vezes). O botão '
        '<b>Reenviar</b> manda de novo. A tela Hoje avisa o administrador quando algo não chegou.',
    ])
    s += passos([
        'No site do NF-Stock, entre em <b>Opções da Conta » Integração</b> e copie o token.',
        'Em Manutenção » Integrações, cole o token, informe o <b>código CRM</b> da Alterdata (6 dígitos; o sistema completa com zeros à '
        'esquerda) e o CNPJ da empresa no NF-Stock.',
        'Clique em <b>Testar conexão</b>. Depois marque <b>Buscar</b> e/ou <b>Enviar</b>, escolha o que enviar e salve.',
        'Para conhecer sem a Alterdata, use o ambiente <b>Simulador</b>: traz documentos de exemplo e confirma os envios.',
    ])
    s.append(P('<b>Por onde começar a busca</b> (para não trazer o histórico inteiro na primeira vez):'))
    s += lista([
        '<b>Começar a partir do NSU</b>: a próxima busca traz só o que vem depois desse número (o campo mostra o NSU atual). '
        '0 = tudo desde o começo. Deixe vazio para continuar de onde parou. O sistema pede confirmação antes de mudar.',
        '<b>Buscar só os emitidos desde</b>: os documentos com emissão (horário de Brasília) antes da data são pulados e não '
        'entram no sistema; a busca segue pelo NSU normalmente. O resultado mostra quantos foram pulados. Deixe vazio para trazer todos.',
    ])
    s.append(P('O token fica guardado criptografado e nunca volta para a tela (para trocar, cole outro; "Remover token" desliga tudo). '
               'As listas <b>Recebidos do NF-Stock</b> e <b>Enviados ao NF-Stock</b> mostram cada documento e o resultado.'))
    s += h2('Chaves de API')
    s.append(P('Crie uma chave por sistema (ex.: "ERP Bapx") e escolha o que ela pode: <b>Consultar</b> (CT-e, entregas, '
               'faturas) e/ou <b>Enviar NF-e</b>. A chave aparece uma vez só; guarde e passe ao fornecedor do ERP. A lista '
               'mostra o último uso e permite <b>revogar</b>.'))
    s += h2('O que o ERP faz com a chave')
    s += tabela(['Chamada', 'Para quê'], [
        ['GET /api/v1/ctes?alterado_desde=...', 'CT-e que mudaram desde a última consulta (de 100 em 100, com "próxima página").'],
        ['GET /api/v1/ctes/&lt;chave&gt; e /xml', 'Um CT-e (tomador, NF-e, valor, entrega, fatura) e o XML autorizado.'],
        ['GET /api/v1/entregas?desde=&amp;ate=', 'CT-e entregues no período, com data, hora e recebedor.'],
        ['GET /api/v1/faturas', 'Faturas com documentos, pagamentos, saldo e boleto.'],
        ['POST /api/v1/nfe', 'Manda a NF-e (XML); ela vira rascunho de CT-e com o frete da tabela.'],
    ], [0.38, 0.62])
    s += h2('Webhooks (avisos automáticos para o ERP)')
    s.append(P('Cadastre o endereço que o ERP deu (https). O Nexofrete avisa quando o CT-e é autorizado, cancelado ou '
               'substituído, quando a entrega é registrada e quando a fatura é criada, paga ou cancelada. Cada aviso vai '
               'assinado (o ERP confere com o segredo, que aparece uma vez) e, sem resposta, é reenviado em 1 min, 5 min, '
               '15 min, 1 h, 3 h, 6 h, 12 h e 24 h. Botões: <b>Testar</b>, <b>Reenviar</b> e <b>Novo segredo</b>.'))
    s += aviso('atencao', 'Por segurança, o endereço do webhook precisa ser público (https). Para um ERP instalado na rede '
                          'da empresa, o técnico liga a opção WEBHOOK_REDE_INTERNA=1 no servidor.')
    s += aviso('dica', 'A tela traz as instruções completas para o fornecedor do ERP: botão <b>Copiar instruções</b>.')

    # 54
    s += h1('54. Modelos de planilha (ERP que só troca planilha)')
    s += h2('Importar a planilha que o ERP gera')
    s += passos([
        'Em Manutenção » Integrações, <b>Modelo de importação</b>: suba uma planilha de exemplo (.xlsx, .xls ou .csv).',
        'O sistema sugere qual coluna é qual pelo nome (pedido, NF, chave, cliente, CNPJ, cidade, peso, volumes, valor, '
        'CIF/FOB, cancelado). Confira e troque o que precisar; ao lado aparece um exemplo de cada coluna.',
        '<b>Usar na importação</b>: a importação manual e a automática (pela pasta) passam a ler por esse modelo.',
    ])
    s += aviso('nota', 'Sem número de pedido, a nota fiscal identifica a linha. Números brasileiros ("1.250,75"), CNPJ com '
                       'pontuação e colunas de cancelado S/N, X ou 1 são entendidos.')
    s += h2('Exportar no formato que o ERP lê')
    s.append(P('<b>Modelo de exportação</b>: escolha o que exportar (CT-e emitidos, notas e fretes, ou faturas), as colunas, '
               'os títulos e a ordem, e o formato (CSV com separador e decimal à escolha, ou Excel). Depois, escolha o '
               'período e <b>Exportar</b>.'))

    # 55
    s += h1('55. Mantendo o manual em dia')
    s.append(P('Este manual é gerado pelo próprio sistema a partir de ferramentas/manual_*.py, com '
               'ferramentas/gerar-manual.bat (ou "py ferramentas/gerar-manual.py"). A cada função nova, o texto é '
               'atualizado junto com as Novidades da tela "Sobre o sistema". A versão impressa na capa vem do sistema instalado.'))
    return s
