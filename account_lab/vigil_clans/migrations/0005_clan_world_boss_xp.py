from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("vigil_clans", "0004_member_roles_and_bans")]
    operations = [
        migrations.AddField(
            model_name="clan",
            name="world_boss_xp",
            field=models.PositiveBigIntegerField(default=0, db_default=0),
        ),
    ]
