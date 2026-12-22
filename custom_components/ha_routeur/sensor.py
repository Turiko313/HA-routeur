"""Inventaire IP local par adresse MAC."""
import json
import logging
from datetime import timedelta
from homeassistant.components import persistent_notification
from homeassistant.helpers.storage import Store
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.components.sensor import SensorEntity
from homeassistant.core import callback
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.event import async_call_later
from . import DOMAIN
from .inventory import decode
from .metrics import METRICS, LINKS, unpack, signal_map
from pathlib import Path
from ipaddress import IPv4Address


def _aliases(path):
    try:
        values = json.loads(Path(path).read_text(encoding="utf-8"))
        return {key.lower(): (str(item["name"])[:63],str(IPv4Address(item["ip"])))
                for key,item in values.items()}
    except FileNotFoundError:
        return {}
    except (ValueError,TypeError,KeyError,OSError,AttributeError):
        logging.getLogger(__name__).warning("Alias réseau non valides")
        return {}


class Reading(SensorEntity):
    _attr_should_poll = False
    _attr_available = False
    _attr_has_entity_name = True

    @callback
    def update_value(self, value=None, attrs=None, available=False):
        if (self.native_value, self.extra_state_attributes, self.available) == (value, attrs, available):
            return
        self._attr_native_value = value
        self._attr_extra_state_attributes = attrs
        self._attr_available = available
        if self.hass and self.entity_id:
            self.async_write_ha_state()


class Inventory(Reading):
    _unrecorded_attributes = frozenset({"snapshot"})
    _attr_name = "Clients détectés"
    _attr_icon = "mdi:lan"

    def __init__(self, entry, router):
        self._attr_unique_id = entry.entry_id + "_clients"
        self._attr_device_info = dr.DeviceInfo(
            identifiers={(DOMAIN,entry.entry_id)} | router,
            name="AX3600", manufacturer="Xiaomi", model="AX3600")


class Address(Reading):
    _attr_name = "Adresse IP"
    _attr_icon = "mdi:ip-network-outline"

    def __init__(self, entry, mac, name, existing, parent_id):
        self._attr_unique_id = entry.entry_id + "_" + mac
        if existing:
            self._attr_name = name + " · Adresse IP"
            self._attr_device_info = dr.DeviceInfo(identifiers={(DOMAIN, entry.entry_id)})
            return
        self._attr_device_info = dr.DeviceInfo(
            identifiers={(DOMAIN, self._attr_unique_id)},
            connections={(dr.CONNECTION_NETWORK_MAC, mac)},
            name=name, via_device_id=parent_id)


async def async_setup_entry(hass, entry, async_add_entities):
    registry = dr.async_get(hass)
    parent = registry.async_get_or_create(config_entry_id=entry.entry_id,
        identifiers={(DOMAIN,entry.entry_id)},name="AX3600",manufacturer="Xiaomi",model="AX3600")
    count = Inventory(entry, set())
    entities = er.async_get(hass)

    def match(mac):
        others = [dev for dev in registry.async_get_devices(connections={(dr.CONNECTION_NETWORK_MAC,mac)})
                  if entry.entry_id != dev.config_entry_id and not dev.disabled_by]
        return others[0].id if len(others)==1 else None

    # Conserver aussi les identifiants des clients absents au redémarrage.
    for old in dr.async_entries_for_config_entry(registry, entry.entry_id):
        for kind,mac in old.connections:
            if kind != dr.CONNECTION_NETWORK_MAC or not match(mac):
                continue
            for addr in er.async_entries_for_device(entities,old.id,include_disabled_entities=True):
                if addr.platform==DOMAIN and addr.unique_id in (entry.entry_id+"_"+mac,entry.entry_id+"_signal_"+mac):
                    entities.async_update_entity(addr.entity_id,device_id=parent.id)

    async_add_entities([count])
    known = {}
    radios = {}
    cancel = None
    direct = "topic" not in entry.data
    alerts = entry.options.get("alerts", direct or not entities.async_get("automation.ax3600_nouvel_appareil_sur_le_reseau"))
    store = Store(hass, 1, DOMAIN + "." + entry.entry_id, private=True)
    history = await store.async_load() or {}
    seen = set(history.get("known", []))
    last = history.get("last")
    aliases = await hass.async_add_executor_job(_aliases, hass.config.path("ha_routeur_clients.json"))
    meters = {}
    for key,(label,unit) in METRICS.items():
        meter = Reading()
        meter._attr_name = label
        meter._attr_unique_id = entry.entry_id + "_" + key
        meter._attr_device_info = dr.DeviceInfo(identifiers={(DOMAIN,entry.entry_id)})
        if unit is not None:
            meter._attr_native_unit_of_measurement = unit or None
            meter._attr_state_class = "measurement"
        meter._attr_icon = "mdi:router-network"
        meters[key] = meter
    async_add_entities(list(meters.values()))

    @callback
    def stale(_):
        count.update_value()
        entry.runtime_data["values"] = {}
        for link in entry.runtime_data.get("links",{}).values():
            link.push(None)
        for sensor in [*known.values(), *meters.values(), *radios.values()]:
            sensor.update_value()

    @callback
    def receive(payload):
        nonlocal cancel, last
        try:
            rows = decode(payload)
            data = json.loads(payload)
        except (ValueError, TypeError):
            return
        if rows is None:
            return
        if cancel:
            cancel()
        cancel = async_call_later(hass, 120, stale)
        new = rows.keys() - seen
        if new and seen and alerts:
            for mac in sorted(new):
                name,ip,link = rows[mac]
                last = f"{name} · {ip or 'IP inconnue'} · {link}"
                persistent_notification.async_create(hass, last, title="Nouvel appareil réseau",
                    notification_id=DOMAIN+"_"+mac.replace(":",""))
        if new:
            seen.update(new)
            store.async_delay_save(lambda: {"known":sorted(seen), "last":last}, 5)
        for key,value,extra in unpack(data):
            meters[key].update_value(value, {"routeur_metric":key, **extra}, value is not None)
        entry.runtime_data["values"] = {key:data.get(key) for key in LINKS}
        for key,link_sensor in entry.runtime_data.get("links",{}).items():
            link_sensor.push(data.get(key))
        signals = signal_map(data)
        snapshot = {k:v for k,v in data.items() if k in (
            "cpu","ram","temp","uptime","rx","tx","sessions","leases","latency","systeme",
            "wifi","wifi24","wifi5","stations","dns","internet","wan","wan_speed")
            or k.startswith(("lan1","lan2","lan3"))}
        count.update_value(len(rows), {"routeur_role":"inventory","snapshot":snapshot,
                                      "alerts":alerts,"last_client":last}, True)
        added = []
        for mac,(name, ip, link) in rows.items():
            signal = signals.get((link,name.casefold()), signals.get((link,ip)))
            fixed = False
            if mac in aliases:
                name,static = aliases[mac]
                if not ip:
                    ip = static
                    fixed = True
            existing = match(mac)
            if mac not in known:
                known[mac] = Address(entry,mac,name,existing,parent.id)
                added.append(known[mac])
            if link.startswith("wifi") and mac not in radios:
                radio = Reading()
                radio._attr_unique_id = entry.entry_id + "_signal_" + mac
                radio._attr_name = (name+" · " if existing else "")+"Signal Wi-Fi"
                radio._attr_device_info = known[mac].device_info
                radio._attr_native_unit_of_measurement = "dBm"
                radio._attr_state_class = "measurement"
                radio._attr_icon = "mdi:wifi"
                radios[mac] = radio
                added.append(radio)
            if mac in radios:
                radios[mac].update_value(signal, {"client":name,"liaison":link,
                    "linked_device":existing}, signal is not None)
            known[mac].update_value(ip, {"routeur_role":"client","client":name,
                "liaison":link,"linked_device":existing,
                "adresse_statique_locale":fixed,"signal_dbm":signal,
                "qualite": ("Excellent" if signal>=-50 else "Très bon" if signal>=-60 else
                            "Bon" if signal>=-67 else "Moyen" if signal>=-75 else "Faible")
                            if signal is not None else None}, True)
        for mac in known.keys() - rows.keys():
            known[mac].update_value()
            if mac in radios:
                radios[mac].update_value()
        if added:
            async_add_entities(added)

    if direct:
        from .transport import fetch

        async def poll(_):
            try:
                payload = await fetch(hass, entry.data)
            except Exception:
                logging.getLogger(__name__).warning("Relevé SSH indisponible")
                return
            receive(payload)

        entry.async_on_unload(async_track_time_interval(hass, poll, timedelta(seconds=30)))
        entry.async_create_background_task(hass, poll(None), "AX3600 initial")
    else:
        from homeassistant.components import mqtt

        @callback
        def message(msg):
            if not msg.retain:
                receive(msg.payload)

        entry.async_on_unload(await mqtt.async_subscribe(hass, entry.data["topic"], message))
    entry.async_on_unload(lambda: cancel() if cancel else None)
