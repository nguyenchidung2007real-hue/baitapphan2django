from django.db import models

class SentimentHistory(models.Model):
    text_input = models.TextField()
    label = models.CharField(max_length=50)
    score = models.CharField(max_length=10)
    suggestion = models.TextField(null=True, blank=True)
    aspects = models.JSONField(null=True, blank=True)
    emoji = models.CharField(max_length=10, null=True, blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.label} - {self.timestamp.strftime('%Y-%m-%d %H:%M')}"

