from slowapi import Limiter
from slowapi.util import get_remote_address
from fastapi import Request

from services.auth import AuthService

# global limiter used throughout the application
limiter = Limiter(key_func=get_remote_address)

def user_key(request: Request) -> str:
    """
    Rate limit key function that prefers an authenticated user's ID.
    Falls back to the remote IP address when no valid token is present.
    """
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        token = auth.replace("Bearer ", "")
        user_id = AuthService.verify_token(token)
        if user_id:
            return user_id
    # nothing recognizable, use IP address
    return get_remote_address(request)
