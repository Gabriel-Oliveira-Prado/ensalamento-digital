from drf_spectacular.extensions import OpenApiSerializerFieldExtension
from rest_framework import serializers


class RelacionamentoObjetoField(serializers.PrimaryKeyRelatedField):
    """Recebe um ID e representa o objeto com um serializer de leitura explícito."""

    def __init__(self, serializer_class, **kwargs):
        self.serializer_class = serializer_class
        super().__init__(**kwargs)

    def use_pk_only_optimization(self):
        return False

    def to_representation(self, value):
        return self.serializer_class(value, context=self.context).data


class RelacionamentoObjetoSchema(OpenApiSerializerFieldExtension):
    target_class = RelacionamentoObjetoField

    def map_serializer_field(self, auto_schema, direction):
        if direction == "request":
            return auto_schema._map_serializer_field(
                self.target, direction, bypass_extensions=True
            )
        serializer = self.target.serializer_class(context=self.target.context)
        return auto_schema.resolve_serializer(serializer, direction).ref
