# backend/model_loader/urls.py
from django.urls import path
from . import views

urlpatterns = [
    path('upload/', views.upload_model, name='upload_model'),
]
