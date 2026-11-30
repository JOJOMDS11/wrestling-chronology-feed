# JOJO Library — RC11 MEGA BLASTER — candidata à homologação

Base: export Oracle 20261130-192914-018601 e GitHub main(8). Não houve deploy nem acesso ao banco em produção. A numeração integral original dos apontamentos 001–022 não foi recuperada; os objetivos consolidados foram utilizados, sem declarar 42/42 concluídos.

## Alterações e limites por área

| Área | Alteração local | Situação / teste necessário |
|---|---|---|
| Operação Cards (001–022) | Busca de artigos com variantes de nome/ano/empresa, até seis artigos por evento, WWF/NWA/JCP/WCW, formatos antigos, seções de datas/noites explícitas, prioridade para WON local, novos ciclos de reconsulta de falhas, associação WON após publicação | Fixture de card integral, parcial e duas noites passou. NWA sem promoção inequívoca e artigos multi-dia ficam em revisão. Fontes alternativas além do coletor Wikipedia não foram implementadas; não há prova de aumento de produtividade em produção. Não mudar timer de 30 min, nem o CAGE pausado. |
| WON/CAGEMATCH | Consulta WON independente, sincronização individual com retorno por provedor, manutenção da autorização e do cooldown CAGE | Teste WON sem chamada CAGE passou. Sem HTML WON histórico no export; importação independente depende da fonte autorizada configurada. |
| Home (023) | Fallback factual por metadados e card disponível, cache de 5 minutos | Layout original preservado; conferir hero sem descrição. |
| Biblioteca (024) | ESC fecha diálogo ativo; não fechar popout pelo clique fora | Homologar diálogos aninhados. |
| Player (025–029) | Ajustes de botões/notas, card recolhido e contador, sincronização individual | Verificar tamanho, responsividade, contagem e ações em player real. |
| Salas (030–035) | Capa, emojis, catálogo autorizado de GIFs, tentativa de retomar sala por código armazenado por membro após F5, destaque de sala e sincronização, ajuda | Não testado entre dois usuários reais; posição e reprodução dependem do player; GIFs dependem do catálogo. O link direto de convite não é garantido. |
| Comunidade (036) | Foto de perfil, fallback por iniciais | Conferir membros reais, fontes e status online. |
| Minha Lista (037) | Companhia/ano/brand/tipo combináveis e limpar | Conferir favoritos antigos sem metadados e navegação. |
| Capas (038) | Mais candidatos, validação, até seis opções distintas por URL, aviso de insuficiência | Não garantir três quando fontes falham; opções genéricas sinalizadas para revisão; não inventar capas. |
| AutoMatch (039) | Reconciliar fontes persistidas pelo editor e catálogo, atualizar lista após confirmação, evitar vincular novamente | Repetir Stardom (data de destino) e três episódios Lucha Underground com Bilibili, incluindo F5. Não foi testado contra dados reais da Oracle. |
| Luta individual (040) | Consulta separada de notas, preservação no formulário, referência e histórico por limiares existentes (WON 4,5 / CAGE 8) | Descoberta automática via web do evento exato e validação externa de Ospreay–Taichi não estão concluídas. Não aprovar automaticamente data/evento ambíguos. |
| Auditoria (041–042) | 15 registros por página, total, anterior/próxima, Pendentes/Concluídos/Relatos, contador clicável, manter ações, retirar truncamento da API e relatório | Teste automatizado Chromium passou: 91 alertas + 1 relato, 15 por página, última página, clique no contador, resolução/reabertura. Paginação de renderização (API devolve metadados completos); relatório antigo exige nova rodada. HTTP 200 não comprova reprodução. |

## Testes locais

- 34 módulos JavaScript aprovados em `node --input-type=module --check`.
- 7 módulos Python aprovados em análise sintática para Python 3.6.
- `tests/test-rc11-audit.py`: aprovado com dados simulados (sem rede).
- `test_rc11.py`: aprovado com fixtures sintéticas, SQLite em memória e mocks. Card incompleto bloqueado, noites separadas para revisão, WON independente.
- Regressão antiga `test-2002-ui.py`: falha no botão “↻ Sincronizar card para revisão” tanto no ZIP original quanto na candidata. A suíte inteira não está verde; não tratar como homologação completa.
- Sem teste de player remoto, capa externa, CAGE real, performance da fila real ou dois usuários na mesma sala.

## Instalação

1. Oracle: transferir o ZIP de patch para `/home/ubuntu`, descompactar em pasta nova, executar `sudo bash instalar.sh` dentro dela. O instalador verifica hashes da base; se houver divergência, não sobrescreve nada. Faz backup dos sete arquivos alterados e reinicia apenas a API; mantém configurações, timers, arquivos do banco e estado existente. A única alteração de esquema é aditiva (coluna gif_id). Rollback de código disponível, não desfaz registros posteriores do banco.
2. Web: descompactar o ZIP completo e atualizar os arquivos alterados no repositório GitHub existente, sem excluir nem substituir o histórico Git. Alterações em imports locais incluem cache bust 20110. Fazer commit depois de conferir diff. Não sobrescrever catálogos JSON que tenham sido atualizados depois do export (nenhum catálogo foi alterado pelo patch). GitHub Actions e configurações originais permanecem.
3. Após publicação: Ctrl+F5, abrir Auditoria > Saúde, clicar Atualizar resultado; solicitar nova verificação para obter relatório sem o limite antigo, se houver cooldown esperar a janela. Conferir relatórios e demais módulos. Verificar logs da API e próxima rodada de cards. Sem deploy automático por esta entrega.

## Não concluído

Mapeamento integral original dos 42 itens, implementação de provedores alternativos de cards, descoberta externa automática do evento de uma luta, importação efetiva do arquivo histórico WON, e homologação integral em produção. Esta entrega é uma candidata de integração, não uma versão certificada 42/42. O restante do Garimpo permanece fora do escopo.
