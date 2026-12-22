"""Disponibilité des liaisons et des contrôles réseau."""
from homeassistant.components.binary_sensor import BinarySensorEntity, BinarySensorDeviceClass
from homeassistant.helpers.device_registry import DeviceInfo
from . import DOMAIN
from .metrics import LINKS


class Link(BinarySensorEntity):
    _attr_has_entity_name = True
    _attr_should_poll = False
    _attr_device_class = BinarySensorDeviceClass.CONNECTIVITY
    _attr_available = False

    def __init__(self, entry, key, label):
        self._attr_name = label
        self._attr_unique_id = entry.entry_id + "_" + key
        self._attr_device_info = DeviceInfo(identifiers={(DOMAIN,entry.entry_id)})
        self._attr_extra_state_attributes = {"routeur_metric":key}

    def push(self, value):
        valid = value in (0,1)
        state = bool(value) if valid else None
        if self.available == valid and self.is_on == state:
            return
        self._attr_available = valid
        self._attr_is_on = state
        if self.hass and self.entity_id:
            self.async_write_ha_state()


async def async_setup_entry(hass, entry, async_add_entities):
    links = {k:Link(entry,k,v) for k,v in LINKS.items()}
    entry.runtime_data["links"] = links
    for k,item in links.items():
        item.push(entry.runtime_data.get("values",{}).get(k))
    async_add_entities(list(links.values()))
