# JOJO Library — CAGEMATCH Statistics and Search Helper

A conferência de estatísticas importa notas gerais do CAGEMATCH por empresa, data e título. O exportador não presume que toda página seja a lista de PPVs.

## Exportar rankings e estatísticas

1. Abra uma página de estatísticas do CAGEMATCH no navegador.
   - Top 100 - only Pay Per Views: `https://www.cagematch.net/?id=1&view=statistics&page=4`
   - Top 100 dos anos 2010: `https://www.cagematch.net/?id=1&view=statistics&page=10`
2. Configure o favorito descrito em `CAGEMATCH-EXPORT-BOOKMARKLET.txt`.
3. Aguarde a tabela carregar e clique no favorito. O JSON identifica a lista/página, guarda a URL original e exporta os eventos exibidos.
4. Na área Ratings da JOJO Library, selecione o JSON e clique em **Conferir próximos 20 shows**.
5. A conferência procura correspondências por empresa, data e título no catálogo completo: PPVs, semanais, torneios e especiais.
6. Revise as notas encontradas e clique uma vez em **Aprovar e importar todos os shows**. Nada é salvo antes dessa confirmação.
7. A aba **Fora do acervo** acumula os eventos não encontrados em uploads consecutivos da mesma lista, mantendo IDs, datas, nota, votos e URL CAGEMATCH. Correspondências ambíguas não são marcadas como ausentes.

## Quantidade mínima de votos

A importação automática de nota geral exige **25 votos**. Linhas com menos de 25 votos continuam dentro do arquivo JSON de origem, mas são contadas como amostras insuficientes e ignoradas na importação. Isso evita tratar um evento com 8 votos como uma nota comunitária consolidada. O valor de 25 é um corte operacional da JOJO Library, não uma regra publicada pelo CAGEMATCH.

## Extensão de pesquisa avançada

O diretório `browser-extensions/cagematch-search-helper` contém uma extensão Manifest V3 compatível com Chrome, Opera e Edge.

1. Abra `chrome://extensions` (ou `edge://extensions`).
2. Ative o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e selecione `browser-extensions/cagematch-search-helper`.
4. Clique no ícone da extensão, informe Promotion e os anos inicial/final, por exemplo `New Japan Pro Wrestling`, `2012` e `2015`.
5. A extensão abre a pesquisa avançada e preenche a promoção, a data inicial em 01/01 e a data final em 31/12. Confira os filtros e clique em **Search** no CAGEMATCH.

A extensão não envia a pesquisa por conta própria, não faz login, não contorna verificações do site e não chama a Oracle. O formulário do CAGEMATCH informa que uma pesquisa pode exibir no máximo 2.000 eventos; se ultrapassar esse limite, reduza o período ou refine os filtros.

## Instalação da integração de conferência na Oracle X3

Para a API autenticada que recebe as notas:

1. Extraia o ZIP do instalador na Oracle X3.
2. Entre na pasta extraída e execute `sudo bash install-cagematch-statistics.sh`.
3. O instalador valida os módulos Python, aplica o roteamento de duas ações autenticadas, compila o módulo e reinicia `jojo-okru-control-api.service`.
4. A instalação não tenta acessar o CAGEMATCH pela Oracle; a consulta é exportada no navegador e enviada à API em lote.

## Escopo e proteções

- A leitura dos rankings é feita apenas a partir da tabela pública que já está aberta no navegador.
- Não contorna o Sucuri, não faz login e não envia dados a terceiros.
- Não altera `api.py`, esquema ou linhas SQLite, nem aprovações antigas.
- A auditoria local da integração fica em `/var/lib/jojo-okru-control/cagematch_event_statistics_audit.json`.
- A conferência compara até 100 linhas exportadas por arquivo e valida até 20 candidatos por rodada.
- Notas já salvas são puladas; candidatos ambíguos não são importados automaticamente.
