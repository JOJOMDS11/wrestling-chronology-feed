# JOJOVendas — atualização do backend PPV e migrações separadas

Há dois destinos diferentes e os arquivos foram separados para não executar SQL no host errado:

1. **VPS da aplicação JOJOVENDAS** (instance-20261108-2101): recebe somente server.js, ppv-coverage.js e o instalador.
2. **Servidor PostgreSQL da JOJOVENDAS**: recebe os arquivos SQL separados, aplicados por você no servidor/cliente de banco correto.

O instalador da aplicação **não executa DDL nem aplica arquivos SQL**.

## O que esta atualização corrige

- Regras de cobertura das assinaturas PPV.
- Importação do catálogo somente de eventos futuros (horário de Brasília), ignorando datas passadas.
- Validação de data ISO no importador.
- Endpoint administrativo para ocultar/restaurar shows do catálogo sem apagar JSON de origem nem histórico.
- Health check independente da migração nova de ocultação.
- Migração separada para permitir ofertas gratuitas com preço exato de R$ 0,00, sem gerar PIX.

## Arquivos entregues

**ZIP da aplicação (para a VPS JOJOVENDAS):**
- server.js
- ppv-coverage.js
- install-ppv-coverage.sh
- README.md

**Arquivos de banco (para o servidor PostgreSQL, separados):**
- 20261206_ppv_hidden_library_events.sql
- 20261207_jojovendas_ppv_free_products.sql

A migração de cobertura 20261206_ppv_subscription_coverage.sql não é incluída: a pré-verificação confirma que as colunas dela já existem. Se algum ambiente ainda não tiver essa migração, aplique-a manualmente no PostgreSQL antes de instalar.

## 1. Aplicar os SQL no servidor do banco

Faça backup do banco correto e aplique, usando seu cliente administrativo habitual:

- **20261206_ppv_hidden_library_events.sql**, se ainda não aplicado. Cria a tabela de ocultação sem apagar eventos ou histórico.
- **20261207_jojovendas_ppv_free_products.sql**. Substitui somente a restrição de preço de `ppv_products`, permitindo `price_cents >= 0`. Ofertas já pagas e pedidos existentes não são atualizados nem removidos.

A nova migração é necessária para cadastrar ofertas com preço zero. A interface e o backend já aceitam R$ 0,00 e direcionam a oferta gratuita para o fluxo de liberação sem PIX.

Não execute esses SQL na VPS da aplicação nem no servidor Oracle de autenticação/chat, a menos que algum deles seja comprovadamente o host PostgreSQL configurado para JOJOVENDAS.

## 2. Atualizar a VPS da aplicação

O destino da API é a VPS **instance-20261108-2101**, pasta:

`/opt/jojovendas-api/jojovendas-main`

O serviço é `jojovendas-api.service`. Não é a Oracle x3-do-jojo que hospeda autenticação/chat.

Transfira o ZIP da aplicação para `/home/ubuntu/jojo-ppv-app-install.zip` e execute:

~~~bash
cd /home/ubuntu
sudo apt-get update
sudo apt-get install -y unzip
sudo rm -rf /tmp/jojo-ppv-app
sudo mkdir -p /tmp/jojo-ppv-app
sudo unzip -o /home/ubuntu/jojo-ppv-app-install.zip -d /tmp/jojo-ppv-app
sudo bash /tmp/jojo-ppv-app/jojo-ppv-coverage/install-ppv-coverage.sh
~~~

O instalador faz somente uma pré-verificação **de leitura** das colunas já existentes, usando a conexão configurada em .env/db.js; isso permite validar que o backend ainda alcança o PostgreSQL remoto. Ele não executa SQL, não cria tabelas e não altera .env, db.js ou credenciais.

Antes de substituir os arquivos, ele salva backup em:

`/opt/jojovendas-api/jojovendas-main/backups/ppv-coverage-DATA-HORA/`

Depois valida a sintaxe, reinicia o serviço e aguarda o health check por até 60 segundos. Se falhar, tenta restaurar server.js e ppv-coverage.js do backup e reinicia o serviço.

## 3. Conferência

~~~bash
sudo systemctl is-active jojovendas-api.service
curl -i --max-time 15 http://127.0.0.1:3200/api/ppv/health
~~~

O health check deve responder `success: true` e `migration: "ready"`. Se PORT no .env for diferente, use a porta configurada.

Depois que os SQL separados estiverem aplicados no PostgreSQL, as ações de ocultar/restaurar shows e cadastrar ofertas gratuitas ficam prontas.

## Rollback

Se precisar voltar o backend, restaure server.js e ppv-coverage.js do backup indicado pelo instalador e reinicie jojovendas-api.service. A nova migração de preço não modifica linhas existentes, portanto não precisa ser revertida para restaurar o código anterior.
