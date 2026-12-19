"""Lambda handler placeholders. Feature handlers will be added in Phases 2-8."""

from ..response import build_response


def health_handler(event=None, context=None):
    """Simple health check endpoint handler."""
    return build_response(200, {"status": "ok", "service": "warmconnect-backend"})
