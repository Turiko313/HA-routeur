"""One router, either native SSH or a pre-existing MQTT relay."""
import voluptuous as vol
from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.helpers import selector
from . import DOMAIN


class RouterFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        return self.async_show_menu(step_id="user", menu_options=["ssh","mqtt"])

    async def async_step_ssh(self, user_input=None):
        errors = {}
        if user_input:
            from .transport import fetch
            try:
                await fetch(self.hass, user_input)
            except Exception as exc:
                errors["base"] = "fingerprint" if str(exc)=="fingerprint" else "cannot_connect"
            else:
                return self.async_create_entry(title="AX3600", data=user_input)
        return self.async_show_form(step_id="ssh", errors=errors, data_schema=vol.Schema({
            vol.Required("host"): str, vol.Required("port",default=22): vol.All(vol.Coerce(int),vol.Range(min=1,max=65535)),
            vol.Required("username",default="root"): str,
            vol.Required("fingerprint"): str,
            vol.Required("password"): selector.TextSelector(selector.TextSelectorConfig(type=selector.TextSelectorType.PASSWORD))}))

    async def async_step_mqtt(self, user_input=None):
        errors = {}
        if user_input:
            topic = user_input["topic"].strip()
            if "mqtt" not in self.hass.config.components:
                errors["base"] = "mqtt_missing"
            elif topic and not any(c in topic for c in ("#", "+", "\0")):
                return self.async_create_entry(title="AX3600", data={"topic":topic})
            else:
                errors["base"] = "topic"
        return self.async_show_form(step_id="mqtt", errors=errors,
            data_schema=vol.Schema({vol.Required("topic", default="openwrt/state"): str}))

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return Options()


class Options(config_entries.OptionsFlow):
    async def async_step_init(self, user_input=None):
        if user_input is not None:
            return self.async_create_entry(title="", data=user_input)
        return self.async_show_form(step_id="init",data_schema=vol.Schema({
            vol.Required("alerts", default=self.config_entry.options.get("alerts","topic" not in self.config_entry.data)): bool}))
