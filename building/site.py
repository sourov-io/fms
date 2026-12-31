from django.conf import settings
from django.http import HttpResponse, HttpResponseRedirect
from django.views.decorators.csrf import ensure_csrf_cookie


@ensure_csrf_cookie
def index(request):
    page = settings.FRONTEND_DIST / "index.html"
    if settings.FRONTEND_URL and not settings.DEBUG:
        return HttpResponseRedirect(settings.FRONTEND_URL)
    if not page.exists():
        return HttpResponse("The website is not built yet. Run: cd frontend && npm install && npm run build", status=503)
    response = HttpResponse(page.read_text(encoding="utf-8"))
    response["Cache-Control"] = "no-cache"
    return response
