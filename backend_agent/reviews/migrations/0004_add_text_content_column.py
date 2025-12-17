# Migration to add text_content column if it doesn't exist
from django.db import migrations, models
from django.db import connection


def add_text_content_column_if_missing(apps, schema_editor):
    """
    Safely add text_content column to memory_entries table if it doesn't exist.
    """
    try:
        with connection.cursor() as cursor:
            # Check if column exists by querying table_info
            cursor.execute("PRAGMA table_info(memory_entries)")
            columns = [row[1] for row in cursor.fetchall()]
            
            if 'text_content' not in columns:
                # Add the column using raw SQL
                cursor.execute(
                    "ALTER TABLE memory_entries ADD COLUMN text_content TEXT DEFAULT ''"
                )
                print("✓ Added text_content column to memory_entries table")
            else:
                print("✓ text_content column already exists")
    except Exception as e:
        print(f"Warning: Could not add column: {e}")
        # Don't fail the migration if there's an issue
        pass


def reverse_migration(apps, schema_editor):
    """Reverse migration - remove column if needed"""
    # We don't want to remove the column in reverse migration
    # as it might cause data loss
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('reviews', '0003_memory_storage'),
    ]

    operations = [
        migrations.RunPython(add_text_content_column_if_missing, reverse_migration),
        # Also update the model field to match
        migrations.AlterField(
            model_name='memoryentry',
            name='text_content',
            field=models.TextField(blank=True, default='', help_text='Text content for embedding generation', null=True),
        ),
    ]
