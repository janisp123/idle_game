from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("vigil_pvp", "0001_queue")]
    operations = [
        migrations.AddField(model_name="ticket", name="roster", field=models.JSONField(null=True)),
        migrations.AddField(model_name="match", name="seed", field=models.PositiveBigIntegerField(default=0)),
        migrations.AddField(model_name="match", name="first_roster", field=models.JSONField(null=True)),
        migrations.AddField(model_name="match", name="second_roster", field=models.JSONField(null=True)),
        migrations.AddField(model_name="match", name="started_at", field=models.DateTimeField(null=True)),
        migrations.AddField(model_name="match", name="result", field=models.JSONField(null=True)),
    ]
