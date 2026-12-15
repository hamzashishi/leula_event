from rest_framework import mixins, viewsets

from apps.common.permissions import IsSuperAdmin

from .models import Package
from .serializers import PackageSerializer


class PackageViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin,
                     mixins.UpdateModelMixin, viewsets.GenericViewSet):
    """Platform owner edits the four packages. They cannot be created or deleted via the API."""

    queryset = Package.objects.all().order_by("id")
    serializer_class = PackageSerializer
    permission_classes = [IsSuperAdmin]
    pagination_class = None
