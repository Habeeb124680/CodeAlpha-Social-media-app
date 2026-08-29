from django.urls import path
from . import views

urlpatterns = [
    path('', views.feed, name='feed'),
    path('explore/', views.explore, name='explore'),
    path('spaces/', views.spaces, name='spaces'),
    path('post/<int:post_id>/like/', views.toggle_like, name='toggle_like'),
    path('post/<int:post_id>/repost/', views.toggle_repost, name='toggle_repost'),
    path('post/create/', views.create_post, name='create_post'),
    path('post/<int:post_id>/delete/', views.delete_post, name='delete_post'),
    path('post/<int:post_id>/comments/', views.post_comments, name='post_comments'),
    path('post/<int:post_id>/comments/add/', views.add_comment, name='add_comment'),
    path('explore/<str:space_name>/', views.space_detail, name='space_detail'),
    path('search/', views.search, name='search'),
    path('notifications/', views.notifications, name='notifications'),
]