from rest_framework.routers import DefaultRouter

from .views import CardDesignViewSet, CardTemplateViewSet, MediaAssetViewSet

router = DefaultRouter()
router.register("cards", CardDesignViewSet, basename="card")
router.register("card-templates", CardTemplateViewSet, basename="card-template")
router.register("design-assets", MediaAssetViewSet, basename="design-asset")
urlpatterns = router.urls
