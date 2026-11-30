import base64

from cryptography.hazmat.primitives.asymmetric import ec
from django.db import transaction
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import InscricaoWebPush
from .services.web_push import endpoint_web_push_valido


class ChavesWebPushSerializer(serializers.Serializer):
    p256dh = serializers.RegexField(r"\A[A-Za-z0-9_-]{87}\Z")
    auth = serializers.RegexField(r"\A[A-Za-z0-9_-]{22}\Z")

    def validate_p256dh(self, valor):
        try:
            chave = base64.urlsafe_b64decode(valor + "=")
            ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), chave)
        except ValueError as erro:
            raise serializers.ValidationError("Chave pública inválida.") from erro
        return valor


class InscricaoWebPushSerializer(serializers.Serializer):
    endpoint = serializers.URLField(max_length=1024)
    keys = ChavesWebPushSerializer()

    def validate_endpoint(self, valor):
        if not endpoint_web_push_valido(valor):
            raise serializers.ValidationError("Serviço Web Push não suportado.")
        return valor


class InscricaoWebPushView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Notificações"],
        request=InscricaoWebPushSerializer,
        responses={204: None, 409: None},
    )
    def post(self, request):
        serializer = InscricaoWebPushSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dados = serializer.validated_data
        with transaction.atomic():
            inscricao, criada = InscricaoWebPush.objects.select_for_update().get_or_create(
                endpoint=dados["endpoint"],
                defaults={"usuario": request.user, **dados["keys"]},
            )
            if not criada:
                if inscricao.usuario_id != request.user.pk:
                    return Response(status=status.HTTP_409_CONFLICT)
                inscricao.p256dh = dados["keys"]["p256dh"]
                inscricao.auth = dados["keys"]["auth"]
                inscricao.save(update_fields=["p256dh", "auth"])
        return Response(status=status.HTTP_204_NO_CONTENT)
