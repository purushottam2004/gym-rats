"""python -m forge_mcp [login | logout | http | stdio]"""

from __future__ import annotations

import argparse
import os
from pathlib import Path
from urllib.parse import urlparse

from .config import load_config


def _load_dotenv() -> None:
    path = Path(__file__).resolve().parent.parent / ".env"
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        name, sep, value = line.strip().partition("=")
        if sep and not name.startswith("#"):
            os.environ.setdefault(name.strip(), value.strip().strip("\"'"))


def main() -> None:
    parser = argparse.ArgumentParser(prog="forge_mcp", description="Forge MCP server")
    parser.add_argument("command", nargs="?", default="stdio", choices=["stdio", "http", "login", "logout"])
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    _load_dotenv()
    if args.command == "http":
        os.environ.setdefault("FORGE_PUBLIC_URL", f"http://127.0.0.1:{args.port}")
    config = load_config()

    if args.command == "login":
        from .auth import login

        login(config)
    elif args.command == "logout":
        from .auth import logout

        logout(config)
    elif args.command == "http":
        import uvicorn

        from .server import create_http_app

        host = urlparse(config.public_url).hostname
        bind = host if host in ("127.0.0.1", "localhost") else "0.0.0.0"
        uvicorn.run(create_http_app(config), host=bind, port=args.port)
    else:
        from .server import build_server, http_client

        build_server(config, http_client(), web=False).run()


if __name__ == "__main__":
    main()
