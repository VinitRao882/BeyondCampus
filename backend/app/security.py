import base64
import hashlib
import hmac
import json
import re
from typing import Any


_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(r"(?<!\d)(?:\+91[\s-]?)?[6-9](?:[\s-]?\d){9}(?!\d)")
_INTERNATIONAL_PHONE_RE = re.compile(
    r"(?<![\w])(?:\+\d{8,15}(?!\d)|\+\d{1,3}[ -]\(?\d{1,4}\)?(?:[ -]\d{1,4}){2,4}(?![\w]))"
)
_SCHEMELESS_PROFILE_URL_RE = re.compile(
    r"(?<![\w@])(?:www\.)?(?:"
    r"github\.com/[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?/?(?![\w/-])"
    r"|linkedin\.com/in/[A-Za-z0-9][A-Za-z0-9_-]*(?:/[^\s<>.,!?;:)]*)?"
    r")(?:[?#][^\s<>.,!?;:)]*)?",
    re.IGNORECASE,
)
_ACRONYM_INST_RE = re.compile(r"\b(IIT|NIT|IIIT|BITS|VIT|SRM|COEP|PICT|MIT|Stanford|Harvard)\b", re.IGNORECASE)
_NAMED_INST_RE = re.compile(
    r"\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3}\s+(?:University|Institute|College|Academy|School)(?:\s+of\s+[A-Za-z]+)?)\b"
)


def redact_pii(text: str = "", identifiers=None) -> str:
    """Redact institution names, emails, and phone numbers before blind review."""
    if not text:
        return ""
    cleaned = text
    for value in identifiers or []:
        if value and len(value.strip()) >= 3:
            cleaned = re.sub(r"(?<!\w)" + re.escape(value.strip()) + r"(?!\w)", "[REDACTED-IDENTITY]", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"https?://[^\s<>]+", "[REDACTED-LINK]", cleaned)
    cleaned = _SCHEMELESS_PROFILE_URL_RE.sub("[REDACTED-LINK]", cleaned)
    cleaned = _EMAIL_RE.sub("[REDACTED-EMAIL]", cleaned)
    cleaned = _INTERNATIONAL_PHONE_RE.sub(_redact_international_phone, cleaned)
    cleaned = _PHONE_RE.sub("[REDACTED-PHONE]", cleaned)
    cleaned = _ACRONYM_INST_RE.sub("[REDACTED-INSTITUTION]", cleaned)
    cleaned = _NAMED_INST_RE.sub("[REDACTED-INSTITUTION]", cleaned)
    return cleaned


def _redact_international_phone(match: re.Match) -> str:
    digits = re.sub(r"\D", "", match.group())
    return "[REDACTED-PHONE]" if 8 <= len(digits) <= 15 else match.group()


def person_identifiers(*names):
    """Include known name components, not arbitrary words from college names."""
    result = []
    for name in names:
        if isinstance(name, str) and name.strip():
            result.append(name.strip())
            result.extend(part for part in re.findall(r"[^\W\d_]+", name) if len(part) >= 3)
    return list(dict.fromkeys(result))


def redact_identity_text(value, identifiers):
    """Redact text projections without rewriting stored evidence or signatures."""
    if isinstance(value, str):
        return redact_pii(value, identifiers)
    if isinstance(value, list):
        return [redact_identity_text(item, identifiers) for item in value]
    if isinstance(value, dict):
        return {key: redact_identity_text(item, identifiers) for key, item in value.items()}
    return value


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(part: str) -> bytes:
    padding = "=" * ((4 - len(part) % 4) % 4)
    return base64.urlsafe_b64decode(part + padding)


def create_proof_token(claims: dict[str, Any], secret: str) -> dict[str, Any]:
    """Create a compact HMAC-SHA256 JWS-style Skill Proof Card token."""
    header = {"alg": "HS256", "typ": "BC-PROOF+JWS", "v": 1}
    header_part = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    payload_part = _b64url_encode(json.dumps(claims, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_part}.{payload_part}"
    signature = _b64url_encode(hmac.new(
        secret.encode("utf-8"),
        signing_input.encode("utf-8"),
        hashlib.sha256,
    ).digest())
    return {
        "token": f"{signing_input}.{signature}",
        "header": header,
        "claims": claims,
        "signature": signature,
    }


def verify_proof_token(token: str, secret: str) -> dict[str, Any]:
    """Verify HMAC-SHA256 integrity of a Skill Proof Card token."""
    if not token or not isinstance(token, str):
        return {"valid": False, "reason": "Empty or invalid token format"}

    parts = token.strip().split(".")
    if len(parts) != 3:
        return {"valid": False, "reason": "Token must have 3 JWS segments (header.payload.signature)"}

    header_part, payload_part, provided_sig = parts
    expected_sig = _b64url_encode(hmac.new(
        secret.encode("utf-8"),
        f"{header_part}.{payload_part}".encode("utf-8"),
        hashlib.sha256,
    ).digest())

    if not provided_sig.isascii() or not hmac.compare_digest(provided_sig, expected_sig):
        return {"valid": False, "reason": "Signature mismatch — payload was altered"}

    try:
        header = json.loads(_b64url_decode(header_part).decode("utf-8"))
        claims = json.loads(_b64url_decode(payload_part).decode("utf-8"))
    except Exception:
        return {"valid": False, "reason": "Malformed JSON in token payload"}

    if not isinstance(header, dict) or header.get("alg") != "HS256" or not isinstance(claims, dict):
        return {"valid": False, "reason": "Invalid proof header or claims"}
    return {"valid": True, "header": header, "claims": claims}
