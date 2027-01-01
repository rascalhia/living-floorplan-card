"""Ares-condicionados falsos."""
import voluptuous as vol

from homeassistant.components.climate import (
    PLATFORM_SCHEMA as BASE,
    ClimateEntity,
    ClimateEntityFeature,
    HVACMode,
)

PLATFORM_SCHEMA = BASE.extend({vol.Required("entities"): [str]})


class FakeClimate(ClimateEntity):
    _attr_should_poll = False
    _attr_hvac_modes = [HVACMode.OFF, HVACMode.COOL]
    _attr_hvac_mode = HVACMode.OFF
    _attr_supported_features = (
        ClimateEntityFeature.TARGET_TEMPERATURE
        | ClimateEntityFeature.TURN_ON
        | ClimateEntityFeature.TURN_OFF
    )
    _attr_native_temperature_unit = "°C"
    _attr_native_target_temperature = 23

    def __init__(self, entity_id):
        self.entity_id = entity_id
        self._attr_name = entity_id.split(".")[1]

    async def async_set_hvac_mode(self, hvac_mode):
        self._attr_hvac_mode = hvac_mode
        self.async_write_ha_state()

    async def async_turn_on(self):
        await self.async_set_hvac_mode(HVACMode.COOL)

    async def async_turn_off(self):
        await self.async_set_hvac_mode(HVACMode.OFF)

    async def async_set_temperature(self, **kwargs):
        self._attr_native_target_temperature = kwargs["temperature"]
        self.async_write_ha_state()


async def async_setup_platform(hass, config, add, discovery=None):
    add([FakeClimate(e) for e in config["entities"]])
