"""The sign-in and approval page that Supabase sends people to when an app asks for access.

No third-party script runs on it: it calls Supabase Auth directly (the same
endpoints supabase-js uses) and keeps the session only in memory.
"""

from __future__ import annotations

import json
import secrets

from starlette.responses import HTMLResponse

from .config import Config

PAGE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Connect to Forge</title>
<style nonce="__NONCE__">
body{font:16px/1.5 system-ui,sans-serif;background:#F5F2EC;color:#1c1917;margin:0;padding:24px}
main{max-width:360px;margin:8vh auto}
input,button{font:inherit;box-sizing:border-box;width:100%;padding:12px;margin:6px 0;border-radius:8px;border:1px solid #a8a29e}
button{background:#1c1917;color:#F5F2EC;border-color:#1c1917}
button.quiet{background:transparent;color:#1c1917}
[hidden]{display:none}
</style></head><body><main>
<h1>Forge</h1>
<p id="status" role="status">Sign in to continue.</p>
<form id="login">
<input id="email" type="email" autocomplete="username" placeholder="Email" required>
<input id="password" type="password" autocomplete="current-password" placeholder="Password" required>
<button>Sign in</button>
</form>
<div id="consent" hidden>
<p><strong id="client"></strong> wants to read and change your Threads, habits, books, lifts, diet and Diary as <span id="who"></span>.</p>
<p>It will be sent to <strong id="host"></strong>.</p>
<button id="approve">Allow</button>
<button id="deny" class="quiet">Deny</button>
</div>
</main>
<script nonce="__NONCE__">
const config = __CONFIG__;
const $ = (id) => document.getElementById(id);
const say = (text) => { $('status').textContent = text; };
const id = new URLSearchParams(location.search).get('authorization_id');
let token = null;

async function auth(path, options = {}) {
  const headers = { apikey: config.key, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(config.url + '/auth/v1' + path, { ...options, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.msg || body.error_description || body.message || 'Request failed');
  return body;
}

function allowed(target) {
  try {
    const url = new URL(target);
    const loopback = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    return config.hosts.includes(url.hostname) && (url.protocol === 'https:' || loopback);
  } catch { return false; }
}

function go(target) {
  if (!allowed(target)) throw new Error('This request would send access to an unknown address, so it was stopped.');
  location.assign(target);
}

const authorization = () => '/oauth/authorizations/' + encodeURIComponent(id);

$('login').addEventListener('submit', async (event) => {
  event.preventDefault();
  say('Signing in...');
  try {
    token = null;
    const session = await auth('/token?grant_type=password', {
      method: 'POST',
      body: JSON.stringify({ email: $('email').value, password: $('password').value }),
    });
    token = session.access_token;
    $('password').value = '';
    const details = await auth(authorization());
    if (details.redirect_url) return go(details.redirect_url);
    if (!allowed(details.redirect_uri)) throw new Error('This app is not on the allowed list, so it was stopped.');
    $('client').textContent = details.client.name || 'An app';
    $('who').textContent = details.user.email;
    $('host').textContent = new URL(details.redirect_uri).host;
    $('login').hidden = true;
    $('consent').hidden = false;
    say('Only allow this if you started it just now.');
  } catch (error) { say(error.message); }
});

async function decide(action) {
  try {
    const result = await auth(authorization() + '/consent', { method: 'POST', body: JSON.stringify({ action }) });
    go(result.redirect_url);
  } catch (error) { say(error.message); }
}
$('approve').addEventListener('click', () => decide('approve'));
$('deny').addEventListener('click', () => decide('deny'));
if (!id) { $('login').hidden = true; say('Open this page from the app you are connecting.'); }
</script></body></html>
"""


def consent_page(config: Config) -> HTMLResponse:
    nonce = secrets.token_urlsafe(16)
    settings = json.dumps(
        {"url": config.supabase_url, "key": config.publishable_key, "hosts": config.allowed_redirect_hosts}
    ).replace("<", "\\u003c")
    csp = (
        f"default-src 'none'; script-src 'nonce-{nonce}'; style-src 'nonce-{nonce}'; "
        f"connect-src {config.supabase_url}; form-action 'none'; frame-ancestors 'none'; base-uri 'none'"
    )
    return HTMLResponse(
        PAGE.replace("__NONCE__", nonce).replace("__CONFIG__", settings),
        headers={
            "Content-Security-Policy": csp,
            "X-Frame-Options": "DENY",
            "Referrer-Policy": "no-referrer",
            "Cache-Control": "no-store",
        },
    )
