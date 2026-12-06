from uuid import uuid4

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


def seed_gate(apps, schema_editor):
    apps.get_model("vigil_pvp", "QueueGate").objects.using(schema_editor.connection.alias).create(pk=1)


class Migration(migrations.Migration):
    initial = True
    dependencies = [migrations.swappable_dependency(settings.AUTH_USER_MODEL)]
    operations = [
        migrations.CreateModel(name="QueueGate", fields=[
            ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
            ("revision", models.PositiveBigIntegerField(default=0)),
        ]),
        migrations.RunPython(seed_gate, migrations.RunPython.noop),
        migrations.CreateModel(name="Match", fields=[
            ("id", models.UUIDField(default=uuid4, editable=False, primary_key=True, serialize=False)),
            ("created_at", models.DateTimeField(db_index=True)),
            ("first", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="+", to=settings.AUTH_USER_MODEL)),
            ("second", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="+", to=settings.AUTH_USER_MODEL)),
        ], options={"constraints": [models.CheckConstraint(
            condition=~models.Q(first=models.F("second")), name="vigil_pvp_distinct_accounts"
        )]}),
        migrations.CreateModel(name="Ticket", fields=[
            ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
            ("expires_at", models.DateTimeField(db_index=True)),
            ("match", models.ForeignKey(null=True, on_delete=django.db.models.deletion.CASCADE, related_name="tickets", to="vigil_pvp.match")),
            ("user", models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, to=settings.AUTH_USER_MODEL)),
        ]),
    ]
