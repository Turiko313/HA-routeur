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
                if addr.platform==DOMAIN and addr.unique_id==entry.entry_id+"_"+mac:
                    entities.async_update_entity(addr.entity_id,device_id=parent.id)

    async_add_entities([count])
    known = {}
    cancel = None
    direct = "topic" not in entry.data
    alerts = entry.options.get("alerts", direct or not entities.async_get("automation.ax3600_nouvel_appareil_sur_le_reseau"))
    store = Store(hass, 1, DOMAIN + "." + entry.entry_id, private=True)
    history = await store.async_load() or {}
    seen = set(history.get("known", []))
    last = history.get("last")
    meters = {}
    for key in ("rx","tx"):
        meter = Reading()
        meter._attr_name = "Réception réseau" if key=="rx" else "Envoi réseau"
        meter._attr_unique_id = entry.entry_id + "_" + key
        meter._attr_device_info = dr.DeviceInfo(identifiers={(DOMAIN,entry.entry_id)})
        meter._attr_native_unit_of_measurement = "Mbit/s"
        meter._attr_state_class = "measurement"
        meters[key] = meter
    async_add_entities(list(meters.values()))

    @callback
    def stale(_):
        count.update_value()
        for sensor in [*known.values(), *meters.values()]:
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
        for key,meter in meters.items():
            value = data.get(key)
            meter.update_value(value, {"routeur_metric":key}, isinstance(value,(int,float)))
        snapshot = {k:v for k,v in data.items() if k in (
            "cpu","ram","temp","uptime","rx","tx","sessions","leases","latency","systeme",
            "wifi","wifi24","wifi5","stations","dns","internet","wan","wan_speed")
            or k.startswith(("lan1","lan2","lan3"))}
        count.update_value(len(rows), {"routeur_role":"inventory","snapshot":snapshot,
                                      "alerts":alerts,"last_client":last}, True)
        added = []
        for mac,(name, ip, link) in rows.items():
            existing = match(mac)
            if mac not in known:
                known[mac] = Address(entry,mac,name,existing,parent.id)
                added.append(known[mac])
            known[mac].update_value(ip, {"routeur_role":"client","client":name,
                "liaison":link,"linked_device":existing}, True)
        for mac in known.keys() - rows.keys():
            known[mac].update_value()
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
