"""Isolated test issuer. Does not read the deployment secret."""
import hashlib
import hmac
import secrets

TEST_KEY=secrets.token_hex(32)

def issue(action,subject,ts,tag=None):
    nonce=hashlib.sha256(tag.encode()).hexdigest() if tag else secrets.token_hex(16)
    ts=int(ts)
    message=f'{action}|{subject}|{ts}|{nonce}'.encode()
    sig=hmac.new(TEST_KEY.encode(),message,hashlib.sha256).hexdigest()
    return dict(action=action,userId=subject,ts=ts,nonce=nonce,sig=sig)
