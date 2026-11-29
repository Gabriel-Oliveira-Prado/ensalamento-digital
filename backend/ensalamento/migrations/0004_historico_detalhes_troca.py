import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models
from ensalamento.migration_operations import SchemaAwareOperation


class Migration(migrations.Migration):
    dependencies = [
        ('ensalamento', '0006_proteger_sobreposicoes_postgresql'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name='historico',
            name='dados_anteriores',
            field=models.JSONField(blank=True, default=dict),
        ),
        migrations.AddField(
            model_name='historico',
            name='dados_novos',
            field=models.JSONField(blank=True, default=dict),
        ),
    ]

    operations = [SchemaAwareOperation(operation) for operation in operations]
