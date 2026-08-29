from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from django.views.decorators.http import require_POST
from django.template.loader import render_to_string
from django.contrib.auth import get_user_model
from django.db.models import Count, Q

from .models import Post, Like, Repost, Comment, Space, Notification

User = get_user_model()


def feed(request):
    tab = request.GET.get('tab', 'for_you')

    posts_qs = Post.objects.select_related('author', 'space').prefetch_related('likes', 'reposts')
    reposts_qs = Repost.objects.select_related('user', 'post', 'post__author', 'post__space').order_by('-created_at')

    if tab == 'following' and request.user.is_authenticated:
        following_ids = request.user.following.values_list('following_id', flat=True)
        posts_qs = posts_qs.filter(author_id__in=following_ids)
        reposts_qs = reposts_qs.filter(user_id__in=following_ids)

    feed_items = [
        {'post': post, 'reposted_by': None, 'quote_text': '', 'sort_time': post.created_at}
        for post in posts_qs
    ]

    for repost in reposts_qs[:50]:
        feed_items.append({
            'post': repost.post,
            'reposted_by': repost.user,
            'quote_text': repost.quote_text,
            'sort_time': repost.created_at,
        })

    feed_items.sort(key=lambda item: item['sort_time'], reverse=True)

    if request.user.is_authenticated:
        liked_post_ids = set(
            Like.objects.filter(user=request.user, post__in=posts_qs).values_list('post_id', flat=True)
        )
        reposted_post_ids = set(
            Repost.objects.filter(user=request.user, post__in=posts_qs).values_list('post_id', flat=True)
        )
        already_following_ids = set(request.user.following.values_list('following_id', flat=True))
        suggested_users = User.objects.exclude(id=request.user.id).exclude(id__in=already_following_ids).exclude(handle='')[:3]
    else:
        liked_post_ids = set()
        reposted_post_ids = set()
        suggested_users = User.objects.exclude(handle='')[:3]

    return render(request, 'posts/feed.html', {
        'feed_items': feed_items,
        'liked_post_ids': liked_post_ids,
        'reposted_post_ids': reposted_post_ids,
        'suggested_users': suggested_users,
        'active_tab': tab,
    })


def explore(request):
    spaces = Space.objects.annotate(post_count=Count('posts')).order_by('-post_count')[:10]

    trending_posts = Post.objects.select_related('author', 'space').prefetch_related(
        'likes', 'reposts'
    ).annotate(
        engagement=Count('likes', distinct=True) + Count('reposts', distinct=True)
    ).order_by('-engagement', '-created_at')[:20]

    if request.user.is_authenticated:
        liked_post_ids = set(Like.objects.filter(user=request.user, post__in=trending_posts).values_list('post_id', flat=True))
        reposted_post_ids = set(Repost.objects.filter(user=request.user, post__in=trending_posts).values_list('post_id', flat=True))
    else:
        liked_post_ids = set()
        reposted_post_ids = set()

    return render(request, 'posts/explore.html', {
        'spaces': spaces,
        'trending_posts': trending_posts,
        'liked_post_ids': liked_post_ids,
        'reposted_post_ids': reposted_post_ids,
    })


def space_detail(request, space_name):
    space = get_object_or_404(Space, name=space_name)
    posts_qs = space.posts.select_related('author', 'space').prefetch_related('likes', 'reposts').order_by('-created_at')

    if request.user.is_authenticated:
        liked_post_ids = set(Like.objects.filter(user=request.user, post__in=posts_qs).values_list('post_id', flat=True))
        reposted_post_ids = set(Repost.objects.filter(user=request.user, post__in=posts_qs).values_list('post_id', flat=True))
    else:
        liked_post_ids = set()
        reposted_post_ids = set()

    return render(request, 'posts/space_detail.html', {
        'space': space,
        'posts': posts_qs,
        'liked_post_ids': liked_post_ids,
        'reposted_post_ids': reposted_post_ids,
    })


def spaces(request):
    all_spaces = Space.objects.annotate(post_count=Count('posts')).order_by('name')
    return render(request, 'posts/spaces.html', {'spaces': all_spaces})


@login_required
@require_POST
def toggle_like(request, post_id):
    post = get_object_or_404(Post, id=post_id)
    like, created = Like.objects.get_or_create(user=request.user, post=post)
    if not created:
        like.delete()
        liked = False
    else:
        liked = True
        if post.author != request.user:
            Notification.objects.create(recipient=post.author, actor=request.user, verb='like', post=post)
    return JsonResponse({'liked': liked, 'count': post.likes.count()})


@login_required
@require_POST
def toggle_repost(request, post_id):
    post = get_object_or_404(Post, id=post_id)
    quote_text = request.POST.get('quote_text', '').strip()

    repost, created = Repost.objects.get_or_create(
        user=request.user,
        post=post,
        defaults={'quote_text': quote_text},
    )

    if not created:
        # Already reposted — this click means "undo"
        repost.delete()
        return JsonResponse({'reposted': False, 'count': post.reposts.count()})

    if post.author != request.user:
        Notification.objects.create(recipient=post.author, actor=request.user, verb='repost', post=post)

    # New repost created — render it as a real feed item, just like create_post does,
    # so it can be inserted at the top of the feed immediately.
    html = render_to_string('posts/_post.html', {
        'post': post,
        'reposted_by': request.user,
        'quote_text': repost.quote_text,
        'liked_post_ids': set(),
        'reposted_post_ids': {post.id},
    }, request=request)

    return JsonResponse({'reposted': True, 'count': post.reposts.count(), 'html': html})

import re

@login_required
@require_POST
def create_post(request):
    text = request.POST.get('text', '').strip()
    image = request.FILES.get('image')
    space_name = request.POST.get('space', '').strip().lower().lstrip('#')

    if not text and not image:
        return JsonResponse({'error': 'Post cannot be empty.'}, status=400)

    if text and len(text) > 280:
        return JsonResponse({'error': 'Post is too long.'}, status=400)

    if space_name and not re.match(r'^[a-z0-9-]+$', space_name):
        return JsonResponse({'error': 'Spaces can only contain letters, numbers, and hyphens.'}, status=400)

    space = None
    if space_name:
        space, _ = Space.objects.get_or_create(name=space_name)

    post = Post.objects.create(author=request.user, text=text, image=image, space=space)

    html = render_to_string('posts/_post.html', {
        'post': post,
        'liked_post_ids': set(),
        'reposted_post_ids': set(),
    }, request=request)

    return JsonResponse({'html': html})

@login_required
@require_POST
def delete_post(request, post_id):
    post = get_object_or_404(Post, id=post_id)

    if post.author != request.user:
        return JsonResponse({'error': "You can't delete this post."}, status=403)

    post.delete()
    return JsonResponse({'deleted': True})


def post_comments(request, post_id):
    post = get_object_or_404(Post, id=post_id)
    comments = post.comments.select_related('author')
    html = render_to_string('posts/_comments_list.html', {'comments': comments}, request=request)
    return JsonResponse({'html': html, 'count': post.comments.count()})


@login_required
@require_POST
def add_comment(request, post_id):
    post = get_object_or_404(Post, id=post_id)
    text = request.POST.get('text', '').strip()

    if not text:
        return JsonResponse({'error': 'Comment cannot be empty.'}, status=400)

    comment = Comment.objects.create(post=post, author=request.user, text=text)

    if post.author != request.user:
        Notification.objects.create(recipient=post.author, actor=request.user, verb='comment', post=post)

    html = render_to_string('posts/_comment.html', {'comment': comment}, request=request)
    return JsonResponse({'html': html, 'count': post.comments.count()})


def search(request):
    query = request.GET.get('q', '').strip()
    search_term = query.lstrip('@')  # allow searching "@handle" or "handle" the same way

    users_results = []
    posts_results = []

    if search_term:
        users_results = User.objects.filter(
            Q(handle__icontains=search_term) | Q(display_name__icontains=search_term)
        ).exclude(handle='')[:10]

        posts_results = Post.objects.filter(
            text__icontains=search_term
        ).select_related('author', 'space').prefetch_related('likes', 'reposts')[:20]

    if request.user.is_authenticated:
        liked_post_ids = set(Like.objects.filter(user=request.user, post__in=posts_results).values_list('post_id', flat=True))
        reposted_post_ids = set(Repost.objects.filter(user=request.user, post__in=posts_results).values_list('post_id', flat=True))
    else:
        liked_post_ids = set()
        reposted_post_ids = set()

    return render(request, 'posts/search_results.html', {
        'query': query,
        'users_results': users_results,
        'posts_results': posts_results,
        'liked_post_ids': liked_post_ids,
        'reposted_post_ids': reposted_post_ids,
    })


@login_required
def notifications(request):
    notifs_qs = request.user.notifications.select_related('actor', 'post').order_by('-created_at')
    unread_ids = set(notifs_qs.filter(is_read=False).values_list('id', flat=True))
    notifs = notifs_qs[:50]

    # Mark everything as read now that the user is viewing this page
    request.user.notifications.filter(is_read=False).update(is_read=True)

    return render(request, 'posts/notifications.html', {
        'notifications': notifs,
        'unread_ids': unread_ids,
    })