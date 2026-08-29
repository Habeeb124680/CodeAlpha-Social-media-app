from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth.decorators import login_required
from django.contrib.auth import get_user_model
from django.http import JsonResponse
from django.views.decorators.http import require_POST
from django.template.loader import render_to_string
from .models import Conversation, Message, MessageReaction
from posts.models import Notification

User = get_user_model()


@login_required
def inbox(request):
    conversations = request.user.conversations.prefetch_related('participants', 'messages').order_by('-created_at')

    unread_conversation_ids = set(
        Message.objects.filter(
            conversation__in=conversations, is_read=False
        ).exclude(sender=request.user).values_list('conversation_id', flat=True)
    )

    return render(request, 'messaging/inbox.html', {
        'conversations': conversations,
        'unread_conversation_ids': unread_conversation_ids,
    })


@login_required
def start_conversation(request, user_id):
    other_user = get_object_or_404(User, id=user_id)

    if other_user == request.user:
        return redirect('inbox')

    # Look for an existing 1-on-1 conversation between exactly these two people
    existing = Conversation.objects.filter(participants=request.user).filter(participants=other_user)
    conversation = existing.first()

    if not conversation:
        conversation = Conversation.objects.create()
        conversation.participants.add(request.user, other_user)

    return redirect('conversation_detail', conversation_id=conversation.id)


@login_required
def conversation_detail(request, conversation_id):
    conversation = get_object_or_404(Conversation, id=conversation_id, participants=request.user)
    other_user = conversation.other_participant(request.user)
    messages_qs = conversation.messages.select_related('sender')

    # Mark any messages sent TO this user (not by them) as read now that they're viewing the thread
    conversation.messages.exclude(sender=request.user).filter(is_read=False).update(is_read=True)

    return render(request, 'messaging/conversation.html', {
        'conversation': conversation,
        'other_user': other_user,
        'messages_list': messages_qs,
    })


@login_required
@require_POST
def send_message(request, conversation_id):
    conversation = get_object_or_404(Conversation, id=conversation_id, participants=request.user)
    text = request.POST.get('text', '').strip()
    reply_to_id = request.POST.get('reply_to')

    if not text:
        return JsonResponse({'error': 'Message cannot be empty.'}, status=400)

    reply_to = None
    if reply_to_id:
        reply_to = conversation.messages.filter(id=reply_to_id).first()

    message = Message.objects.create(
        conversation=conversation,
        sender=request.user,
        text=text,
        reply_to=reply_to,
    )

    for participant in conversation.participants.exclude(id=request.user.id):
        Notification.objects.create(
            recipient=participant,
            actor=request.user,
            verb='message',
            conversation=conversation,
        )

    html = render_to_string('messaging/_message.html', {
        'message': message,
        'request': request,
    })

    return JsonResponse({'html': html, 'message_id': message.id})


@login_required
def poll_messages(request, conversation_id):
    """Returns any messages newer than `after` (a message id), for lightweight polling."""
    conversation = get_object_or_404(Conversation, id=conversation_id, participants=request.user)
    after_id = request.GET.get('after', 0)

    new_messages = conversation.messages.select_related('sender').filter(id__gt=after_id)

    html = "".join(
        render_to_string('messaging/_message.html', {'message': m, 'request': request})
        for m in new_messages
    )
    last_id = new_messages.last().id if new_messages.exists() else int(after_id)

    return JsonResponse({'html': html, 'last_id': last_id})


@login_required
@require_POST
def toggle_message_reaction(request, message_id):
    message = get_object_or_404(Message, id=message_id, conversation__participants=request.user)
    emoji = request.POST.get('emoji', '').strip()

    if not emoji:
        return JsonResponse({'error': 'No emoji provided.'}, status=400)

    reaction, created = MessageReaction.objects.get_or_create(
        message=message,
        user=request.user,
        defaults={'emoji': emoji},
    )

    if not created:
        if reaction.emoji == emoji:
            # Same emoji clicked again — remove the reaction entirely
            reaction.delete()
        else:
            # Different emoji — swap it
            reaction.emoji = emoji
            reaction.save()

    html = render_to_string('messaging/_reactions.html', {
        'message': message,
    }, request=request)

    return JsonResponse({'html': html})


@login_required
@require_POST
def delete_message(request, message_id):
    message = get_object_or_404(Message, id=message_id, conversation__participants=request.user)

    if message.sender != request.user:
        return JsonResponse({'error': "You can't delete this message."}, status=403)

    message.is_deleted = True
    message.save()

    html = render_to_string('messaging/_message.html', {'message': message, 'request': request})
    return JsonResponse({'html': html})