# JOJO CAGEMATCH Search Helper

Extensão Manifest V3 para Chrome/Opera/Edge. Preenche a pesquisa avançada de eventos do CAGEMATCH com empresa e intervalo anual.

## Instalação

1. Baixe o ZIP do diretório `browser-extensions/cagematch-search-helper` (ou extraia o repositório).
2. Abra `chrome://extensions` no Chrome/Opera ou `edge://extensions` no Edge.
3. Ative **Modo do desenvolvedor**.
4. Clique em **Carregar sem compactação** e selecione a pasta `cagematch-search-helper`.

## Uso

1. Clique no ícone **JOJO CAGEMATCH Search Helper**.
2. Digite o nome da empresa como aparece em Promotion (por exemplo, `New Japan Pro Wrestling`).
3. Informe ano inicial e final (por exemplo, 2012 e 2015).
4. Clique em **Preencher pesquisa avançada**.
5. A extensão abre a busca avançada, seleciona a empresa e preenche 1º de janeiro do ano inicial e 31 de dezembro do ano final.
6. Confira os campos e clique em **Search** no próprio CAGEMATCH.

A extensão não envia a pesquisa automaticamente e não faz login, scraping, bypass do Sucuri ou chamadas à Oracle. O CAGEMATCH informa que uma pesquisa pode exibir no máximo 2.000 eventos; refine a empresa/período quando necessário.

## Permissões

- `tabs`: abrir ou redirecionar para a tela de pesquisa avançada.
- Acesso ao domínio CAGEMATCH: preencher os campos do formulário na página aberta.

Todo o processamento ocorre localmente no navegador.
