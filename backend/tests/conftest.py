import asyncio
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parents[1]))

from app.services.rate_limit import rate_limiter


@pytest.fixture(autouse=True)
def reset_rate_limiter():
    asyncio.run(rate_limiter.reset())
    yield
    asyncio.run(rate_limiter.reset())

