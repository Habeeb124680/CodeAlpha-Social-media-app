from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth import login
from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from django.views.decorators.http import require_POST
from .forms import SignUpForm, EditProfileForm
from .models import User, Follow
from posts.models import Post, Like, Repost, Notification


def signup(request):
    if request.method == 'POST':
        form = SignUpForm(request.POST)
        if form.is_valid():
            user = form.save()
            login(request, user)  # log them in immediately after signup
            return redirect('feed')
    else:
        form = SignUpForm()
    return render(request, 'users/signup.html', {'form': form})


@login_required
@require_POST
def toggle_follow(request, user_id):
    target = get_object_or_404(User, id=user_id)

    if target == request.user:
        return JsonResponse({'error': "You can't follow yourself."}, status=400)

    follow, created = Follow.objects.get_or_create(follower=request.user, following=target)
    if not created:
        follow.delete()
        following = False
    else:
        following = True
        Notification.objects.create(recipient=target, actor=request.user, verb='follow')

    return JsonResponse({
        'following': following,
        'follower_count': target.followers.count(),
    })


def user_profile(request, handle):
    profile_user = get_object_or_404(User, handle=handle)

    authored_posts = Post.objects.filter(author=profile_user).select_related('space').prefetch_related('likes', 'reposts')

    feed_items = [
        {'post': post, 'reposted_by': None, 'quote_text': '', 'sort_time': post.created_at}
        for post in authored_posts
    ]

    profile_reposts = Repost.objects.filter(user=profile_user).select_related(
        'post', 'post__author', 'post__space'
    ).order_by('-created_at')

    for repost in profile_reposts:
        feed_items.append({
            'post': repost.post,
            'reposted_by': repost.user,
            'quote_text': repost.quote_text,
            'sort_time': repost.created_at,
        })

    feed_items.sort(key=lambda item: item['sort_time'], reverse=True)

    is_following = False
    liked_post_ids = set()
    reposted_post_ids = set()

    if request.user.is_authenticated:
        all_posts_on_page = [item['post'] for item in feed_items]
        if request.user != profile_user:
            is_following = request.user.following.filter(following=profile_user).exists()
        liked_post_ids = set(
            request.user.likes.filter(post__in=all_posts_on_page).values_list('post_id', flat=True)
        )
        reposted_post_ids = set(
            request.user.reposts.filter(post__in=all_posts_on_page).values_list('post_id', flat=True)
        )

    return render(request, 'users/profile.html', {
        'profile_user': profile_user,
        'feed_items': feed_items,
        'is_following': is_following,
        'follower_count': profile_user.followers.count(),
        'following_count': profile_user.following.count(),
        'liked_post_ids': liked_post_ids,
        'reposted_post_ids': reposted_post_ids,
    })


@login_required
def edit_profile(request):
    if request.method == 'POST':
        form = EditProfileForm(request.POST, request.FILES, instance=request.user)
        if form.is_valid():
            form.save()
            return redirect('user_profile', handle=request.user.handle)
    else:
        form = EditProfileForm(instance=request.user)

    return render(request, 'users/edit_profile.html', {'form': form})