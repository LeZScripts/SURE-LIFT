"""Local LIFT service. Store reviewed snapshots only, never the uploaded PDF."""
import hashlib, hmac, json, os, re, secrets, sqlite3, subprocess, time
from contextlib import contextmanager
from datetime import date
from pathlib import Path
from fastapi import FastAPI, HTTPException, Request, Response, Depends
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, ConfigDict

ROOT = Path(__file__).resolve().parents[1]
DB = ROOT / 'data/lift.db'
app = FastAPI(title='LIFT')

@contextmanager
def database():
    DB.parent.mkdir(exist_ok=True)
    db = sqlite3.connect(DB)
    try:
        os.chmod(DB, 0o600)
        with db:
            db.executescript("""
            CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,salt BLOB,digest BLOB);
            CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,name TEXT,expires INTEGER);
            CREATE TABLE IF NOT EXISTS snapshots(name TEXT,day TEXT,payload TEXT,PRIMARY KEY(name,day));
            """)
            yield db
    finally:
        db.close()

@app.middleware('http')
async def protect(request: Request, call_next):
    if request.method != 'GET' and request.headers.get('x-lift') != '1':
        return Response(status_code=403)
    response = await call_next(request)
    response.headers['Cache-Control'] = 'no-store'
    response.headers['X-Frame-Options'] = 'DENY'
    return response

@app.get('/')
def home():
    return FileResponse(ROOT / 'public/index.html')

class Credentials(BaseModel):
    name: str = Field(pattern=r'^[A-Za-z0-9_-]{3,32}$')
    password: str = Field(min_length=10,max_length=128)

def token_id(req):
    return hashlib.sha256(req.cookies.get('lift','').encode()).hexdigest()

def user(req: Request):
    with database() as db:
        row = db.execute('SELECT name FROM sessions WHERE token=? AND expires>?',(token_id(req),time.time())).fetchone()
    if not row:
        raise HTTPException(401,'Sign in to continue.')
    return row[0]

@app.post('/api/account/{mode}')
def auth(mode: str, body: Credentials, response: Response, req: Request):
    name = body.name.lower()
    with database() as db:
        row = db.execute('SELECT salt,digest FROM users WHERE name=?',(name,)).fetchone()
        salt = row[0] if row else secrets.token_bytes(16)
        digest = hashlib.scrypt(body.password.encode(),salt=salt,n=2**15,r=8,p=1,maxmem=67108864)
        if mode == 'register':
            try:
                db.execute('INSERT INTO users VALUES(?,?,?)',(name,salt,digest))
            except sqlite3.IntegrityError:
                raise HTTPException(409,'Username already taken.')
        elif mode != 'login' or not row or not hmac.compare_digest(row[1],digest):
            raise HTTPException(401,'Invalid username or password.')
        token = secrets.token_urlsafe(32)
        db.execute('DELETE FROM sessions WHERE expires<=? OR token=?',(time.time(),token_id(req)))
        db.execute('INSERT INTO sessions VALUES(?,?,?)',(hashlib.sha256(token.encode()).hexdigest(),name,int(time.time())+28800))
    response.set_cookie('lift',token,httponly=True,samesite='strict',secure=req.url.scheme=='https',max_age=28800)
    return {'name':name}

@app.post('/api/logout')
def logout(req: Request, response: Response):
    with database() as db:
        db.execute('DELETE FROM sessions WHERE token=?',(token_id(req),))
    response.delete_cookie('lift')
    return {}

class Card(BaseModel):
    model_config = ConfigDict(extra='forbid')
    label: str = Field(min_length=1,max_length=30)
    balance: int = Field(ge=0,le=100000000)
    limit: int = Field(gt=0,le=100000000)
    due: date | None = None

class Snapshot(BaseModel):
    model_config = ConfigDict(extra='forbid')
    day: date
    score: int | None = Field(default=None,ge=300,le=900)
    ageMonths: int = Field(ge=0,le=1200)
    missed: int = Field(ge=0,le=1000)
    enquiries: int = Field(ge=0,le=1000)
    mixed: bool
    budget: int = Field(ge=0,le=1000000000)
    cards: list[Card] = Field(max_length=12)

@app.get('/api/history')
def history(name=Depends(user)):
    with database() as db:
        rows = db.execute('SELECT payload FROM snapshots WHERE name=? ORDER BY day DESC',(name,))
        return {'name':name,'items':[json.loads(r[0]) for r in rows]}

@app.put('/api/history')
def save(body: Snapshot,name=Depends(user)):
    with database() as db:
        db.execute('INSERT OR REPLACE INTO snapshots VALUES(?,?,?)',(name,body.day.isoformat(),body.model_dump_json()))
    return history(name)

def extract(text):
    fields = {'score':'(?:CIBIL |credit )?score','ageMonths':'credit age .*?months.?','missed':'missed payments','enquiries':'(?:recent )?enquiries'}
    result = {}
    for key, label in fields.items():
        match = re.search(r'(?im)^\s*'+label+r'\s*[:=-]?\s*(\d{1,4})\s*$',text)
        if match and (key!='score' or 300<=int(match[1])<=900):
            result[key] = int(match[1])
    cards = []
    for block in re.split(r'(?im)^\s*(?:account|card)\s*(?:name|number|#)?\s*[:#-]',text):
        def amounts(label):
            return re.findall(r'(?im)^\s*'+label+r'\s*:?\s*(?:INR|₹|Rs\.?)?\s*([0-9,]+)(?:\.00)?\s*$',block)
        limits, balances = amounts('credit limit'), amounts('(?:current |card |outstanding )?balance')
        if len(limits)==len(balances)==1:
            limit,balance = [int(v.replace(',','') or '0') for v in (limits[0],balances[0])]
            if 0<limit<=100000000 and balance<=100000000:
                cards.append(dict(label=f'Card {len(cards)+1}',limit=limit,balance=balance,due=None))
    if cards and len(cards)<=12:
        result['cards']=cards
    if not result:
        raise HTTPException(422,'No supported fields found. Enter details manually.')
    return result

@app.post('/api/report')
async def report(req: Request,name=Depends(user)):
    data = bytearray()
    async for chunk in req.stream():
        if len(data)+len(chunk)>5000000:
            raise HTTPException(413,'Use a PDF under 5 MB.')
        data.extend(chunk)
    if not data.startswith(b'%PDF-'):
        raise HTTPException(422,'Choose a PDF.')
    try:
        from starlette.concurrency import run_in_threadpool
        run = await run_in_threadpool(subprocess.run,['pdftotext','-l','25','-layout','-','-'],input=bytes(data),capture_output=True,timeout=6,check=True)
        return extract(run.stdout.decode('utf8','replace'))
    except (OSError,subprocess.SubprocessError):
        raise HTTPException(422,'Cannot read this PDF. Use an unlocked text report or enter details manually.')

@app.post('/api/plan')
def plan(body: Snapshot):
    try:
        result = subprocess.run(['node',str(ROOT/'server/analyze.js')],input=body.model_dump_json(),text=True,capture_output=True,timeout=5,check=True)
        return json.loads(result.stdout)
    except (OSError,subprocess.SubprocessError):
        raise HTTPException(503,'Local planner unavailable.')
