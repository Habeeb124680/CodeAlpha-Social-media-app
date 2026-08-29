# Register your models here.
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User
from .models import User, Follow


class UserAdmin(BaseUserAdmin):
    fieldsets = BaseUserAdmin.fieldsets + (
        ('Profile', {'fields': ('handle', 'display_name', 'bio', 'avatar')}),
    )
    add_fieldsets = BaseUserAdmin.add_fieldsets + (
        ('Profile', {'fields': ('handle', 'display_name', 'bio', 'avatar')}),
    )
    list_display = ('username', 'handle', 'email', 'is_staff')


admin.site.register(User, UserAdmin)
admin.site.register(Follow)