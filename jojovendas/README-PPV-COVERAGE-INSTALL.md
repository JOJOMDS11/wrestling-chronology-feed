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

## Arquivos do pacote

- server.js: versão atualizada do backend JOJOVendas.
- ppv-coverage.js: módulo de normalização e avaliação das regras de cobertura, requerido pelo server.
- 20261206_ppv_subscription_coverage.sql: migração aditiva do PostgreSQL.
- install-ppv-coverage.sh: instalador com pré-verificação de schema, backup dos dois arquivos, node --check, reinício e health check.

## Antes de instalar

O destino documentado da API de produção é a VPS **instance-20261108-2101**, na pasta:

/opt/jojovendas-api/jojovendas-main

Não execute isto na Oracle x3-do-jojo que hospeda o backend de autenticação/chat. A API de vendas/PPV é outro serviço: jojovendas-api.service.

1. Faça um backup/snapshot do banco PostgreSQL usado pela JOJOVendas.
2. Transfira e extraia o ZIP em uma pasta temporária da VPS, por exemplo /tmp/jojo-ppv-coverage.
3. Abra 20261206_ppv_subscription_coverage.sql no pgAdmin, DBeaver ou cliente PostgreSQL conectado **ao mesmo banco usado pela JOJOVendas** e execute o arquivo inteiro. A migração é transacional e aditiva; não apaga pedidos, pagamentos ou direitos existentes.
4. Depois da migração, execute:

~~~bash
sudo bash /tmp/jojo-ppv-coverage/install-ppv-coverage.sh
~~~

Ajuste o caminho se extrair o pacote em outro diretório. O instalador usa /opt/jojovendas-api/jojovendas-main e jojovendas-api.service por padrão; podem ser alterados com JOJOVENDAS_DIR e JOJOVENDAS_SERVICE.

## Proteções do instalador

O instalador consulta o PostgreSQL usando o .env existente, sem imprimir a URL ou qualquer segredo. Ele se recusa a copiar o backend se as colunas da migração estiverem ausentes. Antes de substituir os arquivos, salva cópias em:

/opt/jojovendas-api/jojovendas-main/backups/ppv-coverage-DATA-HORA/

Depois verifica a sintaxe JavaScript, reinicia o serviço e consulta /api/ppv/health em localhost. Se a troca dos arquivos, a reinicialização ou o health check falhar, o script tenta restaurar os dois arquivos anteriores e reiniciar o serviço.

O instalador **não altera** .env, db.js, credenciais, configurações de PIX/Mercado Pago, pedidos ou dados do banco.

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
