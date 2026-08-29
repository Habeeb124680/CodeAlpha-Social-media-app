from messaging.models import Message

def unread_notifications_count(request):
    if request.user.is_authenticated:
        notif_count = request.user.notifications.filter(is_read=False).count()
        message_count = Message.objects.filter(
            conversation__participants=request.user, is_read=False
        ).exclude(sender=request.user).count()
    else:
        notif_count = 0
        message_count = 0
    return {
        'unread_notifications_count': notif_count,
        'unread_messages_count': message_count,
    }