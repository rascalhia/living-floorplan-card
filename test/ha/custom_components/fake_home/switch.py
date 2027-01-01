"""Luzes falsas, com um pequeno atraso para imitar um aparelho real."""
import asyncio

from homeassistant.components.switch import SwitchEntity


class FakeSwitch(SwitchEntity):
    _attr_should_poll = False
    _attr_is_on = False

    def __init__(self, entity_id):
        self.entity_id = entity_id
        self._attr_name = entity_id.split(".")[1]

    async def _set(self, on):
        await asyncio.sleep(0.3)
        self._attr_is_on = on
        self.async_write_ha_state()

    async def async_turn_on(self, **kwargs):
        await self._set(True)

    async def async_turn_off(self, **kwargs):
        await self._set(False)


async def async_setup_platform(hass, config, add, discovery=None):
    add([FakeSwitch(e) for e in config["entities"]])


from homeassistant.components.switch import PLATFORM_SCHEMA as BASE  # noqa: E402
import voluptuous as vol  # noqa: E402

PLATFORM_SCHEMA = BASE.extend({vol.Required("entities"): [str]})
