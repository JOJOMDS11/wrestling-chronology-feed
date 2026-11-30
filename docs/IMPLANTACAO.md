# Implantação segura

O ZIP contém arquivos na raiz do repositório, incluindo `.github`. Não é um instalador Oracle. Preserve GitHub Secrets e variáveis existentes. Crie branch de backup ou tag do commit atual antes de alterar `main`. Compare com o estado atual: os workflows e a Oracle podem publicar dados após a exportação. NÃO sobrescreva catálogos, configurações, candidatos, updates ou índice mais recentes com este snapshot. Neste caso, aplique apenas a limpeza/documentação e recalcule manifesto a partir dos catálogos atuais, mantendo os dados novos. Não use force push nem apague o repositório.

Para aplicar a limpeza por upload do GitHub, os arquivos excluídos precisam ser removidos manualmente (upload não apaga arquivos ausentes):

- `core.js`
- `editor-audit.js`
- `aplicar_no_index.py`
- `aplicar_web.py`
- `player.js.txt`
- `workflows/jojo-automatch.yml`
- `tests/test_push2fast.py`
- `.github/workflows/historical-collector.yml`
- `test-1926-ui.py`
- `test-1926.mjs`

Antes de excluir o workflow duplicado, confira se não há integração externa chamando `historical-collector.yml` pelo nome. Se houver, adapte a chamada ou mantenha o arquivo até a auditoria. Os demais workflows e scripts históricos não foram alterados. A URL real está preservada em `config/monitor_api.json` e `.github/scripts/jojo_sync.py`.

Valide a branch, faça merge sem substituir os dados recentes e confira GitHub Pages, login, Home/Biblioteca, player, salas e AutoMatch com conta autorizada. Em caso de falha, reverta somente o commit de limpeza, preservando dados publicados posteriormente. Nenhuma alteração na VPS é necessária para esta limpeza.
