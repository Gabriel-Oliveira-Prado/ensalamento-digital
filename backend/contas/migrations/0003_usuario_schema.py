from django.db import migrations, models
from ensalamento.migration_operations import SchemaAwareOperation


class Migration(migrations.Migration):
    dependencies = [("contas", "0002_alter_usuario_managers")]
    operations = [
        migrations.AlterModelTable(name="usuario", table="usuario"),
        migrations.AddField(
            model_name="usuario",
            name="nome",
            field=models.CharField(blank=True, default="", max_length=150),
        ),
        migrations.AddField(
            model_name="usuario",
            name="matricula",
            field=models.CharField(blank=True, null=True, unique=True, max_length=20),
        ),
        migrations.AlterField(
            model_name="usuario",
            name="password",
            field=models.CharField(max_length=255, db_column="senha"),
        ),
        migrations.AlterField(
            model_name="usuario",
            name="tipo",
            field=models.CharField(
                max_length=20,
                db_column="tipo_conta",
                choices=[
                    ("PROFESSOR", "Professor"),
                    ("COORDENADOR", "Coordenador"),
                    ("ADMINISTRADOR", "Administrador"),
                ],
            ),
        ),
    ]

    operations = [SchemaAwareOperation(operation) for operation in operations]
