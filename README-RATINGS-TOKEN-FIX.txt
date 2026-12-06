CORREÇÃO JOJO RATINGS — TOKEN DE PRÉVIA E SESSÃO ORACLE
Data: 06/12/2026

CAUSA
A Library envia dois tokens ao aprovar um lote:
- token: autorização temporária da prévia Ratings.
- member_token: sessão jm1_... do membro autenticado.

O backend antigo tentava validar o token da prévia como se fosse a sessão do membro. Por isso a Oracle respondia "Sessão inválida ou expirada".

INSTALAÇÃO NA ORACLE CORRETA
Use o MobaXterm conectado a ubuntu@x3-do-jojo.
NÃO execute na VPS instance-20261108-2101 da JOJOVendas.

1) Baixe o patcher para /tmp:

curl -fsSL "https://raw.githubusercontent.com/JOJOMDS11/wrestling-chronology-feed/main/patch_jojo_ratings_token_collision.py" -o /tmp/patch_jojo_ratings_token_collision.py

2) Aplique o patch. O script cria automaticamente um backup datado de jojo_chat.py:

sudo python3 /tmp/patch_jojo_ratings_token_collision.py /opt/jojo-okru-control/jojo_chat.py

3) Confira a sintaxe:

sudo python3 -m py_compile /opt/jojo-okru-control/jojo_chat.py

4) Reinicie somente a API Oracle:

sudo systemctl restart jojo-okru-control-api.service
sudo systemctl is-active jojo-okru-control-api.service

O último comando deve imprimir: active

O QUE ESTE PATCH NÃO FAZ
- Não altera a base SQLite.
- Não apaga notas, avaliações, membros ou sessões.
- Não amplia o prazo de validade das sessões.
- Não desativa a autenticação nem a exigência de administrador.
- Não toca na VPS JOJOVendas.

A Library passa a enviar member_token para autenticação da conta, mantendo token para a prévia temporária. A Oracle valida member_token e repassa o corpo original ao módulo Ratings, onde token continua sendo a prévia.
