# JOJO WATCH PARTY — links do anfitrião e sincronização explícita

Esta atualização é destinada exclusivamente ao servidor Oracle X3 que executa `/opt/jojo-okru-control`.
Não instale na VPS JOJOVENDAS.

## O que muda

- Somente o anfitrião daquela sala (ou um administrador) pode adicionar links externos à fila.
- Links externos são referências HTTPS públicas; o JOJO não recebe nem hospeda os bytes dos vídeos.
- A sincronização começa desligada. Ao enviar a primeira posição pelo botão de anfitrião, o servidor marca a sincronização como ativa e os amigos passam a ver a opção de acompanhar.
- Trocar o vídeo atual ou transferir o papel de anfitrião desativa a sincronização anterior.
- A coluna SQLite `sync_enabled` é adicionada automaticamente e de forma aditiva na inicialização do módulo; não requer SQL manual.

## Instalação na Oracle X3

Copie o ZIP de instalação para `/home/ubuntu` na Oracle X3 e execute:

```bash
cd /home/ubuntu
sudo apt-get install -y unzip
sudo rm -rf /home/ubuntu/jojo-watchparty-owner-sync
sudo mkdir -p /home/ubuntu/jojo-watchparty-owner-sync
sudo unzip -o JOJO_WATCHPARTY_OWNER_SYNC_PATCH_V2_4.zip -d /home/ubuntu/jojo-watchparty-owner-sync
cd /home/ubuntu/jojo-watchparty-owner-sync/JOJO_WATCHPARTY_OWNER_SYNC_PATCH_V2_4
python3 -m unittest discover -s tests -v
sudo python3 install_jojo_watchparty.py
```

O instalador cria backups dos arquivos alterados, valida a sintaxe Python e reverte os arquivos se alguma etapa de escrita/compilação falhar. Ele não reinicia o serviço automaticamente.

Depois de conferir a mensagem de sucesso, reinicie e confirme o serviço:

```bash
sudo systemctl restart jojo-okru-control-api.service
sudo systemctl is-active jojo-okru-control-api.service
sudo journalctl -u jojo-okru-control-api.service -n 50 --no-pager
```

Se a pré-verificação parar por divergência nas âncoras de `jojo_chat.py` ou `jojo_community.py`, não force a instalação: preserve o backup e envie a mensagem para revisão.
