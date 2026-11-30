# Relatório de limpeza · produção e auditoria (1.9.35 CLEAN)

Base: `wrestling-chronology-feed-main(2).zip`, fornecido pelo proprietário. Não houve deploy nem acesso à Oracle. O snapshot tem os mesmos caminhos e CRCs do ZIP anterior (1), antes da sanitização. Esta versão mantém o endereço real de integração e parâmetros de miniaturas públicas. O ZIP anterior de auditoria com endereço fictício não é a base deste trabalho.

## Mudanças

- Removidos arquivos legados sem referência ativa identificada: cópias raiz `core.js`, `editor-audit.js`; instaladores `aplicar_no_index.py`, `aplicar_web.py`, fragmento `player.js.txt`; workflow fora de `.github/workflows/`; teste antigo duplicado `tests/test_push2fast.py`.
- Removido `.github/workflows/historical-collector.yml`: era uma cópia byte a byte de `push2fast-index.yml`, não chamava o coletor histórico. O workflow de índice permanece intacto, assim como AutoMatch e agenda. `scripts/historical_collector.py` e seus testes permanecem. Nenhuma nova consulta externa agendada foi ativada. A fila Oracle é independente e não foi alterada. Se houver integração externa que despache pelo nome do arquivo excluído, ela deve ser conferida antes do deploy.
- Movidos `test-1926-ui.py` e `test-1926.mjs` para `tests/`, conforme caminhos relativos já existentes.
- Manifesto atualizado para dez companhias, com tamanho e SHA-256 reais; sete revisões antigas preservadas e revisão do WWE e dois novos registros atualizada. O manifesto é um retrato do ZIP, não garantia de sincronização futura; não foi identificado consumidor no frontend atual. Conferir consumidores externos e manutenção automática futuramente.
- Acrescentados `.gitignore`, README e documentação. Não houve refatoração funcional dos módulos nem regeneração de catálogos/índice. Os dez catálogos, `updates.json`, `assets/fast-home.json`, arquivos de fontes, candidatos e URL real da API foram preservados byte a byte.

## Segurança

Varredura estática por padrões de chaves Google, GitHub, AWS, Slack, JWT, chave privada, credenciais literais em URLs e Bearer, parâmetros sensíveis e atribuições literais de credenciais. Não foram encontradas ocorrências nos padrões verificados (exceto parâmetros públicos de imagem tratados separadamente). O inventário não contém `.git`, `.env`, banco SQLite ou arquivo de sessão. `IMGBB_API_KEY` e outros nomes de variáveis/secrets não são credenciais reais. Foram preservadas 1.164 ocorrências do parâmetro `tkn` em URLs de miniaturas de `iv.okcdn.ru`, pois já são URLs públicas do catálogo, não identificadas como tokens de conta. Não foi verificada a validade ou escopo desses parâmetros no fornecedor. O hostname da API é configuração pública, não senha. Não se verificou histórico Git, logs, Secrets, credenciais da VPS, imagens por esteganografia ou segurança dos endpoints. A ausência de achados não é garantia absoluta. Dados estáticos publicados no GitHub Pages continuam acessíveis fora da interface de login; autenticação/autorização do backend e exposição do catálogo precisam ser auditadas posteriormente.

## Catálogos

| Companhia | Registros |
|---|---:|
| aew | 1059 |
| ecw | 434 |
| lucha | 127 |
| njpw | 823 |
| nxt | 934 |
| roh | 486 |
| stardom | 72 |
| tna | 1857 |
| wcw | 2124 |
| wwe | 8571 |
| Total | 16487 |

Registros não equivalem a eventos únicos ou vídeos disponíveis.

## Validação realizada

- 49/49 testes Python em `scripts/tests` antes e depois da limpeza.
- 4/4 testes Node (`test-1919`, `1920`, `1921`, `1926`).
- 1/1 teste de interface isolado Chromium (`test-1926-ui.py`, respostas simuladas).
- Parsing de 34 JSONs; AST de 37 Python; sintaxe de 27 JS/MJS.
- Comparação byte a byte com o ZIP de entrada: único arquivo existente alterado é `manifest.json`; todos os dados JSON restantes, módulos ativos e scripts de produção preservados. Hashes e tamanhos dos dez catálogos conferidos com manifesto.
- Não foram executadas todas as suítes históricas de UI, integração real com a Oracle, reprodução de vídeos, autenticação de produção ou Actions com acesso de escrita. Não se afirma homologação integral.
