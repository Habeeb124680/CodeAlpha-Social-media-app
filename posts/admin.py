# Register your models here.
from django.contrib import admin
from .models import Post, Space, Like, Repost
from .models import Notification

admin.site.register(Post)
admin.site.register(Space)
admin.site.register(Like)
admin.site.register(Repost)
admin.site.register(Notification)
