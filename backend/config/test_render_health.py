from unittest.mock import patch

from django.db import DatabaseError
from django.test import TestCase, override_settings


@override_settings(ROOT_URLCONF="config.render_urls")
class RenderHealthTests(TestCase):
    def test_database_is_reachable_without_authentication(self):
        response = self.client.get("/healthz/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_database_failure_does_not_disclose_connection_details(self):
        with patch(
            "config.render_urls.connection.cursor",
            side_effect=DatabaseError("private host and credentials"),
        ):
            response = self.client.get("/healthz/")
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {"status": "unavailable"})

    def test_health_endpoint_rejects_writes(self):
        self.assertEqual(self.client.post("/healthz/").status_code, 405)
