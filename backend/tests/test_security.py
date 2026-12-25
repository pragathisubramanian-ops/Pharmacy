from app.core.security import create_access_token, decode_token, hash_password, verify_password


def test_password_hash_round_trip() -> None:
    digest = hash_password("test-password")
    assert verify_password("test-password", digest)
    assert not verify_password("wrong-password", digest)


def test_access_token_round_trip() -> None:
    token = create_access_token("user-123")
    assert decode_token(token, "access") == "user-123"
