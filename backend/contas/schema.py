from rest_framework import serializers


class ErroApiSerializer(serializers.Serializer):
    erro = serializers.CharField()
    detalhe = serializers.CharField()
    campos = serializers.JSONField(required=False)


class LoginCredenciaisSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)


class TokenParSerializer(serializers.Serializer):
    access = serializers.CharField()
    refresh = serializers.CharField()


class RenovarCredenciaisSerializer(serializers.Serializer):
    refresh = serializers.CharField(write_only=True)


class TokenAcessoSerializer(serializers.Serializer):
    access = serializers.CharField()
