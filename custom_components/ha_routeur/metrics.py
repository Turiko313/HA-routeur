"""Décodage des mesures OpenWrt sans dépendance au registre HA."""
from math import isfinite
import re

# clé, nom, unité. Une chaîne vide désigne un nombre sans unité.
METRICS = {
    "rx": ("Réception réseau", "Mbit/s"), "tx": ("Envoi réseau", "Mbit/s"),
    "cpu": ("Processeur", "%"), "ram": ("Mémoire utilisée", "%"),
    "temp": ("Température maximale", "°C"), "uptime": ("Durée de fonctionnement", "h"),
    "sessions": ("Connexions suivies", ""), "leases": ("Baux DHCP", ""),
    "latency": ("Latence WAN", "ms"), "stations": ("Appareils Wi-Fi", ""),
    "wifi24": ("Clients Wi-Fi 2,4 GHz", ""), "wifi5": ("Clients Wi-Fi 5 GHz", ""),
    "version": ("Version OpenWrt", None), "revision": ("Révision OpenWrt", None),
    "noyau": ("Noyau Linux", None), "cible": ("Plateforme", None),
    "libre_ko": ("Stockage libre", "MiB"), "total_ko": ("Capacité de stockage", "MiB"),
    "capacite": ("Limite de connexions", ""), "utilisation": ("Table des connexions", "%"),
    "nat": ("Redirections NAT chargées", ""), "nat_total": ("Redirections NAT configurées", ""),
    "wan_speed": ("Vitesse WAN", "Mbit/s"),
}
LINKS = {"dns":"DNS", "internet":"Connectivité WAN", "wan":"Lien WAN"}
for minutes in (1,5,15):
    METRICS[f"charge_{minutes}"] = (f"Charge sur {minutes} min","")
for key, band in (("24","2,4"), ("5","5")):
    METRICS["canal_"+key] = ("Canal Wi-Fi "+band+" GHz","")
    METRICS["largeur_"+key] = ("Largeur Wi-Fi "+band+" GHz","MHz")
for i in range(1,4):
    port = f"lan{i}"
    LINKS[port] = f"Lien LAN {i}"
    for suffix,label,unit in (("speed","Vitesse","Mbit/s"),("down","Réception","Mbit/s"),
                              ("up","Envoi","Mbit/s"),("ping","Latence","ms")):
        METRICS[port+"_"+suffix] = (f"{label} LAN {i}",unit)


def number(value):
    try:
        n = float(value)
        return n if isfinite(n) else None
    except (TypeError, ValueError, OverflowError):
        return None


def unpack(data):
    sys = data.get("systeme")
    sys = sys if isinstance(sys,dict) else {}
    values = {**data, **sys}
    attrs = {}
    for key in ("libre_ko","total_ko"):
        n = number(sys.get(key))
        values[key] = round(n/1024,2) if n is not None else None
    maximum = number(sys.get("capacite"))
    used = number(data.get("sessions"))
    if maximum and used is not None:
        values["utilisation"] = round(100*used/maximum,2)
    for k,v in zip(("charge_1","charge_5","charge_15"),str(sys.get("charge","")).split()):
        values[k] = v
    for k,v in zip(("canal_24","largeur_24","canal_5","largeur_5"),str(sys.get("canaux","")).split()):
        values[k] = v
    nat = sys.get("nat")
    if isinstance(nat,list):
        values["nat_total"] = len(nat)
        values["nat"] = sum(isinstance(x,dict) and x.get("active")==1 and
                            number(x.get("paquets")) is not None for x in nat)
        attrs["nat"] = {"redirections":nat}
    for i in range(1,4):
        p = f"lan{i}"
        attrs[p+"_speed"] = {"appareils":str(data.get(p+"_clients","")).splitlines()}
        attrs[p+"_ping"] = {"cible":data.get(p+"_target","")}
    wifi = data.get("wifi")
    if isinstance(wifi,dict):
        attrs["stations"] = {k:wifi.get(k,"") for k in ("b24","b5")}
    for k,(_,unit) in METRICS.items():
        v = values.get(k)
        yield k, (number(v) if unit is not None else (str(v)[:255] if v else None)), attrs.get(k,{})


def signal_map(data):
    wifi = data.get("wifi")
    result = {}
    if isinstance(wifi,dict):
        for band in ("24","5"):
            for row in str(wifi.get("b"+band,"")).splitlines():
                m = re.fullmatch(r"(.+?)\s+·\s+(-\d+) dBm",row)
                if m:
                    key = ("wifi"+band,m[1].casefold())
                    result[key] = int(m[2]) if key not in result else None
    return result
