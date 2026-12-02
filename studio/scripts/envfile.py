"""Read a key from the environment or the nearest .env above a folder. No dependencies, so doctor can use it before the
Python packages are checked. Values are returned by name only and never printed."""
import os, pathlib


def read_env(p):
    """A .env as text, however it was saved: UTF-8 with or without a BOM, or UTF-16 (Windows PowerShell's `>`)."""
    raw = pathlib.Path(p).read_bytes()
    if raw[:2] in (b'\xff\xfe', b'\xfe\xff'):
        return raw.decode('utf-16', errors='ignore')
    return raw.decode('utf-8-sig', errors='ignore')


def env_get(name, start=None):
    """`name` from the environment, else from the nearest .env in `start` or any folder above it (default: the current folder)."""
    if os.environ.get(name):
        return os.environ[name]
    start = pathlib.Path(start or pathlib.Path.cwd()).resolve()
    for d in [start, *start.parents]:
        f = d / '.env'
        if f.exists():
            for line in read_env(f).splitlines():
                line = line.strip()
                if line.startswith(name + '=') and not line.startswith('#'):
                    return line.split('=', 1)[1].strip().strip('"').strip("'")
    return None
