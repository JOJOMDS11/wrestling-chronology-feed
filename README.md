# JOJO Library — PUSH P 2 · Web 1.9.35 CLEAN

Base única para produção e leitura técnica, com configurações públicas reais preservadas. Frontend estático GitHub Pages + backend Oracle separado. Não inclui o backend nem credenciais privadas. Leia [mapa Web](docs/MAPA_WEB.md), [relatório](docs/RELATORIO_LIMPEZA.md) e [implantação](docs/IMPLANTACAO.md). A versão de aplicação continua 1.9.35, pois a limpeza não altera o código dos módulos ativos.

Testes dos workflows: `python3 -m unittest discover -s scripts/tests -v`. Python 3.12 é utilizado no workflow de agenda. Testes de UI históricos em `tests/` podem exigir Node e Playwright/Chromium e não representam uma homologação real. Não execute automações com acesso de escrita em produção durante a auditoria.
