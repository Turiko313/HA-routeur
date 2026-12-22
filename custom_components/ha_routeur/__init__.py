"""OpenWrt local dashboard."""
from pathlib import Path
from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.const import Platform

DOMAIN = "ha_routeur"
PLATFORMS = [Platform.SENSOR, Platform.BINARY_SENSOR]
PATH = "ha-routeur"


async def async_setup(hass, config):
    await hass.http.async_register_static_paths([
        StaticPathConfig("/ha-routeur-assets", str(Path(__file__).parent / "www"), False)
    ])
    return True


async def async_setup_entry(hass, entry):
    entry.runtime_data = {}
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    await panel_custom.async_register_panel(
        hass, frontend_url_path=PATH, webcomponent_name="ha-routeur-panel",
        sidebar_title="AX3600", sidebar_icon="mdi:router-wireless",
        module_url="/ha-routeur-assets/panel.js?v=2.1.2", require_admin=True,
        trust_external=True)
    entry.async_on_unload(entry.add_update_listener(reload_entry))
    return True


async def reload_entry(hass, entry):
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass, entry):
    if await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        frontend.async_remove_panel(hass, PATH)
        return True
    return False


async def async_remove_config_entry_device(hass, entry, device):
    """Autoriser uniquement les anciennes fiches réseau sans entité."""
    from homeassistant.helpers import entity_registry as er
    return (device.config_entry_id == entry.entry_id
            and (DOMAIN, entry.entry_id) not in device.identifiers
            and not er.async_entries_for_device(er.async_get(hass), device.id,
                                               include_disabled_entities=True))
