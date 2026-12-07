# JOJO Library — CAGEMATCH Statistics Top 100 PPVs

A integração usa a página pública de estatísticas do próprio CAGEMATCH e grava a média comunitária (0–10), quantidade de votos e link do evento.

## Fluxo de coleta e importação em lote

1. Abra no navegador normal: https://www.cagematch.net/?id=1&view=statistics&page=4
2. Aguarde a verificação normal do site terminar e confirme que a categoria é **Top 100 - only Pay Per Views**.
3. Configure uma vez o favorito exportador descrito em `CAGEMATCH-EXPORT-BOOKMARKLET.txt`. Clique nele na página do CAGEMATCH; ele baixa `jojo-cagematch-top100-ppv.json`.
4. Na área Ratings da JOJO Library, selecione o JSON e clique em **Analisar até 20 PPVs**.
5. A Library compara até 20 PPVs locais sem nota CAGEMATCH com o arquivo exportado, considerando data, companhia e título.
6. Clique uma única vez em **Importar correspondências seguras em lote**. Todas as correspondências de alta confiança são enviadas juntas numa só operação. Não existe aprovação individual por nota.
7. Correspondências ambíguas são separadas da importação automática para evitar vincular a nota ao show errado. Eventos fora do Top 100 são identificados como fora do índice — isso não significa que estejam sem nota no CAGEMATCH.

O favorito lê apenas as linhas públicas já exibidas no navegador. Não contorna o Sucuri, não faz login, não envia os dados a terceiros e não exige que a Oracle consiga acessar o CAGEMATCH.

## Instalação segura na Oracle X3

1. Extraia o ZIP na Oracle X3.
2. Entre na pasta extraída e execute `sudo bash install-cagematch-statistics.sh`.
3. O instalador valida localmente os módulos Python, aplica o roteamento de duas ações autenticadas, compila o módulo e reinicia `jojo-okru-control-api.service`.
4. A instalação não tenta acessar o CAGEMATCH pela Oracle; a consulta pública é exportada no navegador e enviada à API em lote.

## Escopo e proteções

- Não altera `api.py`.
- Não altera esquema ou linhas SQLite.
- Não altera aprovações antigas.
- Mantém o módulo WrestleFile anterior sem modificá-lo.
- Auditoria JSON em `/var/lib/jojo-okru-control/cagematch_event_statistics_audit.json`, dentro de pasta privada pertencente a ubuntu.
- A pesquisa aceita até 20 PPVs locais e até 100 linhas exportadas do índice Top 100.
- Média e votos são os valores da comunidade mostrados pelo CAGEMATCH.
- A importação exige uma única confirmação de lote; não pede confirmação de cada show/nota.
