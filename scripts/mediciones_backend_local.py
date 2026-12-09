"""Adaptador opt-in del entorno PostgreSQL desechable. Ejecutar desde web."""
import os
from pathlib import Path
import runpy
import sys
from types import SimpleNamespace

API = Path(__file__).resolve().parents[2] / "clinica-oftalmologica-api"
sys.path.insert(0, str(API))
os.environ.update(LISTA_ESPERA_TEST_ALLOW="1",
    LISTA_ESPERA_TEST_DATABASE_URL="postgresql+psycopg://sprint5_test@127.0.0.1:55439/si2_sprint5_test")
runpy.run_path(str(API/"scripts/run_backend_tests.py"),run_name="safe_local")
from fastapi import Request
from sqlalchemy.orm import Session
from app.main import app
from app.core.dependencies import get_db
from app.core.security import crear_tenant_access_token,decodificar_access_token
from app.modules.gestion_usuarios_seguridad.models.models import Funcion,RolFuncion
from tests.test_mediciones_oftalmologicas_postgres import bases_mediciones
fixture=bases_mediciones.__wrapped__()
engines=next(fixture)
for engine in engines.values():
    with Session(engine) as db:
        f=Funcion(modulo_id=1,nombre="Consultar agenda y disponibilidad médica",estado=True)
        db.add(f);db.flush();db.add(RolFuncion(rol_id=2,funcion_id=f.id,accion_id=1));db.commit()

def local_db(request:Request):
    token=request.headers.get("Authorization","").removeprefix("Bearer ")
    claims=decodificar_access_token(token)
    with Session(engines[claims["tenant_id"]],autoflush=False) as db:
        db.info["tenant_context"]=SimpleNamespace(tenant_database_id=claims["tenant_id"])
        yield db

app.dependency_overrides[get_db]=local_db
@app.get("/__mediciones/session")
def sesion(user:int=2,rol:int=2,tenant:int=1):
    return {"token":crear_tenant_access_token(user,rol,tenant,tenant,f"TEST-{tenant}")}
@app.get("/__mediciones/sql")
def evidencia():
    from sqlalchemy import text
    with engines[1].connect() as db:
        return [dict(row) for row in db.execute(text(
            "SELECT id,valor_original,visible_paciente,numero_version,estado FROM medicion_oftalmologica ORDER BY id"
        )).mappings()]
if __name__=="__main__":
    import uvicorn
    try:uvicorn.run(app,host="127.0.0.1",port=8000,log_level="warning")
    finally:fixture.close()
