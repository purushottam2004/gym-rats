"""Entry point for web hosting (Vercel's Python runtime serves `app`)."""

from forge_mcp.config import load_config
from forge_mcp.server import create_http_app

app = create_http_app(load_config())
