# Deployment checklist
- Set `DJANGO_DEBUG=false`, a long `DJANGO_SECRET_KEY`, real hosts and CORS origins.
- MySQL with daily backups and a tested restore. Redis for Celery.
- Run `migrate` on every release (staging first). Serve behind HTTPS (nginx / managed proxy).
- Use a real SMS gateway class in `SMS_BACKEND` before gate staff log in with SMS codes.
- Review the privacy policy and local data-protection rules before launch.
