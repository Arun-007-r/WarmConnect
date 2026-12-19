"""Environment-based configuration for WarmConnect backend."""

import os


APP_ENV = os.getenv("APP_ENV", "local")
AWS_REGION = os.getenv("AWS_REGION", "us-east-1")

USERS_TABLE = os.getenv("USERS_TABLE", "warmconnect-users")
DONATIONS_TABLE = os.getenv("DONATIONS_TABLE", "warmconnect-donations")
REQUESTS_TABLE = os.getenv("REQUESTS_TABLE", "warmconnect-requests")
MATCHES_TABLE = os.getenv("MATCHES_TABLE", "warmconnect-matches")

DONATION_IMAGES_BUCKET = os.getenv("DONATION_IMAGES_BUCKET", "")
SNS_TOPIC_ARN = os.getenv("SNS_TOPIC_ARN", "")
CORS_ALLOW_ORIGIN = os.getenv("CORS_ALLOW_ORIGIN", "http://localhost:5173")


def is_local_mode() -> bool:
    """Return True when running in local development mode."""
    return APP_ENV.lower() == "local"
