import os

from django.conf import settings
from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "vigil_lab.pilot_settings")
_app = get_wsgi_application()

if getattr(settings, "VIGIL_PUBLIC_CLANS", False):
    from vigil_clans.inactivity import start_worker

    def application(environ, start_response):
        # Start only after Gunicorn forks. No request runs a cleanup or supplies options.
        if environ.get("SERVER_SOFTWARE", "").lower().partition("/")[0] == "gunicorn":
            start_worker()
        return _app(environ, start_response)
else:
    application = _app
