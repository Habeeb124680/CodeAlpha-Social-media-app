# Create your models here.
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    # AbstractUser already gives us: username, email, password,
    # first_name, last_name, is_active, date_joined, etc.

    handle = models.CharField(max_length=30, unique=True)  # the @nova part
    display_name = models.CharField(max_length=50, blank=True)  # "Nova Reyes"
    bio = models.CharField(max_length=280, blank=True)
    avatar = models.ImageField(upload_to='avatars/', blank=True, null=True)

    def __str__(self):
        return self.handle


class Follow(models.Model):
    follower = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='following',
    )
    following = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='followers',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('follower', 'following')
        constraints = [
            models.CheckConstraint(
                condition=~models.Q(follower=models.F('following')),
                name='cannot_follow_self',
            )
        ]

    def __str__(self):
        return f"{self.follower.handle} follows {self.following.handle}"