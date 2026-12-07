# JOJO X3 — limite de corpo da análise CAGEMATCH

Este pacote corrige o HTTP 400 "Pedido inválido" ao analisar a exportação de 100 PPVs do CAGEMATCH.

## O que muda

- O corpo JSON pode ter até 512 KiB somente quando a ação termina em `ratings_cagematch_stats_scan`.
- Todas as outras ações de membro permanecem limitadas a 16 KiB.
- A leitura verifica o Content-Length real.
- Não altera `api.py`, banco SQLite, tabelas, membros, sessões ou aprovações.
- Nenhum SQL é executado.

## Instalar

Envie o ZIP para `/home/ubuntu` na Oracle X3 e execute:

```bash
cd /home/ubuntu
unzip -o jojo-cagematch-batch-limit-oracle.zip -d /home/ubuntu
cd /home/ubuntu/jojo-cagematch-batch-limit
sudo bash install-cagematch-batch-limit.sh
```

O instalador cria backup com data/hora, preserva proprietário e permissões, reinicia `jojo-okru-control-api.service` e restaura o arquivo anterior automaticamente se o serviço não voltar a ficar ativo.
