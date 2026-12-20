#!/usr/bin/env python3
"""Sube avisos-automaticos-profe-gabo.mp4 a YouTube y deja el primer comentario.
Uso: python3 subir_youtube.py [private|unlisted|public] [ISO8601 para programar, opcional]
Requiere YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN (entorno canal-youtube).
Solo usa la biblioteca estándar."""
import json, os, sys, urllib.parse, urllib.request
from pathlib import Path

DIR = Path(__file__).resolve().parent
VIDEO = DIR / "avisos-automaticos-profe-gabo.mp4"
privacy = sys.argv[1] if len(sys.argv) > 1 else "private"
publish_at = sys.argv[2] if len(sys.argv) > 2 else None

def section(md, start, stop):
    s = md.index(start) + len(start)
    return md[s:md.index(stop, s)].strip()

md = (DIR / "publicacion-redes.md").read_text(encoding="utf-8")
yt = md[md.index("## YouTube"):md.index("## TikTok")]
title = section(yt, "**Título** (máx. 100 caracteres):", "\n\n")
desc = section(yt, "**Descripción:**", "**Primer comentario")
comment = yt[yt.index("**Primer comentario (fijarlo):**") + 32:].strip()
assert len(title) <= 100, len(title)

def post(url, data, headers):
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    return urllib.request.urlopen(req)

tok = json.load(post("https://oauth2.googleapis.com/token", urllib.parse.urlencode({
    "client_id": os.environ["YT_CLIENT_ID"], "client_secret": os.environ["YT_CLIENT_SECRET"],
    "refresh_token": os.environ["YT_REFRESH_TOKEN"], "grant_type": "refresh_token"}).encode(),
    {"Content-Type": "application/x-www-form-urlencoded"}))["access_token"]
auth = {"Authorization": f"Bearer {tok}"}

status = {"privacyStatus": privacy, "selfDeclaredMadeForKids": False}
if publish_at:
    status.update(privacyStatus="private", publishAt=publish_at)
meta = {"snippet": {"title": title, "description": desc, "categoryId": "27",
                    "defaultLanguage": "es-419", "defaultAudioLanguage": "es-419",
                    "tags": ["Hoy No Circula", "contingencia ambiental", "CDMX", "Edomex", "Profe Gabo", "app gratis"]},
        "status": status}
data = VIDEO.read_bytes()
r = post("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
         json.dumps(meta).encode(), {**auth, "Content-Type": "application/json; charset=UTF-8",
         "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(len(data))})
up = r.headers["Location"]
req = urllib.request.Request(up, data=data, method="PUT",
                             headers={**auth, "Content-Type": "video/mp4"})
vid = json.load(urllib.request.urlopen(req, timeout=600))["id"]
print("VIDEO", vid, f"https://youtube.com/shorts/{vid}", privacy, publish_at or "")

try:
    c = json.load(post("https://www.googleapis.com/youtube/v3/commentThreads?part=snippet",
        json.dumps({"snippet": {"videoId": vid, "topLevelComment": {"snippet": {"textOriginal": comment}}}}).encode(),
        {**auth, "Content-Type": "application/json"}))
    print("COMENTARIO", c["id"])
except urllib.error.HTTPError as e:
    print("COMENTARIO no publicado:", e.code, e.read()[:300].decode(errors="replace"))
