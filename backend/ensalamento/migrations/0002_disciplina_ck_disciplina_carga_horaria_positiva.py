from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("ensalamento", "0001_initial"),
    ]

    operations = [
        # This historical node was applied against the SQL-provisioned schema.
        # Its original file is unavailable, so preserve the recorded history
        # without applying or inventing a second schema change.
        migrations.RunPython(migrations.RunPython.noop, migrations.RunPython.noop),
    ]
