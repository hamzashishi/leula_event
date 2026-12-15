from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response

from apps.audit import services as audit
from apps.common.permissions import IsOrgAdminOrManager
from apps.events.selectors import visible_events

from . import services
from .models import CardDesign, CardTemplate, MediaAsset
from .serializers import (AssetUploadSerializer, CardDesignListSerializer, CardDesignSerializer,
                          CardTemplateSerializer, MediaAssetSerializer)


class CardDesignViewSet(viewsets.ModelViewSet):
    permission_classes = [IsOrgAdminOrManager]
    filterset_fields = ["event", "category"]
    pagination_class = None

    def get_queryset(self):
        return CardDesign.objects.filter(event__in=visible_events(self.request.user))

    def get_serializer_class(self):
        return CardDesignListSerializer if self.action == "list" else CardDesignSerializer

    def perform_create(self, serializer):
        v = serializer.validated_data
        design = services.create_design(self.request.user, v["event"], v["name"], v.get("category", "custom"), v["data"])
        serializer.instance = design

    def perform_update(self, serializer):
        serializer.validated_data.pop("event", None)  # a design never moves to another event
        design = serializer.save()
        audit.log(self.request.user, "card.updated", f"Saved card design '{design.name}'", target=design,
                  organization=design.organization)

    def perform_destroy(self, design):
        services.delete_design(self.request.user, design)

    @action(detail=True, methods=["post"])
    def primary(self, request, pk=None):
        design = services.set_primary(request.user, self.get_object())
        return Response(CardDesignListSerializer(design).data)


class CardTemplateViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, mixins.DestroyModelMixin,
                          viewsets.GenericViewSet):
    serializer_class = CardTemplateSerializer
    permission_classes = [IsOrgAdminOrManager]
    pagination_class = None

    def get_queryset(self):
        return CardTemplate.objects.filter(organization_id=self.request.user.organization_id)

    def perform_create(self, serializer):
        serializer.save(organization=self.request.user.organization, created_by=self.request.user)


class MediaAssetViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, mixins.DestroyModelMixin,
                        viewsets.GenericViewSet):
    permission_classes = [IsOrgAdminOrManager]
    parser_classes = [MultiPartParser, FormParser]
    filterset_fields = ["kind"]
    pagination_class = None

    def get_queryset(self):
        return MediaAsset.objects.filter(organization_id=self.request.user.organization_id)

    def get_serializer_class(self):
        return AssetUploadSerializer if self.action == "create" else MediaAssetSerializer

    def create(self, request, *args, **kwargs):
        s = AssetUploadSerializer(data=request.data, context={"request": request})
        s.is_valid(raise_exception=True)
        v = s.validated_data
        asset = services.save_asset(request.user, v["event"], v["kind"], v.get("name", ""), v["file"])
        return Response(MediaAssetSerializer(asset, context={"request": request}).data, status=201)

    def perform_destroy(self, asset):
        asset.image.delete(save=False)
        asset.delete()
