#!/usr/bin/env python3
"""Fail-closed Oracle patch: separates the ratings preview token from the member session bearer."""
import argparse
import ast
import os
import shutil
import stat
import tempfile
import time
from pathlib import Path

MARKER = "# JOJO_RATINGS_PREVIEW_TOKEN_SEPARATION_V1"
ANCHOR = "            row=session(db,body.get('token'),now)\n"
REPLACEMENT = """            # JOJO_RATINGS_PREVIEW_TOKEN_SEPARATION_V1
            # Ratings approval carries two credentials: member_token authenticates
            # the JOJO account; token remains the temporary ratings-preview grant.
            session_token = (
                body.get('member_token')
                if action == 'community_mega21_ratings_approve'
                else body.get('token')
            )
            row=session(db,session_token,now)
"""


def patch_source(source):
    if MARKER in source:
        return source, False
    count = source.count(ANCHOR)
    if count != 1:
        raise RuntimeError(
            "PARADO sem alterar arquivos: esperado exatamente 1 ponto de autenticação, "
            "encontrado {}".format(count)
        )
    patched = source.replace(ANCHOR, REPLACEMENT, 1)
    ast.parse(patched)
    return patched, True


def main():
    parser = argparse.ArgumentParser(
        description="Separa o token de sessão Oracle do token temporário da prévia Ratings."
    )
    parser.add_argument(
        "target",
        nargs="?",
        default="/opt/jojo-okru-control/jojo_chat.py",
        help="Caminho do jojo_chat.py da Oracle",
    )
    args = parser.parse_args()
    target = Path(args.target).resolve()
    if not target.is_file():
        raise SystemExit("Arquivo não encontrado: {}".format(target))

    original = target.read_text(encoding="utf-8")
    try:
        patched, changed = patch_source(original)
    except (RuntimeError, SyntaxError) as exc:
        raise SystemExit(str(exc))

    if not changed:
        print("Patch já aplicado; nenhum arquivo alterado.")
        return

    original_stat = target.stat()
    backup = target.with_name(
        target.name + ".bak-ratings-token-" + time.strftime("%Y%m%d-%H%M%S")
    )
    shutil.copy2(str(target), str(backup))

    fd, temporary = tempfile.mkstemp(
        prefix=target.name + ".",
        suffix=".tmp",
        dir=str(target.parent),
    )
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as stream:
            stream.write(patched)
            stream.flush()
            os.fsync(stream.fileno())
        os.chmod(temporary, stat.S_IMODE(original_stat.st_mode))
        os.chown(temporary, original_stat.st_uid, original_stat.st_gid)
        os.replace(temporary, str(target))
        directory_fd = os.open(str(target.parent), os.O_RDONLY)
        try:
            os.fsync(directory_fd)
        finally:
            os.close(directory_fd)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)

    ast.parse(target.read_text(encoding="utf-8"))
    print("Patch aplicado:", target)
    print("Backup preservado:", backup)
    print("Sintaxe Python: OK")
    print("Banco SQLite: não alterado")
    print("Sessões existentes e prazo de validade: não alterados")
    print("Reinicie jojo-okru-control-api.service após conferir a sintaxe.")


if __name__ == "__main__":
    main()
