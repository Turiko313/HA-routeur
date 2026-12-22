"""Sanity checks for the Marketplace package."""
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
PACKAGE = ROOT / "custom_components" / "ha_routeur"


class Release(unittest.TestCase):
    def test_assets(self):
        manifest = json.loads((PACKAGE/"manifest.json").read_text())
        self.assertEqual(manifest["domain"], PACKAGE.name)
        for f in ["www/clients.js", "www/panel.js", "probe.sh", "config_flow.py"]:
            self.assertTrue((PACKAGE/f).is_file())

    def test_inventory(self):
        script = (PACKAGE/"probe.sh").read_text()
        self.assertIn((ROOT/"openwrt/inventory.sh").read_text().strip(), script)
        self.assertNotIn("192.168.", script)
        self.assertNotIn("uci set", script)

    def test_config(self):
        tr = json.loads((PACKAGE/"translations/fr.json").read_text(encoding="utf-8"))
        self.assertEqual(set(tr["config"]["step"]), {"user","ssh","mqtt"})
