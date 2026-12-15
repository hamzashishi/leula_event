from rest_framework.routers import DefaultRouter

from .views import EventViewSet, GateViewSet

router = DefaultRouter()
router.register("events", EventViewSet, basename="event")
router.register("gates", GateViewSet, basename="gate")
urlpatterns = router.urls
