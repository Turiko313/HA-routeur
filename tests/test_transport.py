"""Exercise the SSH transport with a local stub, without loading Home Assistant."""

import importlib
from pathlib import Path
import sys
from types import ModuleType, SimpleNamespace
import unittest
from unittest.mock import AsyncMock, MagicMock, patch


class TransportTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        package = ModuleType("test_router")
        package.__path__ = [
            str(Path(__file__).resolve().parents[1] / "custom_components" / "ha_routeur")
        ]
        self.key = MagicMock()
        self.key.get_fingerprint.return_value = "expected"
        self.ssh = SimpleNamespace(
            get_server_host_key=AsyncMock(return_value=self.key), connect=MagicMock()
        )
        with patch.dict(sys.modules, {"test_router": package, "asyncssh": self.ssh}):
            self.transport = importlib.import_module("test_router.transport")

        self.run_probe = AsyncMock()
        client = self.ssh.connect.return_value.__aenter__.return_value
        client.run = self.run_probe
        self.hass = SimpleNamespace(async_add_executor_job=AsyncMock(return_value="probe"))
        self.config = {
            "host": "router.invalid", "port": 22, "username": "fixture",
            "password": "dummy", "fingerprint": "expected",
        }

    async def test_untrusted_host_is_rejected_before_login(self):
        self.key.get_fingerprint.return_value = "unexpected"
        for key in (None, self.key):
            with self.subTest(key_present=key is not None):
                self.ssh.get_server_host_key.return_value = key
                with self.assertRaisesRegex(ValueError, "fingerprint"):
                    await self.transport.fetch(self.hass, self.config)
                self.ssh.connect.assert_not_called()
                self.run_probe.assert_not_awaited()

    async def test_timeout_and_invalid_inventory_then_recovery(self):
        valid = '{"source":"ax3600","inventory":[]}'
        self.run_probe.side_effect = [
            TimeoutError(), SimpleNamespace(stdout="{}"), SimpleNamespace(stdout=valid)
        ]
        with self.assertRaises(TimeoutError):
            await self.transport.fetch(self.hass, self.config)
        with self.assertRaisesRegex(ValueError, "payload"):
            await self.transport.fetch(self.hass, self.config)
        self.assertEqual(await self.transport.fetch(self.hass, self.config), valid)
        self.assertEqual(self.ssh.connect.return_value.__aexit__.await_count, 3)
        for login in self.ssh.connect.call_args_list:
            self.assertEqual(login.kwargs["known_hosts"], ([self.key], [], []))
            self.assertIsNone(login.kwargs["agent_path"])
            self.assertEqual(login.kwargs["client_keys"], [])
        self.run_probe.assert_awaited_with("sh -s", input="probe", check=True)
