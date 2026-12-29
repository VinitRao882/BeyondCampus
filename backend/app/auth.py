from dataclasses import dataclass
from functools import lru_cache
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import Settings, get_settings


bearer_scheme = HTTPBearer(auto_error=False)
VALID_ROLES = {"candidate", "reviewer", "recruiter"}


@dataclass(frozen=True)
class AuthUser:
    id: str
    email: str | None
    role: str
    full_name: str | None = None
    college: str | None = None


@lru_cache(maxsize=4)
def _get_auth_client(supabase_url: str, auth_key: str):
    from supabase import create_client

    return create_client(supabase_url, auth_key)


def _verify_supabase_jwt(token: str, settings: Settings) -> AuthUser:
    client = _get_auth_client(settings.supabase_url, settings.auth_verification_key)
    try:
        user_resp = client.auth.get_user(token)
        auth_user = getattr(user_resp, "user", None)
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired Supabase token") from exc

    if not auth_user:
        raise HTTPException(status_code=401, detail="Invalid Supabase session")

    # Never read role from user_metadata (user-editable). Read from app_metadata or profiles table.
    app_meta = getattr(auth_user, "app_metadata", None) or {}
    role = app_meta.get("role") if app_meta.get("role") in VALID_ROLES else "candidate"

    if settings.supabase_enabled:
        try:
            prof = (
                client.table("profiles")
                .select("role")
                .eq("id", auth_user.id)
                .maybe_single()
                .execute()
            )
            if not prof or not prof.data or prof.data.get("role") not in VALID_ROLES:
                raise HTTPException(status_code=403, detail="No authorized user profile")
            role = prof.data["role"]
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(status_code=503, detail="Role verification unavailable") from exc

    user_meta = getattr(auth_user, "user_metadata", None) or {}
    full_name = str(user_meta.get("full_name") or "").strip() or None
    college = str(user_meta.get("college") or "").strip() or None
    return AuthUser(
        id=auth_user.id,
        email=getattr(auth_user, "email", None),
        role=role,
        full_name=full_name,
        college=college,
    )


def require_roles(*allowed_roles: str):
    """FastAPI dependency enforcing Supabase Bearer Auth & role checks when Auth is enabled."""

    def dependency(
        credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
        settings: Settings = Depends(get_settings),
    ) -> AuthUser:
        enforce_auth = settings.auth_required or settings.supabase_enabled
        if not enforce_auth:
            fallback_role = allowed_roles[0] if allowed_roles else "candidate"
            return AuthUser(id="local-demo", email="demo@beyondcampus.local", role=fallback_role)

        if not credentials or not credentials.credentials:
            raise HTTPException(status_code=401, detail="Missing Authorization Bearer token")

        if not settings.supabase_auth_enabled:
            raise HTTPException(
                status_code=401,
                detail="AUTH_REQUIRED=true requires SUPABASE_URL and a Supabase key",
            )

        user = _verify_supabase_jwt(credentials.credentials, settings)
        if allowed_roles and user.role not in allowed_roles:
            raise HTTPException(
                status_code=403,
                detail=f"Role '{user.role}' cannot access this endpoint (requires {', '.join(allowed_roles)})",
            )
        return user

    return dependency
