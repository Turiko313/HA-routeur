"""Inventaire IP local par adresse MAC."""
from homeassistant.components import mqtt
from homeassistant.components.sensor import SensorEntity
from homeassistant.core import callback
from homeassistant.helpers import device_registry as dr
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

    def __init__(self, entry, mac, name):
        self._attr_unique_id = entry.entry_id + "_" + mac
        self._attr_device_info = dr.DeviceInfo(
            identifiers={(DOMAIN, self._attr_unique_id)},
            connections={(dr.CONNECTION_NETWORK_MAC, mac)},
            name=name, via_device=(DOMAIN,entry.entry_id))


async def async_setup_entry(hass, entry, async_add_entities):
    router = {("mqtt", "openwrt_ax3600_lan")}
    if not dr.async_get(hass).async_get_device(identifiers=router):
        router = set()
    count = Inventory(entry, router)
    async_add_entities([count])
    known = {}
    cancel = None

    @callback
    def stale(_):
        count.update_value()
        for sensor in known.values():
            sensor.update_value()

    @callback
    def receive(msg):
        nonlocal cancel
        try:
            rows = decode(msg.payload)
        except (ValueError, TypeError):
            return
        if rows is None or msg.retain:
            return
        if cancel:
            cancel()
        cancel = async_call_later(hass, 120, stale)
        count.update_value(len(rows), {"routeur_role":"inventory"}, True)
        added = []
        for mac,(name, ip, link) in rows.items():
            if mac not in known:
                known[mac] = Address(entry, mac, name)
                added.append(known[mac])
            known[mac].update_value(ip, {"routeur_role":"client","client":name,"liaison":link}, True)
        for mac in known.keys() - rows.keys():
            known[mac].update_value()
        if added:
            async_add_entities(added)

    entry.async_on_unload(await mqtt.async_subscribe(hass, entry.data["topic"], receive))
    entry.async_on_unload(lambda: cancel() if cancel else None)
