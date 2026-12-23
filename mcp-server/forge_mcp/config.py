from __future__ import annotations

import os
from dataclasses import dataclass
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

DEFAULT_REDIRECT_HOSTS = "claude.ai,claude.com,localhost,127.0.0.1"


@dataclass(frozen=True)
class Config:
    supabase_url: str
    publishable_key: str
    public_url: str | None
    timezone: ZoneInfo
    allowed_redirect_hosts: tuple[str, ...]

    @property
    def issuer_url(self) -> str:
        return f"{self.supabase_url}/auth/v1"


def load_config(env: dict[str, str] | None = None) -> Config:
    env = dict(os.environ) if env is None else env
    url = env.get("SUPABASE_URL", "").strip().rstrip("/")
    key = env.get("SUPABASE_PUBLISHABLE_KEY", "").strip()
    if not url or not key:
        raise RuntimeError("Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (see mcp-server/README.md).")
    if key.startswith("sb_secret_"):
        raise RuntimeError("SUPABASE_PUBLISHABLE_KEY must be the publishable key, never a secret key.")

    public_url = env.get("FORGE_PUBLIC_URL", "").strip().rstrip("/")
    if not public_url and env.get("VERCEL_PROJECT_PRODUCTION_URL"):
        public_url = f"https://{env['VERCEL_PROJECT_PRODUCTION_URL']}"
    if public_url and urlparse(public_url).scheme not in ("http", "https"):
        raise RuntimeError("FORGE_PUBLIC_URL must start with https:// (or http:// for local runs).")

    hosts = env.get("FORGE_ALLOWED_REDIRECT_HOSTS", DEFAULT_REDIRECT_HOSTS)
    return Config(
        supabase_url=url,
        publishable_key=key,
        public_url=public_url or None,
        timezone=ZoneInfo(env.get("FORGE_TIMEZONE", "Asia/Kolkata")),
        allowed_redirect_hosts=tuple(h.strip().lower() for h in hosts.split(",") if h.strip()),
    )
