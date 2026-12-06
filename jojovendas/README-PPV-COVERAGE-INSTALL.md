# JOJOVendas — instalação da correção PPV / Assinaturas

Este pacote atualiza somente o backend PPV da JOJOVendas. Ele não contém .env, credenciais, chaves do Mercado Pago, db.js ou os demais módulos da loja.

## O que corrige

- Criação de plano de assinatura vazio, antes de associar eventos.
- Associação/desassociação de planos ativos a eventos.
- Atualização dos direitos de membros que já compraram ou receberam a assinatura.
- Cobertura de eventos por regras do plano em JOJO WATCH e JOJO TV.
- Preço de R$ 0,00 e liberação gratuita sem criação de pedido PIX.
- Bloqueio de plano personalizado ainda sem nenhum evento incluído no catálogo público.
- Persistência do tipo de evento (weekly / ppv / special).
- Exclusão global de shows da Biblioteca sem apagar JSON original, registros de origem ou histórico; a lista permite restauração administrativa.
- Importação PPV limitada a eventos futuros; datas passadas são ignoradas.

## Arquivos do pacote

- server.js: versão atualizada do backend JOJOVendas.
- ppv-coverage.js: módulo de normalização e avaliação das regras de cobertura, requerido pelo server.
- 20261206_ppv_subscription_coverage.sql: migração aditiva de cobertura de assinaturas.
- 20261206_ppv_hidden_library_events.sql: tabela de exclusão/restauração de shows do catálogo.
- install-ppv-coverage.sh: instalador com pré-verificação de schema, backup dos dois arquivos, node --check, reinício e health check.

## Antes de instalar

O destino documentado da API de produção é a VPS **instance-20261108-2101**, na pasta:

/opt/jojovendas-api/jojovendas-main

Não execute isto na Oracle x3-do-jojo que hospeda o backend de autenticação/chat. A API de vendas/PPV é outro serviço: jojovendas-api.service.

1. Faça um backup/snapshot do banco PostgreSQL usado pela JOJOVendas.
2. Transfira e extraia o ZIP em uma pasta temporária da VPS, por exemplo /tmp/jojo-ppv-coverage.
3. A migração antiga `20261206_ppv_subscription_coverage.sql` precisa já estar aplicada (a pré-verificação do instalador confirma suas colunas). Se ainda não estiver, execute esse arquivo no pgAdmin/DBeaver conectado **ao mesmo PostgreSQL usado pela JOJOVENDAS**.
4. O instalador aplica automaticamente `20261206_ppv_hidden_library_events.sql` numa transação. Ela cria somente a tabela de shows ocultados; não apaga os eventos de origem nem o histórico.
5. Depois execute:

~~~bash
sudo bash /tmp/jojo-ppv-coverage/install-ppv-coverage.sh
~~~

Ajuste o caminho se extrair o pacote em outro diretório. O instalador usa /opt/jojovendas-api/jojovendas-main e jojovendas-api.service por padrão; podem ser alterados com JOJOVENDAS_DIR e JOJOVENDAS_SERVICE.

## Proteções do instalador

O instalador consulta o PostgreSQL usando o .env existente, sem imprimir a URL ou qualquer segredo. Ele verifica as colunas da cobertura de assinaturas e aplica/verifica a tabela `ppv_library_hidden_catalog_events` antes de copiar o backend. Antes de substituir os arquivos, salva cópias em:

/opt/jojovendas-api/jojovendas-main/backups/ppv-coverage-DATA-HORA/

Depois verifica a sintaxe JavaScript, reinicia o serviço e consulta /api/ppv/health em localhost. Se a troca dos arquivos, a reinicialização ou o health check falhar, o script tenta restaurar os dois arquivos anteriores e reiniciar o serviço.

O instalador **não altera** .env, db.js, credenciais, configurações de PIX/Mercado Pago, pedidos ou direitos de membros. A única escrita de banco adicional é a criação idempotente da tabela de shows ocultados.

## Conferência manual

~~~bash
sudo systemctl status jojovendas-api.service --no-pager
sudo journalctl -u jojovendas-api.service -n 80 --no-pager
curl -sS http://127.0.0.1:3200/api/ppv/health
~~~

O health check deve retornar success: true e migration: "ready". Se a porta no .env for diferente de 3200, use a porta configurada.

## Rollback manual

Se houver necessidade de voltar atrás depois de uma instalação concluída, restaure server.js e ppv-coverage.js do diretório de backup indicado pelo instalador e reinicie jojovendas-api.service. As colunas adicionadas pela migração podem permanecer no banco; não remova essas colunas sem uma análise separada, pois elas não interferem no código anterior e podem conter dados de cobertura.

**Importante:** o commit no GitHub Pages não atualiza automaticamente esta VPS. A instalação deste pacote é a etapa que efetivamente troca o backend que atende a API de produção.
