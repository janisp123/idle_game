"""Browser policy for HTML responses from the dedicated Vigil app."""

# The game is intentionally embedded in its same-origin guest/account shell.
BASE_POLICY = "base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'self'"
# This preview must not block Turnstile or the game's inline import map. Keep
# violations in the browser developer console; do not send them to a collector.
SCRIPT_PREVIEW = "script-src 'self' https://challenges.cloudflare.com"


class BrowserPolicy:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        content_type = response.headers.get("Content-Type", "").partition(";")[0]
        if content_type.strip().lower() == "text/html":
            response.headers.setdefault("Content-Security-Policy", BASE_POLICY)
            response.headers.setdefault("Content-Security-Policy-Report-Only", SCRIPT_PREVIEW)
        return response
