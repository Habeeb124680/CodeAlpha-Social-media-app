// Read Django's CSRF token from cookies, for use in fetch() headers
function getCookie(name) {
  const match = document.cookie.match('(^|;)\\s*' + name + '\\s*=\\s*([^;]+)');
  return match ? match.pop() : '';
}
const csrftoken = getCookie('csrftoken');

// ---------------- Composer ----------------
const textarea = document.querySelector('.composer textarea');
const postBtn = document.querySelector('.compose-post');
const postList = document.getElementById('postList');

const imageBtn = document.getElementById('imageBtn');
const imageInput = document.getElementById('imageInput');
const imagePreview = document.getElementById('imagePreview');
const imagePreviewImg = document.getElementById('imagePreviewImg');
const removeImageBtn = document.getElementById('removeImageBtn');

const emojiBtn = document.getElementById('emojiBtn');
const emojiPicker = document.getElementById('emojiPicker');

const scheduleBtn = document.getElementById('scheduleBtn');

let selectedImageFile = null;

function updatePostButtonState() {
  const hasText = textarea && textarea.value.trim().length > 0;
  const hasImage = !!selectedImageFile;
  if (postBtn) postBtn.classList.toggle('ready', hasText || hasImage);
}

if (textarea && postBtn) {
  textarea.addEventListener('input', () => {
    textarea.style.height = 'auto';
    textarea.style.height = textarea.scrollHeight + 'px';
    updatePostButtonState();
  });
}

if (imageBtn && imageInput) {
  imageBtn.addEventListener('click', () => imageInput.click());

  imageInput.addEventListener('change', () => {
    const file = imageInput.files[0];
    if (!file) return;
    selectedImageFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
      imagePreviewImg.src = e.target.result;
      imagePreview.style.display = 'block';
    };
    reader.readAsDataURL(file);
    updatePostButtonState();
  });
}

if (removeImageBtn) {
  removeImageBtn.addEventListener('click', () => {
    selectedImageFile = null;
    imageInput.value = '';
    imagePreview.style.display = 'none';
    imagePreviewImg.src = '';
    updatePostButtonState();
  });
}

if (emojiBtn && emojiPicker) {
  emojiBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    emojiPicker.style.display = emojiPicker.style.display === 'grid' ? 'none' : 'grid';
  });

  emojiPicker.querySelectorAll('span').forEach(emoji => {
    emoji.addEventListener('click', () => {
      if (!textarea) return;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const text = textarea.value;
      textarea.value = text.slice(0, start) + emoji.textContent + text.slice(end);
      textarea.focus();
      textarea.selectionStart = textarea.selectionEnd = start + emoji.textContent.length;
      textarea.dispatchEvent(new Event('input'));
      emojiPicker.style.display = 'none';
    });
  });

  document.addEventListener('click', (e) => {
    if (!emojiPicker.contains(e.target) && e.target !== emojiBtn) {
      emojiPicker.style.display = 'none';
    }
  });
}

if (scheduleBtn) {
  scheduleBtn.addEventListener('click', () => {
    alert('Scheduling posts for later is coming soon!');
  });
}

if (textarea && postBtn) {
  postBtn.addEventListener('click', async () => {
    if (!postBtn.classList.contains('ready')) return;

    const url = postBtn.dataset.url;
    const text = textarea.value.trim();
    if (!url) return;
    if (!text && !selectedImageFile) return;

    const spaceInput = document.getElementById('spaceInput');
    const spaceValue = spaceInput ? spaceInput.value.trim() : '';

    postBtn.classList.remove('ready');
    const originalLabel = postBtn.textContent;
    postBtn.textContent = 'Posting...';

    try {
      const formData = new FormData();
      formData.append('text', text);
      if (spaceValue) formData.append('space', spaceValue);
      if (selectedImageFile) formData.append('image', selectedImageFile);

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'X-CSRFToken': csrftoken },
        body: formData,
      });

      if (response.status === 403) {
        window.location.href = '/login/';
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        alert(data.error || 'Something went wrong.');
        return;
      }

      insertFeedItem(data.html);

      textarea.value = '';
      textarea.style.height = 'auto';
      selectedImageFile = null;
      if (imageInput) imageInput.value = '';
      if (imagePreview) imagePreview.style.display = 'none';
      if (imagePreviewImg) imagePreviewImg.src = '';
      if (spaceInput) spaceInput.value = '';
    } catch (err) {
      console.error('Post creation failed:', err);
      alert('Could not create post. Please try again.');
    } finally {
      postBtn.textContent = originalLabel;
    }
  });
}

// Shared helper: insert a rendered feed item (post or quote-repost) at the
// top of the page and wire up its buttons — used by both post creation and
// quote reposting, since both return the same kind of rendered HTML.
function insertFeedItem(html) {
  if (!postList) return;
  const emptyMsg = postList.querySelector('p');
  if (emptyMsg && postList.children.length === 1) emptyMsg.remove();

  const before = new Set(postList.children);
  postList.insertAdjacentHTML('afterbegin', html);

  Array.from(postList.children).forEach(child => {
    if (!before.has(child) && child.classList.contains('post')) {
      attachPostActionListeners(child);
    }
  });
}

// ---------------- Tabs (For you / Following) ----------------
// Tabs are now real server-rendered links (see feed.html) — no JS needed here.

// ---------------- Quote-repost modal ----------------
const quoteModalOverlay = document.getElementById('quoteModalOverlay');
const quoteModalTextarea = document.getElementById('quoteModalTextarea');
const quoteModalCancel = document.getElementById('quoteModalCancel');
const quoteModalSubmit = document.getElementById('quoteModalSubmit');

let quoteModalUrl = null;

function openQuoteModal(url) {
  quoteModalUrl = url;
  if (quoteModalTextarea) quoteModalTextarea.value = '';
  if (quoteModalOverlay) quoteModalOverlay.style.display = 'flex';
  if (quoteModalTextarea) quoteModalTextarea.focus();
}

function closeQuoteModal() {
  quoteModalUrl = null;
  if (quoteModalOverlay) quoteModalOverlay.style.display = 'none';
}

if (quoteModalCancel) {
  quoteModalCancel.addEventListener('click', closeQuoteModal);
}

if (quoteModalOverlay) {
  quoteModalOverlay.addEventListener('click', (e) => {
    if (e.target === quoteModalOverlay) closeQuoteModal();
  });
}

if (quoteModalSubmit) {
  quoteModalSubmit.addEventListener('click', async () => {
    if (!quoteModalUrl) return;
    const quoteText = quoteModalTextarea.value.trim();

    try {
      const formData = new FormData();
      formData.append('quote_text', quoteText);

      const response = await fetch(quoteModalUrl, {
        method: 'POST',
        headers: { 'X-CSRFToken': csrftoken },
        body: formData,
      });

      if (response.status === 403) {
        window.location.href = '/login/';
        return;
      }

      const data = await response.json();

      document.querySelectorAll('.repost-trigger[data-post-id]').forEach(trigger => {
        if (quoteModalUrl.includes(`/${trigger.dataset.postId}/repost/`)) {
          trigger.classList.toggle('reposted', data.reposted);
          const countEl = trigger.querySelector('.count');
          if (countEl) countEl.textContent = data.count;
        }
      });

      if (data.reposted && data.html) {
        insertFeedItem(data.html);
      }

      closeQuoteModal();
    } catch (err) {
      console.error('Quote repost failed:', err);
    }
  });
}

// ---------------- Comment modal ----------------
const commentModalOverlay = document.getElementById('commentModalOverlay');
const commentsList = document.getElementById('commentsList');
const commentModalTextarea = document.getElementById('commentModalTextarea');
const commentModalSubmit = document.getElementById('commentModalSubmit');
const commentModalCancel = document.getElementById('commentModalCancel');

let commentModalPostId = null;
let commentModalTriggerBtn = null;

async function loadComments(url) {
  if (!commentsList) return;
  commentsList.innerHTML = '<p class="no-comments">Loading...</p>';
  try {
    const response = await fetch(url);
    const data = await response.json();
    commentsList.innerHTML = data.html;
    commentsList.scrollTop = commentsList.scrollHeight;
  } catch (err) {
    console.error('Failed to load comments:', err);
  }
}

function openCommentModal(commentBtn) {
  commentModalPostId = commentBtn.dataset.postId;
  commentModalTriggerBtn = commentBtn;
  if (commentModalTextarea) commentModalTextarea.value = '';
  if (commentModalOverlay) commentModalOverlay.style.display = 'flex';
  loadComments(commentBtn.dataset.commentsUrl);
}

function closeCommentModal() {
  commentModalPostId = null;
  commentModalTriggerBtn = null;
  if (commentModalOverlay) commentModalOverlay.style.display = 'none';
}

if (commentModalCancel) {
  commentModalCancel.addEventListener('click', closeCommentModal);
}

if (commentModalOverlay) {
  commentModalOverlay.addEventListener('click', (e) => {
    if (e.target === commentModalOverlay) closeCommentModal();
  });
}

if (commentModalSubmit) {
  commentModalSubmit.addEventListener('click', async () => {
    if (!commentModalTriggerBtn) return;
    const text = commentModalTextarea.value.trim();
    if (!text) return;

    const addUrl = commentModalTriggerBtn.dataset.addCommentUrl;

    try {
      const formData = new FormData();
      formData.append('text', text);

      const response = await fetch(addUrl, {
        method: 'POST',
        headers: { 'X-CSRFToken': csrftoken },
        body: formData,
      });

      if (response.status === 403) {
        window.location.href = '/login/';
        return;
      }

      const data = await response.json();

      if (data.error) {
        alert(data.error);
        return;
      }

      commentsList.insertAdjacentHTML('beforeend', data.html);
      commentsList.scrollTop = commentsList.scrollHeight;
      commentModalTextarea.value = '';

      document.querySelectorAll(`.post-action.comment[data-post-id="${commentModalPostId}"]`).forEach(btn => {
        const countEl = btn.querySelector('.count');
        if (countEl) countEl.textContent = data.count;
      });
    } catch (err) {
      console.error('Add comment failed:', err);
    }
  });
}

// ---------------- Per-post action buttons (like, repost, comment, share, delete) ----------------
function attachPostActionListeners(postEl) {
  const undoRepostBtn = postEl.querySelector('.undo-repost-btn');
  const likeBtn = postEl.querySelector('.post-action.like');
  const repostTrigger = postEl.querySelector('.repost-trigger');
  const repostMenu = postEl.querySelector('.repost-menu');
  const repostPlainBtn = postEl.querySelector('.repost-plain-btn');
  const repostQuoteBtn = postEl.querySelector('.repost-quote-btn');
  const commentBtn = postEl.querySelector('.post-action.comment');
  const shareBtn = postEl.querySelector('.post-action.share');
  const menuBtn = postEl.querySelector('.post-menu-btn');
  const menu = postEl.querySelector('.post-menu');
  const deleteBtn = postEl.querySelector('.post-delete-btn');

  if (likeBtn) {
    likeBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const url = likeBtn.dataset.url;
      if (!url) return;
      try {
        const response = await fetch(url, { method: 'POST', headers: { 'X-CSRFToken': csrftoken } });
        if (response.status === 403) { window.location.href = '/login/'; return; }
        const data = await response.json();
        likeBtn.classList.toggle('liked', data.liked);
        const countEl = likeBtn.querySelector('.count');
        if (countEl) countEl.textContent = data.count;
      } catch (err) {
        console.error('Like request failed:', err);
      }
    });
  }

  if (repostTrigger && repostMenu) {
    repostTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      document.querySelectorAll('.repost-menu.open').forEach(m => {
        if (m !== repostMenu) m.classList.remove('open');
      });
      repostMenu.classList.toggle('open');
    });
  }

  if (repostPlainBtn) {
    repostPlainBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const url = repostPlainBtn.dataset.url;
      if (!url) return;
      if (repostMenu) repostMenu.classList.remove('open');

      try {
        const formData = new FormData();
        formData.append('quote_text', '');

        const response = await fetch(url, {
          method: 'POST',
          headers: { 'X-CSRFToken': csrftoken },
          body: formData,
        });

        if (response.status === 403) { window.location.href = '/login/'; return; }
        const data = await response.json();

        if (repostTrigger) {
          repostTrigger.classList.toggle('reposted', data.reposted);
          const countEl = repostTrigger.querySelector('.count');
          if (countEl) countEl.textContent = data.count;
        }

        if (data.reposted && data.html) {
          insertFeedItem(data.html);
        }
      } catch (err) {
        console.error('Repost request failed:', err);
      }
    });
  }

  if (repostQuoteBtn) {
    repostQuoteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (repostMenu) repostMenu.classList.remove('open');
      openQuoteModal(repostQuoteBtn.dataset.url);
    });
  }

  if (undoRepostBtn) {
    undoRepostBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const url = undoRepostBtn.dataset.url;
      if (!url) return;
      if (menu) menu.classList.remove('open');

      try {
        const formData = new FormData();
        formData.append('quote_text', '');

        const response = await fetch(url, {
          method: 'POST',
          headers: { 'X-CSRFToken': csrftoken },
          body: formData,
        });

        if (response.status === 403) { window.location.href = '/login/'; return; }
        const data = await response.json();

        document.querySelectorAll('.repost-trigger[data-post-id]').forEach(trigger => {
          if (url.includes(`/${trigger.dataset.postId}/repost/`)) {
            trigger.classList.toggle('reposted', data.reposted);
            const countEl = trigger.querySelector('.count');
            if (countEl) countEl.textContent = data.count;
          }
        });

        let sibling = postEl.previousElementSibling;
        while (sibling && (sibling.classList.contains('repost-label') || sibling.classList.contains('quote-text-wrap'))) {
          const toRemove = sibling;
          sibling = sibling.previousElementSibling;
          toRemove.remove();
        }
        postEl.remove();
      } catch (err) {
        console.error('Undo repost failed:', err);
      }
    });
  }

  if (commentBtn) {
    commentBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openCommentModal(commentBtn);
    });
  }

  if (shareBtn) {
    shareBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      try {
        await navigator.clipboard.writeText(window.location.href);
        const original = shareBtn.style.color;
        shareBtn.style.color = 'var(--electric)';
        setTimeout(() => { shareBtn.style.color = original; }, 600);
      } catch (err) {
        console.error('Could not copy link:', err);
      }
    });
  }

  if (menuBtn && menu) {
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      document.querySelectorAll('.post-menu.open').forEach(m => {
        if (m !== menu) m.classList.remove('open');
      });
      menu.classList.toggle('open');
    });
  }

  if (deleteBtn) {
    deleteBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const confirmed = confirm('Delete this post? This cannot be undone.');
      if (!confirmed) return;

      const url = deleteBtn.dataset.url;
      if (!url) return;

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'X-CSRFToken': csrftoken },
        });

        if (response.status === 403) {
          alert("You can't delete this post.");
          return;
        }

        const data = await response.json();

        if (data.deleted) {
          postEl.remove();
        }
      } catch (err) {
        console.error('Delete request failed:', err);
      }
    });
  }
}

document.querySelectorAll('.post').forEach(attachPostActionListeners);

// Close any open post menu or repost menu when clicking anywhere outside it
document.addEventListener('click', (e) => {
  document.querySelectorAll('.post-menu.open, .repost-menu.open').forEach(menu => {
    const trigger = menu.previousElementSibling;
    const clickedTrigger = trigger && trigger.contains(e.target);
    if (!menu.contains(e.target) && !clickedTrigger) {
      menu.classList.remove('open');
    }
  });
});

// ---------------- Follow/Unfollow toggle ----------------
document.querySelectorAll('.follow-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    const url = btn.dataset.url;
    if (!url) return;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'X-CSRFToken': csrftoken },
      });

      if (response.status === 403) {
        window.location.href = '/login/';
        return;
      }

      const data = await response.json();

      if (data.error) {
        alert(data.error);
        return;
      }

      if (data.following) {
        btn.textContent = 'Following';
        btn.classList.add('following');
      } else {
        btn.textContent = 'Follow';
        btn.classList.remove('following');
      }
    } catch (err) {
      console.error('Follow request failed:', err);
    }
  });
});

// ---------------- Sidebar "Post" button ----------------
const sidebarPostBtn = document.querySelector('.post-btn');

if (sidebarPostBtn) {
  sidebarPostBtn.addEventListener('click', () => {
    const composerTextarea = document.querySelector('.composer textarea');
    if (composerTextarea) {
      composerTextarea.scrollIntoView({ behavior: 'smooth', block: 'center' });
      composerTextarea.focus();
    } else {
      window.location.href = '/';
    }
  });
}

// ---------------- Brand click — toggle the collapsed nav-links list ----------------
const brand = document.querySelector('.brand');
const navLinks = document.querySelector('.nav-links');

if (brand && navLinks) {
  brand.addEventListener('click', () => {
    const isVisible = navLinks.style.display === 'block';
    navLinks.style.display = isVisible ? 'none' : 'block';
  });
}

// ---------------- Profile menu toggle (logged-in mini-profile) ----------------
const miniProfile = document.getElementById('miniProfile');
const profileMenu = document.getElementById('profileMenu');

if (miniProfile && profileMenu) {
  miniProfile.addEventListener('click', (e) => {
    if (profileMenu.contains(e.target)) return;
    profileMenu.classList.toggle('open');
  });

  document.addEventListener('click', (e) => {
    if (!miniProfile.contains(e.target)) {
      profileMenu.classList.remove('open');
    }
  });
}

// ---------------- Edit profile: live avatar preview ----------------
const avatarInput = document.getElementById('avatarInput');
const avatarPreview = document.getElementById('avatarPreview');
const avatarPreviewInitial = document.getElementById('avatarPreviewInitial');

if (avatarInput && avatarPreview) {
  avatarInput.addEventListener('change', () => {
    const file = avatarInput.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      avatarPreview.src = e.target.result;
      avatarPreview.style.display = 'block';
      if (avatarPreviewInitial) avatarPreviewInitial.style.display = 'none';
    };
    reader.readAsDataURL(file);
  });
}

// ---------------- Messaging: send, reply, react, delete, context menu, lightweight polling ----------------
const messageThread = document.getElementById('messageThread');
const messageInput = document.getElementById('messageInput');
const sendMessageBtn = document.getElementById('sendMessageBtn');
const replyPreviewBanner = document.getElementById('replyPreviewBanner');
const replyPreviewAuthor = document.getElementById('replyPreviewAuthor');
const replyPreviewText = document.getElementById('replyPreviewText');
const cancelReplyBtn = document.getElementById('cancelReplyBtn');
const messageContextMenu = document.getElementById('messageContextMenu');
const contextReplyBtn = document.getElementById('contextReplyBtn');
const contextDeleteBtn = document.getElementById('contextDeleteBtn');

let replyingToId = null;
let contextMenuTargetBubble = null;

if (messageThread && messageInput && sendMessageBtn) {
  const conversationId = messageThread.dataset.conversationId;

  function scrollThreadToBottom() {
    messageThread.scrollTop = messageThread.scrollHeight;
  }
  scrollThreadToBottom();

  function setReplyTarget(bubble) {
    replyingToId = bubble.dataset.messageId;
    if (replyPreviewAuthor) replyPreviewAuthor.textContent = bubble.dataset.senderName;
    if (replyPreviewText) replyPreviewText.textContent = bubble.dataset.text.slice(0, 60);
    if (replyPreviewBanner) replyPreviewBanner.style.display = 'flex';
    messageInput.focus();
  }

  function clearReplyTarget() {
    replyingToId = null;
    if (replyPreviewBanner) replyPreviewBanner.style.display = 'none';
  }

  if (cancelReplyBtn) {
    cancelReplyBtn.addEventListener('click', clearReplyTarget);
  }

  // Right-click on any message bubble opens our own menu instead of the browser's
  messageThread.addEventListener('contextmenu', (e) => {
    const bubble = e.target.closest('.message-bubble');
    if (!bubble) return; // let the default menu show for anything that isn't a message

    e.preventDefault();
    contextMenuTargetBubble = bubble;

    // Only the sender of a message can delete it
    if (contextDeleteBtn) {
      contextDeleteBtn.style.display = bubble.dataset.isMine === '1' ? 'block' : 'none';
    }

    if (messageContextMenu) {
      messageContextMenu.style.display = 'block';
      // clientX/clientY (viewport-relative) match this menu's position:fixed —
      // pageX/pageY (page-relative) would place it off-screen once the thread is scrolled.
      const menuWidth = 140;
      const x = Math.min(e.clientX, window.innerWidth - menuWidth - 10);
      const y = Math.min(e.clientY, window.innerHeight - 200);
      messageContextMenu.style.left = `${x}px`;
      messageContextMenu.style.top = `${y}px`;
    }
  });

  if (contextReplyBtn) {
    contextReplyBtn.addEventListener('click', () => {
      if (contextMenuTargetBubble) setReplyTarget(contextMenuTargetBubble);
      if (messageContextMenu) messageContextMenu.style.display = 'none';
    });
  }

  if (contextDeleteBtn) {
    contextDeleteBtn.addEventListener('click', async () => {
      if (messageContextMenu) messageContextMenu.style.display = 'none';
      if (!contextMenuTargetBubble) return;

      const confirmed = confirm('Delete this message? This cannot be undone.');
      if (!confirmed) return;

      const url = contextMenuTargetBubble.dataset.deleteUrl;
      if (!url) return;

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'X-CSRFToken': csrftoken },
        });

        if (response.status === 403) {
          alert("You can't delete this message.");
          return;
        }

        const data = await response.json();
        if (data.html) {
          contextMenuTargetBubble.outerHTML = data.html;
        }
      } catch (err) {
        console.error('Delete message failed:', err);
      }
    });
  }

  document.addEventListener('click', () => {
    if (messageContextMenu) messageContextMenu.style.display = 'none';
  });

  // Quick-react emoji row inside the right-click menu
  const contextEmojiSpans = messageContextMenu
    ? messageContextMenu.querySelectorAll('.context-emoji-row span')
    : [];

  contextEmojiSpans.forEach(span => {
    span.addEventListener('click', async () => {
      if (!contextMenuTargetBubble) return;
      const reactUrl = contextMenuTargetBubble.dataset.reactUrl;
      const emoji = span.dataset.emoji;
      if (messageContextMenu) messageContextMenu.style.display = 'none';
      if (!reactUrl) return;

      try {
        const formData = new FormData();
        formData.append('emoji', emoji);

        const response = await fetch(reactUrl, {
          method: 'POST',
          headers: { 'X-CSRFToken': csrftoken },
          body: formData,
        });

        if (response.status === 403) {
          window.location.href = '/login/';
          return;
        }

        const data = await response.json();
        const messageId = contextMenuTargetBubble.dataset.messageId;
        const reactionsContainer = document.getElementById(`reactions-${messageId}`);
        if (reactionsContainer && data.html) {
          reactionsContainer.outerHTML = data.html;
        }
      } catch (err) {
        console.error('Reaction failed:', err);
      }
    });
  });

  sendMessageBtn.addEventListener('click', async () => {
    const text = messageInput.value.trim();
    if (!text) return;

    const url = sendMessageBtn.dataset.url;
    sendMessageBtn.disabled = true;

    try {
      const formData = new FormData();
      formData.append('text', text);
      if (replyingToId) formData.append('reply_to', replyingToId);

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'X-CSRFToken': csrftoken },
        body: formData,
      });

      if (response.status === 403) {
        window.location.href = '/login/';
        return;
      }

      const data = await response.json();

      if (data.error) {
        alert(data.error);
        return;
      }

      messageThread.insertAdjacentHTML('beforeend', data.html);
      messageThread.dataset.lastId = data.message_id;
      messageInput.value = '';
      clearReplyTarget();
      scrollThreadToBottom();
    } catch (err) {
      console.error('Send message failed:', err);
    } finally {
      sendMessageBtn.disabled = false;
    }
  });

  messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessageBtn.click();
    }
  });

  setInterval(async () => {
    const lastId = messageThread.dataset.lastId || 0;
    try {
      const response = await fetch(`/messages/${conversationId}/poll/?after=${lastId}`);
      if (!response.ok) return;
      const data = await response.json();
      if (data.html) {
        messageThread.insertAdjacentHTML('beforeend', data.html);
        messageThread.dataset.lastId = data.last_id;
        scrollThreadToBottom();
      }
    } catch (err) {
      console.error('Polling failed:', err);
    }
  }, 4000);
}