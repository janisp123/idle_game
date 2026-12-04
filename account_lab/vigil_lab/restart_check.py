"""Check an acknowledged save across an actual disposable PostgreSQL restart."""
from django.db import connection
from django.test import Client

from .tests import account, login, save


def verified_fixture():
    if connection.vendor != "postgresql" or connection.settings_dict["NAME"] != "vigil_synthetic":
        raise RuntimeError("Only the disposable PostgreSQL fixture is supported.")


def acknowledge():
    verified_fixture()
    player = account("restart-a@example.test")
    browser = Client()
    login(browser, player.email)
    state = browser.get("/api/save/")
    if state.status_code != 200 or state.json()["revision"] != 0:
        raise AssertionError("Expected new synthetic account.")
    result = save(browser, state.json())
    if result.status_code != 200 or result.json() != {"revision": 1}:
        raise AssertionError("Save was not acknowledged.")
    if browser.post("/accounts/logout/").status_code != 302:
        raise AssertionError("Synthetic logout failed.")
    print("SYNTHETIC_SAVE_ACK revision=1")


def recover():
    verified_fixture()
    browser = Client()
    login(browser, "restart-a@example.test")
    result = browser.get("/api/save/")
    expected = {"arenaOnly": True, "managerVersion": 5, "settledAtMs": 1234567,
                "managerClock": None, "coins": 42}
    if result.status_code != 200 or result.json()["revision"] != 1 or result.json()["snapshot"] != expected:
        raise AssertionError("The fresh session did not read the full acknowledged save.")
    print("SYNTHETIC_SAVE_RESTORED_AFTER_POSTGRES_RESTART revision=1")
