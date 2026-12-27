from __future__ import annotations

import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_FILES = [
    "index.html",
    "vercel.json",
    "css/racha.css",
    "js/settlement.js",
    "js/storage.js",
    "js/share-format.js",
    "js/app.js",
    "README.md",
    "LICENSE",
    ".gitignore",
]

FORBIDDEN_PATTERNS = [
    r"\beval\s*\(",
    r"\bnew\s+Function\s*\(",
    r"document\.write\s*\(",
    r"javascript:",
    r"\.innerHTML\b",
    r"\.outerHTML\b",
    r"\.insertAdjacentHTML\b",
    r"http://",
]

REQUIRED_HEADERS = [
    "Content-Security-Policy",
    "Strict-Transport-Security",
    "X-Content-Type-Options",
    "X-Frame-Options",
    "Referrer-Policy",
    "Permissions-Policy",
    "Cross-Origin-Opener-Policy",
    "Cross-Origin-Resource-Policy",
]


def check_balanced_braces(text: str) -> bool:
    stack: list[str] = []
    pairs = {"}": "{", ")": "(", "]": "["}
    in_str: str | None = None
    escaped = False
    for ch in text:
        if escaped:
            escaped = False
            continue
        if in_str:
            if ch == "\\":
                escaped = True
            elif ch == in_str:
                in_str = None
            continue
        if ch in ("'", '"'):
            in_str = ch
        elif ch in ("{", "(", "["):
            stack.append(ch)
        elif ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
    return not stack


def run_checks() -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []

    missing = [f for f in REQUIRED_FILES if not (ROOT / f).is_file()]
    results.append(("required_files", not missing, f"missing={missing}"))

    html = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "css/racha.css").read_text(encoding="utf-8")
    js_files = {f: (ROOT / f).read_text(encoding="utf-8") for f in REQUIRED_FILES if f.endswith(".js")}
    vercel_raw = (ROOT / "vercel.json").read_text(encoding="utf-8")

    vercel_data = json.loads(vercel_raw)
    headers_list = vercel_data.get("headers", [{}])[0].get("headers", [])
    header_keys = {h.get("key") for h in headers_list}
    missing_headers = [h for h in REQUIRED_HEADERS if h not in header_keys]
    results.append(("vercel_json_headers", not missing_headers, f"missing={missing_headers}"))

    csp = next((h.get("value", "") for h in headers_list if h.get("key") == "Content-Security-Policy"), "")
    results.append(("vercel_csp_strict", "script-src 'self'" in csp and "object-src 'none'" in csp, csp))

    inline_scripts = re.findall(r"<script(?![^>]*\bsrc=)[^>]*>", html, flags=re.I)
    results.append(("no_inline_script", not inline_scripts, f"found={inline_scripts}"))

    inline_handlers = re.findall(r"\bon[a-z]+\s*=", html, flags=re.I)
    results.append(("no_inline_handlers", not inline_handlers, f"found={inline_handlers}"))

    local_refs = re.findall(r'(?:src|href)="([^"]+)"', html)
    broken_refs = [ref for ref in local_refs if not (ROOT / ref).is_file()]
    results.append(("local_refs_exist", not broken_refs and len(local_refs) >= 5, f"broken={broken_refs}"))

    all_code = html + "\n" + css + "\n" + "\n".join(js_files.values())
    hits = [pat for pat in FORBIDDEN_PATTERNS if re.search(pat, all_code, flags=re.I)]
    results.append(("no_unsafe_patterns", not hits, f"hits={hits}"))

    balanced = all(check_balanced_braces(code) for code in js_files.values())
    results.append(("js_balanced_delimiters", balanced, "checked all js files"))

    settlement = js_files["js/settlement.js"]
    uses_int_cents = (
        "Math.trunc" in settlement
        and "Math.floor" in settlement
        and "isSafeInteger" in settlement
        and "computeMinimumTransfers" in settlement
    )
    results.append(("integer_cents_math", uses_int_cents, "integer cents and safe integer checks"))

    has_split_modes = (
        "distributeEqualCents" in settlement
        and "distributeWeightedCents" in settlement
        and 'value="exact"' in html
        and "exactId" in js_files["js/app.js"]
    )
    results.append(("split_modes_supported", has_split_modes, "equal/weights/exact"))

    storage = js_files["js/storage.js"]
    has_import_validation = "MAX_IMPORT_BYTES" in storage and "validateState" in storage and "localStorage" in storage
    results.append(("storage_schema_and_limit", has_import_validation, "512KB limit + schema validation"))

    share = js_files["js/share-format.js"]
    results.append(("whatsapp_pix_formatter", "buildWhatsAppSummary" in share and "pixKey" in share, "summary includes PIX"))

    app_text = js_files["js/app.js"]
    results.append(("safe_dom_updates", "replaceChildren" in app_text and "addEventListener" in app_text, "safe DOM APIs"))

    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    results.append(("readme_mentions_vercel", "vercel --prod" in readme, "vercel deploy doc"))

    return results


def main() -> int:
    checks = run_checks()
    failed = 0
    for name, ok, detail in checks:
        status = "PASS" if ok else "FAIL"
        print(f"[{status}] {name}: {detail}")
        if not ok:
            failed += 1
    print(f"\nTotal: {len(checks) - failed}/{len(checks)} checks passed")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
