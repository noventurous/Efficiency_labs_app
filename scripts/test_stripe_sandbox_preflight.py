import unittest
from stripe_sandbox_preflight import validate_id, validate_catalog

class PreflightTest(unittest.TestCase):
    def test_catalog(self):
        product = dict(id="prod_fixture", livemode=False, active=True)
        price = dict(id="price_fixture", product="prod_fixture", livemode=False, active=True,
                     type="one_time", currency="cad", unit_amount=14900)
        self.assertTrue(validate_catalog(price, product, "price_fixture", "prod_fixture"))
        for change in (dict(livemode=True), dict(active=False), dict(type="recurring"),
                       dict(currency="usd"), dict(unit_amount=149), dict(product="prod_other")):
            with self.assertRaises(ValueError):
                validate_catalog({**price, **change}, product, "price_fixture", "prod_fixture")
        with self.assertRaises(ValueError):
            validate_catalog(price, {**product, "livemode": True}, "price_fixture", "prod_fixture")
    def test_key(self):
        self.assertEqual(validate_id("sk_test_fixture", "sk_test_"), "sk_test_fixture")
        for value in ("sk_live_fixture", "sk_test_a/b", "sk_test_", None):
            with self.assertRaises(ValueError):
                validate_id(value, "sk_test_")
if __name__ == "__main__":
    unittest.main()
