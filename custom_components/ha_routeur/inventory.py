"""Validation indépendante de Home Assistant."""
from ipaddress import IPv4Address
import json
import re


def decode(payload):
    data = json.loads(payload)
    if not isinstance(data, dict) or data.get("source") != "ax3600":
        return None
    rows = data.get("inventory")
    if not isinstance(rows, list) or len(rows) > 512:
        return None
    clients = {}
    for row in rows:
        if not isinstance(row, dict):
            continue
        mac = str(row.get("mac")).lower()
        link = str(row.get("link"))
        if not re.fullmatch(r"[a-f0-9][02468ace](?::[a-f0-9]{2}){5}", mac) or mac=="00:00:00:00:00:00":
            continue
        if not re.fullmatch(r"lan[1-9]|wifi24|wifi5", link):
            continue
        name = str(row.get("name", ""))
        if not re.fullmatch(r"[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,62}", name):
            name = "Client " + mac[-8:].replace(":", "").upper()
        try:
            ip = IPv4Address(str(row.get("ip")))
            value = str(ip) if ip.is_private and not (ip.is_loopback or ip.is_unspecified or ip.is_reserved) else None
        except ValueError:
            value = None
        clients[mac] = (name, value, link)
    return clients if clients or not rows else None
