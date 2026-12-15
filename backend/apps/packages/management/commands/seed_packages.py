from django.core.management.base import BaseCommand

from apps.packages.models import Package, PackageCode

DEFAULTS = {
    PackageCode.BASIC: dict(max_guests=100, max_invitations=100, whatsapp_allowance=0, sms_allowance=0, max_staff=1),
    PackageCode.LITE: dict(max_guests=300, max_invitations=300, whatsapp_allowance=100, sms_allowance=100, max_staff=2,
                           allow_custom_design=True),
    PackageCode.STANDARD: dict(max_guests=1000, max_invitations=1000, whatsapp_allowance=500, sms_allowance=500,
                               max_staff=5, allow_custom_design=True, allow_reports=True),
    PackageCode.PREMIUM: dict(max_guests=5000, max_invitations=5000, whatsapp_allowance=3000, sms_allowance=3000,
                              max_staff=20, allow_custom_design=True, allow_reports=True),
}


class Command(BaseCommand):
    help = "Create the four packages if missing. Set the real prices in the admin dashboard."

    def handle(self, *args, **options):
        for code, values in DEFAULTS.items():
            _, created = Package.objects.get_or_create(code=code, defaults={"name": code.label, **values})
            self.stdout.write(f"{code.label}: {'created' if created else 'exists'}")
