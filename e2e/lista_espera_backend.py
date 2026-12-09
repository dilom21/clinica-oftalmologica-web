"""Adaptador local E2E: FastAPI real, JWT/RBAC reales y PostgreSQL desechable.

No lee .env. Reutiliza el esquema/migraciones de las pruebas PostgreSQL de API.
Sustituye únicamente la resolución SaaS de conexión por una sesión local fija.
No usar fuera de loopback ni contra otra base. El comando se documenta en docs.
"""
import os
import runpy
import sys
from datetime import time
from pathlib import Path
from types import SimpleNamespace

API = Path(__file__).resolve().parents[2] / 'clinica-oftalmologica-api'
sys.path.insert(0, str(API))
os.environ.update(LISTA_ESPERA_TEST_ALLOW='1',
    LISTA_ESPERA_TEST_DATABASE_URL='postgresql+psycopg://sprint5_test@127.0.0.1:55439/si2_sprint5_test')
# Bloquea conexiones externas y carga configuración sintética antes de app.
runpy.run_path(str(API / 'scripts/run_backend_tests.py'), run_name='sprint5_local_safety')

from fastapi import Request, HTTPException
from sqlalchemy.orm import Session
from app.main import app
from app.core.dependencies import get_db
from app.core.security import crear_tenant_access_token
from app.modules.gestion_usuarios_seguridad.models.models import Usuario, Funcion, RolFuncion
from app.modules.gestion_agenda_citas.services import lista_espera as s, citas
from tests.lista_espera_support import escenario, agendar, datos
from tests.test_lista_espera_postgres import pg

fixture = pg.__wrapped__()
engine, dia = next(fixture)
with Session(engine) as db:
    _, _, primera = escenario(db, dia)
    s.responder_oferta(db, primera.id, db.get(Usuario, 10), aceptar=True)
    origen = agendar(db, dia, medico=2, inicio=time(10))
    pendiente = s.registrar_solicitud(db, datos(dia, medico=2, inicio=time(10), fin=time(10, 30)), db.get(Usuario, 10))
    s.registrar_solicitud(db, datos(dia, medico=2, inicio=time(10), fin=time(10, 30)), db.get(Usuario, 20))
    cancelar_id = pendiente.id
    citas.cancelar_cita(db, origen.id, db.get(Usuario, 1))
    funcion = db.query(Funcion).filter_by(nombre='Gestionar lista de espera').one()
    db.add(RolFuncion(rol_id=5, funcion_id=funcion.id, accion_id=1))
    db.commit()

def local_db(request: Request):
    if request.client and request.client.host not in ('127.0.0.1', '::1'):
        raise HTTPException(403, 'Solo loopback')
    with Session(engine, autoflush=False) as db:
        db.info['tenant_context'] = SimpleNamespace(tenant_database_id=1)
        yield db

app.dependency_overrides[get_db] = local_db

@app.get('/__sprint5/status')
def status():
    return {'entorno': 'sprint5-postgres-aislado', 'cancelar_id': cancelar_id}

@app.get('/__sprint5/session/{usuario}')
def session(usuario: int):
    roles = {1: 1, 60: 5, 10: 3}
    if usuario not in roles:
        raise HTTPException(404)
    return {'token': crear_tenant_access_token(usuario, roles[usuario], 1, 1, 'SPRINT5-LOCAL')}

if __name__ == '__main__':
    import uvicorn
    try:
        uvicorn.run(app, host='127.0.0.1', port=8000, log_level='warning')
    finally:
        fixture.close()
