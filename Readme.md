# Social App

A full-stack social media web application built from scratch with **Django**, **HTML**, **CSS**, and **vanilla JavaScript**. Inspired by platforms like X/Twitter, it supports posts, likes, reposts (including quote reposts), comments, follows, direct messaging, notifications, and more — all built step by step as a learning project.

## Features

- **Authentication** — custom user model with signup, login, logout, and profile editing (display name, bio, avatar)
- **Posts** — create posts with text and/or images, delete your own posts, tag posts with topics ("Spaces")
- **Engagement** — like, repost (plain or with a quote), and comment on posts, all persisted in real time via `fetch()`
- **Follow system** — follow/unfollow users, view follower/following counts, personalized "Following" feed tab
- **Profiles** — public profile pages showing a user's posts, reposts, and stats
- **Explore** — trending posts ranked by engagement, plus a directory of topic-based Spaces
- **Search** — find users and posts by keyword or handle
- **Direct messaging** — 1-on-1 conversations with replies, emoji reactions, message deletion, and lightweight polling for near-real-time updates
- **Notifications** — get notified when someone likes, reposts, comments, follows, or messages you, with an unread badge count

## Tech stack

- **Backend:** Django 6.1, Python 3.14
- **Database:** SQLite (development)
- **Frontend:** HTML, CSS, vanilla JavaScript (no frontend framework)
- **Other:** Pillow (image handling), python-decouple (environment configuration)

## Getting started

### Prerequisites
- Python 3.10+
- pip

### Setup

1. Clone the repository
   ```bash
   git clone https://github.com/Habeeb124680/CodeAlpha-Social-media-app.git
   cd CodeAlpha-Social-media-app
   ```

2. Create and activate a virtual environment
   ```bash
   python -m venv venv
   venv\Scripts\activate        # Windows
   source venv/bin/activate     # macOS/Linux
   ```

3. Install dependencies
   ```bash
   pip install -r requirements.txt
   ```

4. Create a `.env` file in the project root with:
   ```
   SECRET_KEY="your-secret-key-here"
   DEBUG=True
   ```

5. Run migrations
   ```bash
   python manage.py migrate
   ```

6. Create a superuser (optional, for admin access)
   ```bash
   python manage.py createsuperuser
   ```

7. Run the development server
   ```bash
   python manage.py runserver
   ```

8. Visit `http://127.0.0.1:8000/` in your browser

## Project structure

```
Social-app/
├── config/          # Project settings and root URL configuration
├── users/           # Custom user model, auth, profiles, follows
├── posts/           # Posts, likes, reposts, comments, notifications, search
├── messaging/       # Direct messages, reactions, replies
├── static/          # CSS and JavaScript
├── media/           # User-uploaded avatars and post images (not tracked in Git)
└── manage.py
```

## Notes

This project was built incrementally as a learning exercise in full-stack web development, covering Django models, views, templates, authentication, and integrating vanilla JavaScript with a Django backend via `fetch()` for a responsive, app-like experience without a frontend framework.

## License

This project is for educational purposes.