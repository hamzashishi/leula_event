from django.urls import path

from .views import GateEventsView, ManifestView, SyncView, VerifyView

urlpatterns = [
    path("checkin/verify/", VerifyView.as_view()),
    path("checkin/sync/", SyncView.as_view()),
    path("gate/events/", GateEventsView.as_view()),
    path("gate/events/<int:event_id>/manifest/", ManifestView.as_view()),
]
