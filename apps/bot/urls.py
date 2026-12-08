from django.urls import path

from apps.bot.views import webhook_telegram

urlpatterns = [
    path("bot/webhook/", webhook_telegram, name="bot-webhook"),
]
