import asyncio
import importlib.util
from pathlib import Path

import gradio as gr
import spaces
from fastapi import FastAPI

# 1. Muat aplikasi FastAPI asli dari app/main.py
base_dir = Path(__file__).resolve().parent
main_spec = importlib.util.spec_from_file_location(
    "tatanaskah_backend_main", base_dir / "app" / "main.py"
)
main_module = importlib.util.module_from_spec(main_spec)
assert main_spec is not None and main_spec.loader is not None
main_spec.loader.exec_module(main_module)
fastapi_app: FastAPI = main_module.app


# 2. Middleware paling luar untuk mem-bypass blokir CSRF/403 Gradio pada semua rute /api/*
class ApiBypassMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http" and scope.get("path", "").startswith("/api"):
            await fastapi_app(scope, receive, send)
            return
        await self.app(scope, receive, send)


_orig_gradio_app_init = gr.routes.App.__init__


def _patched_gradio_app_init(self, *args, **kwargs):
    _orig_gradio_app_init(self, *args, **kwargs)
    self.add_middleware(ApiBypassMiddleware)


gr.routes.App.__init__ = _patched_gradio_app_init


# 3. Fungsi berdekorator @spaces.GPU untuk memenuhi syarat startup ZeroGPU HF
@spaces.GPU
def _zerogpu_health_probe() -> str:
    return "TataNaskah API aktif."


with gr.Blocks(title="TataNaskah API") as demo:
    gr.Markdown("## TataNaskah Backend API\nEndpoint REST aktif di `/api/health`.")
    probe_btn = gr.Button("Cek Status Runtime")
    probe_out = gr.Textbox(label="Status", interactive=False)
    probe_btn.click(fn=_zerogpu_health_probe, outputs=probe_out)


if __name__ == "__main__":
    # Jalankan Gradio tanpa SSR Node proxy agar upload file multipart langsung masuk ke Python
    demo.launch(server_name="0.0.0.0", ssr_mode=False, prevent_thread_lock=True)

    # Jalankan background cleanup /tmp jika tersedia
    cleanup_spec = importlib.util.spec_from_file_location(
        "tatanaskah_backend_cleanup", base_dir / "app" / "services" / "cleanup.py"
    )
    if cleanup_spec is not None and cleanup_spec.loader is not None:
        cleanup_module = importlib.util.module_from_spec(cleanup_spec)
        cleanup_spec.loader.exec_module(cleanup_module)
        if hasattr(cleanup_module, "start_cleanup_loop"):
            try:
                loop = asyncio.get_event_loop()
                loop.create_task(cleanup_module.start_cleanup_loop())
            except RuntimeError:
                pass

    demo.block_thread()
