import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("metrics", Path(__file__).resolve().parents[1]/"custom_components/ha_routeur/metrics.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class Metrics(unittest.TestCase):
    def test_stats(self):
        rows = {k:v for k,v,_ in m.unpack({"sessions":10, "systeme":{
            "libre_ko":4096,"capacite":200, "canaux":"11 20 36 80", "charge":"0.02 0.1 0.5",
            "nat":[{"active":1,"paquets":0},{"active":0},{"active":1,"paquets":None}]}})}
        self.assertEqual((rows["nat"],rows["nat_total"]),(1,3))
        self.assertEqual((rows["utilisation"],rows["libre_ko"]),(5,4))
        self.assertEqual((rows["charge_15"],rows["largeur_5"]),(0.5,80))

    def test_no_fake_measurement(self):
        rows = {k:v for k,v,_ in m.unpack({"systeme":None,"lan2_down":"NaN","cpu":0})}
        self.assertIsNone(rows["nat"])
        self.assertIsNone(rows["lan2_down"])
        self.assertEqual(rows["cpu"],0)

    def test_radio(self):
        signals = m.signal_map({"wifi":{"b24":"a · -54 dBm\na · -60 dBm","b5":"A · -35 dBm"}})
        self.assertIsNone(signals["wifi24","a"])
        self.assertEqual(signals["wifi5","a"],-35)
