from django.urls import path
from . import views

urlpatterns = [
    path('', views.index, name='index'),
    path('api/analyze', views.api_analyze, name='api_analyze'),
    path('api/health', views.health, name='health'),
    path('api/check-env', views.check_env, name='check_env'),
    path('api/tts', views.text_to_speech, name='text_to_speech'),
    path('history', views.show_history, name='show_history'),
]
