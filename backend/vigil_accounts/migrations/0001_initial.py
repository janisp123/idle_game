import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models

class Migration(migrations.Migration):
    initial = True
    dependencies = [migrations.swappable_dependency(settings.AUTH_USER_MODEL)]
    operations = [
        migrations.CreateModel(name="PlayerSave", fields=[
            ("owner", models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, primary_key=True,
                                          serialize=False, to=settings.AUTH_USER_MODEL)),
            ("revision", models.PositiveBigIntegerField(default=0)),
            ("snapshot", models.TextField(blank=True, default="")),
            ("updated_at", models.DateTimeField(auto_now=True)),
        ]),
    ]
