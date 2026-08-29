from django.urls import path
from . import views

urlpatterns = [
    path('', views.inbox, name='inbox'),
    path('start/<int:user_id>/', views.start_conversation, name='start_conversation'),
    path('<int:conversation_id>/', views.conversation_detail, name='conversation_detail'),
    path('<int:conversation_id>/send/', views.send_message, name='send_message'),
    path('<int:conversation_id>/poll/', views.poll_messages, name='poll_messages'),
    path('message/<int:message_id>/react/', views.toggle_message_reaction, name='toggle_message_reaction'),
    path('message/<int:message_id>/delete/', views.delete_message, name='delete_message'),
]