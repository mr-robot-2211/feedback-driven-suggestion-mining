# Generated migration for memory storage models

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('reviews', '0002_feedbacksession_prompt_is_active_and_more'),
    ]

    operations = [
        migrations.CreateModel(
            name='MemoryEntry',
            fields=[
                ('id', models.AutoField(primary_key=True, serialize=False)),
                ('entry_type', models.CharField(choices=[
                    ('extraction', 'Extraction'),
                    ('feedback', 'Feedback'),
                    ('cluster', 'Cluster'),
                    ('prompt_update', 'Prompt Update')
                ], max_length=20)),
                ('session_id', models.CharField(blank=True, db_index=True, max_length=255, null=True)),
                ('content', models.JSONField(default=dict, help_text='Stored content (review text, suggestion, feedback, etc.)')),
                ('text_content', models.TextField(blank=True, default='', help_text='Text content for embedding generation', null=True)),
                ('embedding_id', models.CharField(blank=True, help_text='ID in ChromaDB vector store', max_length=255, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True, db_index=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('expires_at', models.DateTimeField(blank=True, db_index=True, null=True)),
            ],
            options={
                'db_table': 'memory_entries',
                'ordering': ['-created_at'],
            },
        ),
        migrations.CreateModel(
            name='UserPreference',
            fields=[
                ('id', models.AutoField(primary_key=True, serialize=False)),
                ('session_id', models.CharField(db_index=True, max_length=255, unique=True)),
                ('preferences', models.JSONField(default=dict, help_text='User preferences dictionary')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'db_table': 'user_preferences',
                'ordering': ['-updated_at'],
            },
        ),
        migrations.AddIndex(
            model_name='memoryentry',
            index=models.Index(fields=['session_id', 'entry_type'], name='reviews_mem_session_type_idx'),
        ),
        migrations.AddIndex(
            model_name='memoryentry',
            index=models.Index(fields=['session_id', '-created_at'], name='reviews_mem_session_created_idx'),
        ),
        migrations.AddIndex(
            model_name='memoryentry',
            index=models.Index(fields=['expires_at'], name='reviews_mem_expires_idx'),
        ),
    ]

