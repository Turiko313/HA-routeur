import importlib.util
import json
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("inventory", Path(__file__).resolve().parents[1]/"custom_components/ha_routeur/inventory.py")
inventory = importlib.util.module_from_spec(spec)
spec.loader.exec_module(inventory)
mac = "02:00:00:00:00:01"


def decode(*rows):
    return inventory.decode(json.dumps({"source":"ax3600","inventory":list(rows)}))


class InventoryTest(unittest.TestCase):
    def test_change(self):
        row = dict(mac=mac, link="lan1", name="Salon", ip="10.0.0.2")
        self.assertEqual(decode(row, dict(row, ip="10.0.0.3")), {mac:("Salon","10.0.0.3","lan1")})

    def test_unknown(self):
        self.assertEqual(decode(dict(mac=mac, link="wifi24", ip="-", name="<abc>"))[mac],("Client 000001",None,"wifi24"))

    def test_invalid(self):
        self.assertIsNone(decode(dict(mac="ff:00:00:00:00:01",link="wifi5")))
        self.assertIsNone(inventory.decode("{}"))
        self.assertEqual(decode(),{})

if __name__ == "__main__":
    unittest.main()
