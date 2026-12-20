import os
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.test import Client, SimpleTestCase, override_settings


class PublicStaticAssetTests(SimpleTestCase):
    def setUp(self):
        self.directory = TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.base = Path(self.directory.name)
        self.play = self.base / "site" / "play"
        self.play.mkdir(parents=True)
        (self.play / "index.html").write_text("<main>Fixture game</main>")
        self.module = self.play / "fixture.mjs"
        self.module.write_bytes(b"export const version = 1;\n")
        (self.play / "fixture.css").write_bytes(b"body { color: green; }\n")
        (self.play / "fixture.svg").write_bytes(b'<svg xmlns="http://www.w3.org/2000/svg"/>')
        self.base_patch = patch("vigil_lab.views.BASE", self.base)
        self.base_patch.start()
        self.addCleanup(self.base_patch.stop)
        self.client = Client()

    def body(self, response):
        return b"".join(response.streaming_content) if response.streaming else response.content

    def assert_revalidation(self, response):
        directives = {part.strip() for part in response.headers["Cache-Control"].split(",")}
        self.assertTrue({"public", "no-cache", "must-revalidate"}.issubset(directives))
        self.assertNotIn("no-store", directives)
        self.assertNotIn("immutable", directives)
        self.assertNotIn("Last-Modified", response.headers)
        self.assertNotIn("Set-Cookie", response.headers)
        self.assertFalse(response.cookies)

    def test_public_assets_keep_bytes_and_mime_without_session_queries(self):
        for name, mime in (
            ("fixture.mjs", "text/javascript; charset=utf-8"),
            ("fixture.css", "text/css"),
            ("fixture.svg", "image/svg+xml"),
        ):
            with self.subTest(name=name):
                response = self.client.get("/lab-game/" + name)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.headers["Content-Type"], mime)
                self.assertEqual(self.body(response), (self.play / name).read_bytes())
                self.assert_revalidation(response)
                self.assertRegex(response.headers["ETag"], r'^"[0-9a-f]{64}"$')

    def test_repeat_get_reuses_body_after_etag_revalidation(self):
        first = self.client.get("/lab-game/fixture.mjs")
        self.assertEqual(self.body(first), self.module.read_bytes())
        tag = first.headers["ETag"]
        for supplied in (tag, "W/" + tag, '"other", ' + tag, "*"):
            with self.subTest(supplied=supplied):
                response = self.client.get("/lab-game/fixture.mjs", HTTP_IF_NONE_MATCH=supplied)
                self.assertEqual(response.status_code, 304)
                self.assertEqual(self.body(response), b"")
                self.assertEqual(response.headers["ETag"], tag)
                self.assert_revalidation(response)

    def test_changed_bytes_with_same_size_and_mtime_return_new_body(self):
        first = self.client.get("/lab-game/fixture.mjs")
        self.body(first)
        before = self.module.stat()
        old_tag = first.headers["ETag"]
        self.module.write_bytes(b"export const version = 2;\n")
        os.utime(self.module, ns=(before.st_atime_ns, before.st_mtime_ns))
        response = self.client.get(
            "/lab-game/fixture.mjs", HTTP_IF_NONE_MATCH=old_tag,
            HTTP_IF_MODIFIED_SINCE="Thu, 01 Jan 2099 00:00:00 GMT",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.body(response), self.module.read_bytes())
        self.assertNotEqual(response.headers["ETag"], old_tag)
        self.assert_revalidation(response)
        unchanged = self.client.get(
            "/lab-game/fixture.mjs", HTTP_IF_NONE_MATCH=response.headers["ETag"],
            HTTP_IF_MODIFIED_SINCE="Sat, 01 Jan 2000 00:00:00 GMT",
        )
        self.assertEqual(unchanged.status_code, 304)
        self.assertEqual(self.body(unchanged), b"")

    def test_timestamp_only_request_does_not_hide_preserved_timestamp_updates(self):
        response = self.client.get(
            "/lab-game/fixture.mjs", HTTP_IF_MODIFIED_SINCE="Thu, 01 Jan 2099 00:00:00 GMT",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.body(response), self.module.read_bytes())
        self.assert_revalidation(response)

    def test_head_has_same_validators_and_no_body(self):
        first = self.client.get("/lab-game/fixture.mjs")
        self.body(first)
        response = self.client.head("/lab-game/fixture.mjs")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.body(response), b"")
        self.assertEqual(response.headers["Content-Type"], first.headers["Content-Type"])
        self.assertEqual(response.headers["ETag"], first.headers["ETag"])
        self.assert_revalidation(response)
        unchanged = self.client.head("/lab-game/fixture.mjs", HTTP_IF_NONE_MATCH=first.headers["ETag"])
        self.assertEqual(unchanged.status_code, 304)
        self.assertEqual(self.body(unchanged), b"")
        self.assert_revalidation(unchanged)

    def test_unmodified_since_without_etag_does_not_reject_asset(self):
        for method in (self.client.get, self.client.head):
            for date in ("Sat, 01 Jan 2000 00:00:00 GMT", "Thu, 01 Jan 2099 00:00:00 GMT"):
                with self.subTest(method=method.__name__, date=date):
                    response = method("/lab-game/fixture.mjs", HTTP_IF_UNMODIFIED_SINCE=date)
                    self.assertEqual(response.status_code, 200)
                    expected = self.module.read_bytes() if method.__name__ == "get" else b""
                    self.assertEqual(self.body(response), expected)
                    self.assert_revalidation(response)

    def test_unmodified_since_does_not_override_matching_etag(self):
        first = self.client.get("/lab-game/fixture.mjs")
        self.body(first)
        tag = first.headers["ETag"]
        for method in (self.client.get, self.client.head):
            for date in ("Sat, 01 Jan 2000 00:00:00 GMT", "Thu, 01 Jan 2099 00:00:00 GMT"):
                with self.subTest(method=method.__name__, date=date):
                    response = method(
                        "/lab-game/fixture.mjs", HTTP_IF_NONE_MATCH=tag,
                        HTTP_IF_UNMODIFIED_SINCE=date,
                    )
                    self.assertEqual(response.status_code, 304)
                    self.assertEqual(self.body(response), b"")
                    self.assertEqual(response.headers["ETag"], tag)
                    self.assert_revalidation(response)

    def test_entity_tag_preconditions_remain_enforced(self):
        first = self.client.get("/lab-game/fixture.mjs")
        self.body(first)
        tag = first.headers["ETag"]
        for method in (self.client.get, self.client.head):
            for match, none_match, status in (
                ('"other"', tag, 412),
                ("W/" + tag, tag, 412),
                (tag, '"other"', 200),
                (tag, tag, 304),
            ):
                with self.subTest(method=method.__name__, match=match, none_match=none_match):
                    response = method(
                        "/lab-game/fixture.mjs", HTTP_IF_MATCH=match,
                        HTTP_IF_NONE_MATCH=none_match,
                        HTTP_IF_UNMODIFIED_SINCE="Sat, 01 Jan 2000 00:00:00 GMT",
                    )
                    self.assertEqual(response.status_code, status)
                    self.body(response)

    def test_public_and_closed_pilot_share_asset_policy(self):
        for urlconf in ("vigil_lab.public_urls", "vigil_lab.pilot_urls"):
            with self.subTest(urlconf=urlconf), override_settings(ROOT_URLCONF=urlconf):
                response = self.client.get("/lab-game/fixture.mjs")
                self.assertEqual(response.status_code, 200)
                self.assertEqual(self.body(response), self.module.read_bytes())
                self.assert_revalidation(response)

    def test_private_entry_and_guest_html_stay_uncacheable(self):
        for urlconf in ("vigil_lab.urls", "vigil_lab.public_urls", "vigil_lab.pilot_urls"):
            with self.subTest(urlconf=urlconf), override_settings(ROOT_URLCONF=urlconf):
                for suffix in ("", "?mode=guest"):
                    response = self.client.get("/lab-game/index.html" + suffix)
                    expected = 200 if suffix and urlconf != "vigil_lab.pilot_urls" else 302
                    self.assertEqual(response.status_code, expected)
                    self.assertIn("no-store", response.headers["Cache-Control"])
                    self.assertNotIn("ETag", response.headers)
                    self.body(response)
                save = self.client.get("/api/save/")
                self.assertEqual(save.status_code, 401)
                self.assertIn("no-store", save.headers["Cache-Control"])
                self.assertNotIn("ETag", save.headers)

    def test_missing_disallowed_and_traversal_paths_are_not_public_cached(self):
        (self.base / "private.mjs").write_bytes(b"private fixture")
        (self.play / "private.py").write_bytes(b"private fixture")
        for path in ("missing.mjs", "private.py", "../../private.mjs", "folder.css"):
            with self.subTest(path=path):
                (self.play / "folder.css").mkdir(exist_ok=True)
                response = self.client.get("/lab-game/" + path, HTTP_IF_NONE_MATCH="*")
                self.assertIn(response.status_code, (400, 404))
                self.assertNotIn(b"private fixture", self.body(response))
                self.assertNotIn("ETag", response.headers)
                self.assertNotIn("public", response.headers.get("Cache-Control", ""))

    def test_post_stays_disallowed(self):
        response = self.client.post("/lab-game/fixture.mjs")
        self.assertEqual(response.status_code, 405)
