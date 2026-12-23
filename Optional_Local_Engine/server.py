"""Compatibility entry point: V3 always starts the FastAPI server."""
from runpy import run_module
if __name__=='__main__':run_module('fastapi_server',run_name='__main__')
