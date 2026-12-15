from rest_framework.response import Response
from rest_framework.views import exception_handler


class DomainError(Exception):
    """A business-rule error that becomes a clean JSON response."""

    status = 400

    def __init__(self, code, message, status=None):
        super().__init__(message)
        self.code = code
        self.message = message
        if status:
            self.status = status


class PackageLimitError(DomainError):
    status = 403

    def __init__(self, message):
        super().__init__("package_limit", message, 403)


def api_exception_handler(exc, context):
    if isinstance(exc, DomainError):
        return Response({"error": {"code": exc.code, "message": exc.message}}, status=exc.status)
    return exception_handler(exc, context)
