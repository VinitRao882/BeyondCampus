"""Compatibility entry point. Use app.main:app as the canonical authenticated API."""
if __package__:
    from .app.main import app
else:
    from app.main import app
