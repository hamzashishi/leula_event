from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from . import services
from .serializers import (LoginSerializer, OtpRequestSerializer, OtpVerifySerializer,
                          RegisterSerializer, UserSerializer)


def _auth_response(user, http_status=status.HTTP_200_OK):
    return Response({**services.tokens_for(user), "user": UserSerializer(user).data}, status=http_status)


class _PublicView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]


class RegisterView(_PublicView):
    throttle_scope = "login"

    def post(self, request):
        s = RegisterSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        return _auth_response(s.save(), status.HTTP_201_CREATED)


class LoginView(_PublicView):
    throttle_scope = "login"

    def post(self, request):
        s = LoginSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        return _auth_response(services.authenticate_password(**s.validated_data))


class OtpRequestView(_PublicView):
    throttle_scope = "otp"

    def post(self, request):
        s = OtpRequestSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        services.request_login_code(s.validated_data["phone"])
        return Response({"detail": "If this number is registered, a code was sent."})


class OtpVerifyView(_PublicView):
    throttle_scope = "otp"

    def post(self, request):
        s = OtpVerifySerializer(data=request.data)
        s.is_valid(raise_exception=True)
        return _auth_response(services.verify_login_code(**s.validated_data))


class MeView(APIView):
    def get(self, request):
        return Response(UserSerializer(request.user).data)
