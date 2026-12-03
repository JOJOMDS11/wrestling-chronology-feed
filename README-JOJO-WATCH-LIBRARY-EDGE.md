# JOJO WATCH integrado à Central Ao Vivo do JOJO Library

## O que muda nesta entrega

- O administrador cria o link privado PPV diretamente na **Administração → Controle Ao Vivo**, na grade de transmissões.
- O botão **🔗 Link PPV** usa uma das fontes já vinculadas ao evento no Library (iframe, MP4, HLS ou DASH).
- O backend da JOJOVendas registra o vínculo do evento/fonte, agenda a janela de acesso, mantém a oferta ativa existente ou cria uma oferta única se o administrador deixar essa opção marcada.
- Os links continuam aleatórios: um subdomínio aleatório e um caminho aleatório. O link não é uma autorização.
- O HTML do Watch é estático e publicado no GitHub Pages do Library. Um Cloudflare Worker atende o wildcard e entrega a mesma página cacheável.
- O vídeo é requisitado pelo navegador diretamente da fonte/provedor autorizado. A Oracle não retransmite MP4, HLS, DASH, segmentos ou iframe.
- A API continua verificando login JOJO, direito de acesso, janela do evento, ticket de uso único e limite de sessões.

## Pastas desta entrega

- `JOJO-Library/`: overlay para o repositório GitHub Pages da JOJO Library. Copie mantendo os caminhos.
- `JOJOVendas/`: migração aditiva e instalador para o `server.js` que já está rodando na Oracle.
- `JOJO-Library/cloudflare/`: Worker e exemplo de configuração Wrangler.

## 1. Publicar os arquivos do JOJO Library

No repositório `JOJOMDS11/wrestling-chronology-feed`, copie/substitua somente os caminhos que estão dentro da pasta `JOJO-Library/` desta entrega, mantendo os demais arquivos do repositório.

Arquivos-chave alterados/adicionados:

- `index.html`
- `assets/push2fast/core.js`
- `assets/push2fast/live.js`
- `assets/push2fast/live-admin1941.js`
- `assets/push2fast/css/live-admin1941.css`
- `assets/push2fast/ppv.js`, `ppv.css`, `ppv-admin.js`, `ppv-admin.css`
- `jojo-watch.html`
- `assets/push2fast/ppv-watch.js` e `ppv-watch.css`
- `cloudflare/jojo-watch-worker.js`

O arquivo `assets/vendor/dashjs-5.2.1/` já é parte do repositório base e é utilizado pela página estática do Watch para reproduzir DASH.

Depois do commit/push, aguarde o GitHub Pages atualizar. Não publique nenhum `.env`, token, chave ou credencial no GitHub.

## 2. Configurar Cloudflare para os links aleatórios

É necessário ter um domínio próprio ativo no Cloudflare. Escolha um domínio raiz dedicado ou o domínio raiz que você controla, por exemplo `seudominio.com.br` (exemplo fictício). **Use o domínio raiz como base, sem acrescentar `watch.`.** Assim o link fica `https://<token-aleatorio>.seudominio.com.br/<caminho-aleatorio>`.

No `.env` privado da JOJOVendas, configure exatamente o mesmo domínio-base, sem protocolo, porta, asterisco ou caminho:

```env
JOJO_WATCH_DOMAIN=seudominio.com.br
```

No Cloudflare:

1. Crie um Worker chamado `jojo-watch-edge`.
2. Publique o conteúdo de `JOJO-Library/cloudflare/jojo-watch-worker.js`.
3. Configure as variáveis `JOJO_WATCH_DOMAIN` e `JOJO_WATCH_SHELL_URL` no Worker.
4. Crie uma rota Worker `*.seudominio.com.br/*` na zona `seudominio.com.br`.
5. Crie um registro DNS wildcard `A`, com **Name** `*`, endereço reservado de exemplo `192.0.2.1` e proxy Cloudflare ligado (nuvem laranja).
6. Confirme na página SSL/TLS → Edge Certificates que o certificado de borda está ativo e cobre `*.seudominio.com.br`.

`wrangler.toml.example` é apenas um modelo: substitua os domínios antes de usar. O Worker só entrega a página estática; ele não encaminha os vídeos nem as chamadas de API.

**Atenção ao certificado:** em uma zona Cloudflare com configuração DNS completa, o Universal SSL cobre o domínio raiz e os subdomínios de um nível (`<token>.seudominio.com.br`), mas não um segundo nível como `<token>.watch.seudominio.com.br`. Por isso o domínio-base deve ser o domínio raiz/dedicado. Caso use uma zona DNS parcial ou um domínio configurado como CNAME setup, confirme previamente a cobertura do certificado para o wildcard escolhido.

## 3. Instalar o patch aditivo no MobaXterm da VENDAS

Use a conexão Oracle que mostra `ubuntu@instance-20261108-2101`. Envie a pasta `JOJOVendas/` desta entrega para `/opt/jojovendas-api/jojovendas-main/`, preservando os arquivos atuais.

Confirme que os arquivos ficaram nestes caminhos:

```text
/opt/jojovendas-api/jojovendas-main/
  migrations/20261203_jojovendas_live_player_link.sql
  patch/server-library-watch-edge.fragment.js
  patch/install_library_watch_edge.py
```

### 3.1. Backup do banco e do servidor

Antes de qualquer alteração, faça snapshot/backup do PostgreSQL/RDS e do `server.js`. O instalador cria seu próprio backup com o nome `server.js.backup-library-watch-edge`, mas mantenha também o backup anterior `server.js.backup-jojo-watch-phase1`.

### 3.2. Aplicar somente a migração nova

Na raiz do projeto:

```bash
cd /opt/jojovendas-api/jojovendas-main
```

Faça o snapshot do PostgreSQL/RDS e aplique o arquivo usando o helper de banco que já existe no projeto. O comando abaixo mostra o banco de destino, pede confirmação explícita e executa apenas a migração nova:

```bash
node - <<'NODE'
require('dotenv').config();
const fs = require('fs');
const db = require('./db');
const readline = require('readline');
(async () => {
  const info = await db.one('SELECT current_database() AS banco, current_user AS usuario, inet_server_addr()::text AS servidor');
  console.log('Banco de destino:', info);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.question('Digite APLICAR para executar a migração aditiva do vínculo Live/PPV: ', async answer => {
    rl.close();
    if (answer !== 'APLICAR') { console.log('Cancelado; nada foi aplicado.'); await db.close(); return; }
    try {
      const sql = fs.readFileSync('migrations/20261203_jojovendas_live_player_link.sql', 'utf8');
      await db.getPool().query(sql);
      console.log('Migração do vínculo Live/PPV aplicada.');
    } finally { await db.close(); }
  });
})().catch(e => { console.error(e.message); process.exit(1); });
NODE
```

A migração só adiciona três colunas e um índice único parcial; não apaga compras, eventos, produtos ou autorizações.

### 3.3. Executar o instalador

Ainda na raiz do projeto:

```bash
python3 patch/install_library_watch_edge.py
node --check server.js
```

O instalador:

- verifica se a integração JOJO WATCH Phase 1 está presente;
- cria backup do `server.js` antes de gravar;
- altera a busca do evento para validar os tokens aleatórios no banco, sem depender do cabeçalho Host da API;
- adiciona `POST /api/library/ppv-admin/live-link/create`;
- deixa de servir a página e assets do Watch pela Oracle;
- não substitui o `server.js` inteiro e não reinicia o serviço.

### 3.4. Configurar o domínio no `.env`

Adicione `JOJO_WATCH_DOMAIN` com o mesmo domínio-base configurado no Worker. Não altere outras chaves já funcionais.

Depois de confirmar a publicação do Library, Worker, DNS, certificado e migração, reinicie:

```bash
sudo systemctl restart jojovendas-api.service
sudo systemctl status jojovendas-api.service --no-pager
```

## 4. Como criar um link PPV

1. Entre na JOJO Library com uma conta `owner` ou `admin`.
2. Abra **Administração → Controle Ao Vivo**.
3. Localize o evento na grade.
4. Cadastre/valide primeiro uma fonte incorporável autorizada em **Editar / links**. O botão PPV aceita iframe, MP4, HLS e DASH; fontes marcadas apenas como externas não são usadas.
5. Clique em **🔗 Link PPV**.
6. Escolha a fonte, ajuste quantos minutos antes do evento o acesso abre e quanto tempo permanece depois do fim.
7. Confirme a autorização de distribuição/incorporação. Opcionalmente, deixe marcada a criação de uma oferta de compra única caso ainda não exista oferta ativa para o evento.
8. Copie o endereço aleatório gerado.

A página PPV normal continua mostrando os produtos, compras e o botão **Assistir agora** para membros autorizados. O backend emite um ticket curto e de uso único antes de abrir o endereço aleatório.

## 5. Verificações depois da instalação

No Moba da VENDAS:

```bash
curl -sS https://jojovendas.vercel.app/api/ppv/health
curl -sS https://jojovendas.vercel.app/api/ppv/catalog
```

O catálogo deve continuar respondendo normalmente.

Na Library, com login de administrador, abra Controle Ao Vivo e confirme que o botão `🔗 Link PPV` aparece em eventos com horário e fonte compatíveis. Gere um link de teste, abra a prévia e verifique o carregamento do evento. Para testar conta de comprador, use um evento/oferta e uma autorização de teste legítimos; não use pagamento simulado em produção.

## Limites e comportamento de tráfego

- A Oracle atende chamadas de autenticação, catálogo, tickets, sessões e direitos de acesso. Ela não entrega os bytes do vídeo.
- O Worker entrega uma pequena página HTML estática cacheável; as bibliotecas de player são servidas pelo GitHub Pages/CDN.
- O navegador do espectador carrega a fonte de vídeo diretamente do provedor autorizado. O provedor/fonte continua precisando suportar a quantidade de espectadores e CORS/iframe adequados.
- A sessão é revalidada periodicamente. Revogação/expiração é aplicada no próximo ciclo de validação da página.

## Rollback do patch do servidor

Se o `node --check server.js` falhar antes do restart, não reinicie. O backup criado é `server.js.backup-library-watch-edge`. Para desfazer apenas este patch, restaure esse backup somente se nenhum outro ajuste tiver sido feito depois da instalação; caso contrário, compare os arquivos antes de restaurar.
