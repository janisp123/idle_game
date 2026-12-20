"""Conditional delivery of public game files at unversioned URLs."""
from copy import copy
from hashlib import file_digest

from django.utils.cache import get_conditional_response, patch_cache_control
from django.utils.http import quote_etag
from django.views.static import serve


def serve_public_asset(request, path, *, document_root):
    # Release copies can preserve mtimes. Use the actual bytes as the validator,
    # rather than allowing serve() to decide freshness from a timestamp alone.
    source_request = copy(request)
    source_request.META = request.META.copy()
    source_request.META.pop("HTTP_IF_MODIFIED_SINCE", None)
    source_request.META.pop("HTTP_IF_UNMODIFIED_SINCE", None)
    response = serve(source_request, path, document_root=document_root)
    stream = response.file_to_stream
    try:
        tag = quote_etag(file_digest(stream, "sha256").hexdigest())
        stream.seek(0)
        response.headers["ETag"] = tag
        del response.headers["Last-Modified"]
        if path.endswith(".mjs"):
            response.headers["Content-Type"] = "text/javascript; charset=utf-8"
        # These URLs are not content-addressed. Always revalidate, even when
        # unchanged; a matching ETag saves the response body, not the request.
        patch_cache_control(response, public=True, no_cache=True, must_revalidate=True)
        # Ignore date preconditions here too: this representation exposes only
        # a content ETag. Entity-tag preconditions retain Django's precedence.
        result = get_conditional_response(source_request, etag=tag, response=response)
    except Exception:
        stream.close()
        raise
    if result is not response:
        stream.close()
    return result
