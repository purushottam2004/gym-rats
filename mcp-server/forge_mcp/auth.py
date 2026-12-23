"""Who is calling: token checks for the web server, saved login for local use."""

from __future__ import annotations

import asyncio
import base64
import getpass
import hashlib
import json
import os
import time
from pathlib import Path

import httpx2
from mcp.server.auth.provider import AccessToken
from mcp.server.mcpserver.exceptions import ToolError

from .config import Config

CACHE_SECONDS = 60


def _claims(token: str) -> dict:
    """Read a JWT's payload. Only used after Supabase has accepted the token."""
    try:
        payload = token.split(".")[1]
        return json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
    except (IndexError, ValueError):
        return {}


class SupabaseTokenVerifier:
    """Asks Supabase Auth whether a bearer token is a live user session."""

    def __init__(self, config: Config, http: httpx2.AsyncClient):
        self._config = config
        self._http = http
        self._cache: dict[str, tuple[float, AccessToken]] = {}

    async def verify_token(self, token: str) -> AccessToken | None:
        key = hashlib.sha256(token.encode()).hexdigest()
        now = time.time()
        hit = self._cache.get(key)
        if hit and hit[0] > now:
            return hit[1]
        response = await self._http.get(
            f"{self._config.issuer_url}/user",
            headers={"apikey": self._config.publishable_key, "Authorization": f"Bearer {token}"},
        )
        if response.status_code != 200:
            self._cache.pop(key, None)
            return None
        user_id = response.json().get("id")
        if not user_id:
            return None
        claims = _claims(token)
        access = AccessToken(
            token=token,
            client_id=claims.get("client_id") or "forge",
            scopes=[],
            expires_at=claims.get("exp"),
            subject=user_id,
        )
        if len(self._cache) > 1000:
            self._cache.clear()
        self._cache[key] = (min(now + CACHE_SECONDS, claims.get("exp") or now + CACHE_SECONDS), access)
        return access


def session_path() -> Path:
    base = os.environ.get("FORGE_MCP_HOME") or Path.home() / ".config" / "forge-mcp"
    return Path(base) / "session.json"


def _save_session(config: Config, body: dict) -> dict:
    session = {
        "supabase_url": config.supabase_url,
        "user_id": body["user"]["id"],
        "access_token": body["access_token"],
        "refresh_token": body["refresh_token"],
        "expires_at": time.time() + body.get("expires_in", 3600),
    }
    path = session_path()
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    temp = path.with_suffix(".tmp")
    with os.fdopen(os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as handle:
        json.dump(session, handle)
    temp.replace(path)
    return session


def _load_session(config: Config) -> dict:
    try:
        session = json.loads(session_path().read_text())
    except (FileNotFoundError, ValueError):
        session = {}
    if session.get("supabase_url") != config.supabase_url:
        raise ToolError("Not signed in. Run `python -m forge_mcp login` in a terminal.")
    return session


class LocalSession:
    """The login saved by `python -m forge_mcp login`, refreshed as it expires."""

    def __init__(self, config: Config, http: httpx2.AsyncClient):
        self._config = config
        self._http = http
        self._lock = asyncio.Lock()

    async def current(self) -> tuple[str, str]:
        async with self._lock:
            session = _load_session(self._config)
            if session["expires_at"] - 60 < time.time():
                response = await self._http.post(
                    f"{self._config.issuer_url}/token",
                    params={"grant_type": "refresh_token"},
                    headers={"apikey": self._config.publishable_key},
                    json={"refresh_token": session["refresh_token"]},
                )
                if response.status_code != 200:
                    raise ToolError("Sign-in expired. Run `python -m forge_mcp login` again.")
                session = _save_session(self._config, response.json())
            return session["access_token"], session["user_id"]


def login(config: Config) -> None:
    """Interactive: the password is typed here and never stored or shown to the agent."""
    email = input("Forge email: ").strip()
    password = getpass.getpass("Forge password: ")
    response = httpx2.post(
        f"{config.issuer_url}/token",
        params={"grant_type": "password"},
        headers={"apikey": config.publishable_key},
        json={"email": email, "password": password},
        timeout=30,
    )
    if response.status_code != 200:
        raise SystemExit("Sign-in failed. Check the email and password.")
    _save_session(config, response.json())
    print(f"Signed in. Session saved to {session_path()}")


def logout(config: Config) -> None:
    try:
        token = json.loads(session_path().read_text()).get("access_token")
        httpx2.post(
            f"{config.issuer_url}/logout",
            params={"scope": "local"},
            headers={"apikey": config.publishable_key, "Authorization": f"Bearer {token}"},
            timeout=30,
        )
    except (FileNotFoundError, ValueError, httpx2.HTTPError):
        pass
    session_path().unlink(missing_ok=True)
    print("Signed out.")
