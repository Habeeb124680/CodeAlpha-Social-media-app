from django import forms
from django.contrib.auth.forms import UserCreationForm
from .models import User


class SignUpForm(UserCreationForm):
    email = forms.EmailField(required=True)

    class Meta:
        model = User
        fields = ('username', 'handle', 'display_name', 'email', 'password1', 'password2')

class EditProfileForm(forms.ModelForm):
    class Meta:
        model = User
        fields = ('display_name', 'bio', 'avatar')
        widgets = {
            'bio': forms.Textarea(attrs={'rows': 3, 'maxlength': 280}),
            'avatar': forms.FileInput(attrs={'id': 'avatarInput', 'accept': 'image/*', 'style': 'display:none;'}),
        }