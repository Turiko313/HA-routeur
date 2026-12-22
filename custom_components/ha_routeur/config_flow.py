"""Configuration du flux local."""
import voluptuous as vol
from homeassistant import config_entries
from . import DOMAIN


class RouterFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        errors = {}
        if user_input is not None:
            topic = user_input["topic"].strip()
            if topic and not any(c in topic for c in ("#", "+", "\0")):
                await self.async_set_unique_id(DOMAIN)
                self._abort_if_unique_id_configured()
                return self.async_create_entry(title="AX3600", data={"topic": topic})
            errors["base"] = "topic"
        return self.async_show_form(step_id="user", errors=errors,
            data_schema=vol.Schema({vol.Required("topic", default="openwrt/state"): str}))
