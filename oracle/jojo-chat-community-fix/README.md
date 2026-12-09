# JOJO X3 — atualização do chat e privacidade da Comunidade

Este pacote atualiza somente `/opt/jojo-okru-control/jojo_chat.py` na Oracle X3.

## O que corrige

- Membros normais e Elite recebem somente perfis online na lista de membros da Comunidade.
- Um membro normal/Elite não consegue abrir diretamente o perfil de outro membro offline.
- Owner/Admin continuam podendo consultar membros offline.
- Uma falha opcional na etapa de enriquecimento das mensagens não derruba a resposta do chat.
- Mensagens da caixa de entrada aceitam quebras de linha reais (incluindo ofertas formatadas), mantendo o limite existente de 1.200 caracteres e rejeitando outros caracteres de controle.
- Exceções inesperadas do chat voltam como JSON HTTP 500, em vez de fechar a conexão e aparecer como `Failed to fetch`.

## Instalar na Oracle X3

1. Envie o ZIP para `/home/ubuntu` pelo MobaXterm.
2. Execute:

```bash
cd /home/ubuntu
unzip -o jojo-chat-community-oracle.zip -d /home/ubuntu
cd /home/ubuntu/jojo-chat-community-fix
sudo bash install-jojo-chat-community-fix.sh
```

O instalador valida a sintaxe, cria um backup com data/hora no mesmo diretório, preserva proprietário/permissões do arquivo, substitui somente `jojo_chat.py` e reinicia `jojo-okru-control-api.service`.

Se o serviço não voltar a ficar ativo, o instalador restaura automaticamente o arquivo anterior e tenta reiniciar novamente.

## Escopo

- Não altera `api.py`.
- Não executa SQL.
- Na primeira conexão após a instalação, `jojo_chat.py` cria automaticamente as tabelas e índices da caixa de mensagens no SQLite existente. Não apaga nem substitui dados anteriores; não exige SQL manual.
- Não remove arquivos de backup.
- O banco SQLite continua no caminho `JOJO_CTL_DIR/live_chat.sqlite3` (padrão: `/var/lib/jojo-okru-control/live_chat.sqlite3`).
- São criadas automaticamente as tabelas `member_preferences_state`, `member_favorite_companies`, `member_favorite_shows`, `member_inbox_messages` e `member_inbox_recipients`, além dos índices de consulta.
- Não altera o PostgreSQL da JOJOVendas; não há migration PostgreSQL nem SQL para executar.
- Não remove arquivos de backup.
- Não altera configurações ou fontes.
