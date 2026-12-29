import os

# app.main reads settings on import, so tests must not depend on .env
os.environ["USE_FAKE_DB"] = "true"
