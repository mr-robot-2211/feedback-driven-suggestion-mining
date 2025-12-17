from django.urls import path
from . import views

urlpatterns = [
    # Core workflow endpoints
    path('reviews/upload/', views.upload_csv, name='upload_csv'),
    path('reviews/process/', views.extract_suggestions, name='extract_suggestions'),
    path('reviews/feedback/', views.submit_feedback, name='submit_feedback'),
    
    # Data retrieval endpoints
    path('reviews/', views.get_reviews, name='get_reviews'),
    path('prompts/', views.get_prompts, name='get_prompts'),
    path('dashboard/', views.get_dashboard_data, name='get_dashboard_data'),
    path('models/', views.get_available_models, name='get_available_models'),
    
    # Memory management endpoints
    path('memory/preference/', views.set_memory_preference, name='set_memory_preference'),
    path('memory/stats/', views.get_memory_stats, name='get_memory_stats'),
    path('memory/data/', views.get_memory_data, name='get_memory_data'),
    path('memory/clear/', views.clear_memory, name='clear_memory'),
]
