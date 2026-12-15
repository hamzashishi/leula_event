from .models import AuditLog


def log(actor, action, summary, target=None, organization=None, **metadata):
    return AuditLog.objects.create(
        actor=actor if getattr(actor, "pk", None) else None,
        organization=organization,
        action=action,
        summary=summary[:255],
        target_type=target.__class__.__name__ if target is not None else "",
        target_id=str(getattr(target, "pk", "")) if target is not None else "",
        metadata=metadata,
    )
