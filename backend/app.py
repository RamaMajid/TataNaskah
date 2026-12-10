import importlib.util
import os
from pathlib import Path
import uvicorn

# Muat backend/app/main.py secara eksplisit agar tidak bentrok dengan nama file app.py
main_path = Path(__file__).resolve().parent / "app" / "main.py"
spec = importlib.util.spec_from_file_location("tatanaskah_backend_main", main_path)
module = importlib.util.module_from_spec(spec)
assert spec is not None and spec.loader is not None
spec.loader.exec_module(module)

fastapi_app = module.app

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 7860))
    uvicorn.run(fastapi_app, host="0.0.0.0", port=port)
