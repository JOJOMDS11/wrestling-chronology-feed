# Mapa de leitura · frontend 1.9.35

## Camada de apresentação

| Arquivo | Papel observado |
|---|---|
| `core.js` (em `assets/push2fast/`) | Runtime compartilhado, inicialização, estado, sessão, integração entre módulos e carregamento tardio da administração. |
| `home.js`, `catalogue.js`, `partial-index.js` | Home, cronologia, filtros, índice leve, conteúdo parcial autenticado, distinção entre luta individual e show inteiro. |
| `player.js`, `event-view1933.js` | Página de evento, player, fontes, layout de confronto, card de lutas, avaliações e ajuda de reprodução. |
| `watch-room.js`, `dm-sync-point.js`, `dailymotion.js` | Cinema Vault, player/room, Sync Point quando suportado, validação do embed oficial. |
| `share.js`, `account.js` | Compartilhamentos autenticados, links de salas, login, perfil, membros, chat e sessão. |
| `community.js` | Rankings, avaliações comunitárias, lutas lendárias, cards e ferramentas de edição. |
| `legend-ratings.js`, `legend-sync.js`, `partial-matches.js` | Identidade da luta, notas independentes, associação ao evento, editor de luta e referências, sincronização em lote. |
| `garimpo.js`, `dm-monitor.js` | Painel de fila, seleção de fontes, resultados, revisão, Dailymotion e notificações. |
| `admin-panels.js`, `admin-tools.js`, `editor-audit.js`, `completeness.js` | AutoMatch, administração, auditoria, edição de fontes e capas, completude. |
| `live.js`, `card-button.js` | Agenda e transmissão autorizada ao vivo; atalho para cards. |

A maioria dos módulos utiliza um objeto runtime compartilhado. A API da Oracle é configurada por `config/monitor_api.json`. O cliente utiliza rotas sob `/api/jojo-monitor/` e ações multiplexadas por `/api/jojo-monitor/live/chat` (ver `account.js`, `community.js` e `garimpo.js`). Exemplos observados: `community_critic_partial_index`, prefixo `community_critic_partial_garimpo_`, `critic_room_create`, `critic_rating_get`, `share_create`. O backend precisa ser lido posteriormente para confirmar esquemas e autenticação.

## Fluxos e dados

- Catálogos JSON por companhia: registros `catalogue.episodes` e, em vários arquivos, mapa `sources`. O estado efetivo também incorpora edições, aprovações e dados da Oracle.
- `assets/fast-home.json`: índice gerado por `scripts/build_fast_index.py`, para reduzir leitura inicial de catálogos grandes.
- `updates.json`, `config/event_edits.json`, `config/schedule_exceptions.json`: eventos atualizados, edições e exceções de agenda.
- `video_candidates.json`, `archive_candidates.json`, `historical_candidates.json`, `config/historical_targets.json`, `source_monitor_status.json`: candidatos, referências e progresso estático; não comprovam vídeo reproduzível nem aprovação.
- `ppv_audit.json`, `config/ppv_reference.json`, `config/ppv_wikipedia_reference.json`: cobertura e referências históricas. A ausência de registros não garante ausência histórica.
- `config/monitored_sources.json`, `config/historical_collector.json`, `config/sites_confiaveis.json`, `config/archive_sources.json`, `config/live_channels.json`: configuração estática. Fontes dinâmicas da Oracle podem diferir.

## GitHub Actions e scripts

- `jojo-automatch.yml`: cron minuto 17 de cada hora, sincronização de aprovações/edições e RAW provisória, cache de capas opcional ImgBB e índice.
- `update-ppvs.yml`: diário às 09:17 UTC, agenda, PPVs, candidatos Archive, referências Wikipédia, auditoria e índice. Executa a suíte `scripts/tests`.
- `push2fast-index.yml`: dispatch e push em arquivos de catálogos/índice.
- `historical-collector.yml`: removido nesta consolidação por ser duplicata byte a byte do workflow de índice; não executava o coletor histórico. O script histórico continua disponível; nenhuma nova agenda externa foi ativada.
- `scripts/historical_collector.py`: coletor estático de metadados, separado da fila direcionada da Oracle.

Os workflows presentes usam `contents: write` e tentativas sem force-push. Segredos devem ser fornecidos por configuração de ambiente/Actions, nunca por código. Não execute jobs com permissão de escrita durante a auditoria.
