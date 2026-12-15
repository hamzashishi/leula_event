from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import InvitationViewSet, generate_invitations

router = DefaultRouter()
router.register("invitations", InvitationViewSet, basename="invitation")
urlpatterns = [
    path("events/<int:event_id>/invitations/generate/", generate_invitations),
] + router.urls
