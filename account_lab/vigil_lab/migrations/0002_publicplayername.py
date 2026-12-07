import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("vigil_lab", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="PublicPlayerName",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("display_name", models.CharField(max_length=24)),
                ("canonical_name", models.CharField(max_length=24, unique=True)),
                ("account", models.OneToOneField(on_delete=django.db.models.deletion.CASCADE,
                                               related_name="vigil_public_name", to=settings.AUTH_USER_MODEL)),
            ],
        ),
    ]
