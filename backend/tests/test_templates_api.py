import io
import sys
import zipfile
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).parents[1]))

from app.main import app


FIXTURE = Path(__file__).parent / "fixtures" / "custom_template.docx"


def docx_with_external_hyperlink() -> bytes:
    source = FIXTURE.read_bytes()
    output = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(source)) as archive, zipfile.ZipFile(output, "w") as result:
        for item in archive.infolist():
            content = archive.read(item.filename)
            if item.filename == "word/_rels/document.xml.rels":
                content = content.replace(
                    b"</Relationships>",
                    b'<Relationship Id="rIdExternal" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://example.com" TargetMode="External"/></Relationships>',
                )
            result.writestr(item, content)
    return output.getvalue()


def test_inspect_accepts_valid_docx_when_browser_sends_generic_zip_mime():
    with TestClient(app) as client:
        response = client.post(
            "/api/templates/inspect",
            files={"template_file": ("template.docx", FIXTURE.read_bytes(), "application/zip")},
        )

    assert response.status_code == 200
    assert response.json()["source"] == "custom_upload"


def test_inspect_accepts_docx_with_external_hyperlink_relationship():
    with TestClient(app) as client:
        response = client.post(
            "/api/templates/inspect",
            files={"template_file": ("template.docx", docx_with_external_hyperlink(), "application/octet-stream")},
        )

    assert response.status_code == 200
    assert response.json()["source"] == "custom_upload"
