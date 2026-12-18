import unittest, tempfile
from pathlib import Path
import httpx, asyncio
from server import app

def sample_pdf():
    commands = 'BT /F1 12 Tf 40 700 Td 20 TL ' + ' '.join('('+s+') Tj T*' for s in [
        'CIBIL Score: 750','Missed payments: 2','Card: Example','Credit limit: 50,000','Current balance: 42,000'])+' ET'
    objects = ['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', f'<< /Length {len(commands)} >>\nstream\n{commands}\nendstream']
    text='%PDF-1.4\n'
    offsets=[]
    for n,obj in enumerate(objects,1):
        offsets.append(len(text))
        text+=f'{n} 0 obj\n{obj}\nendobj\n'
    end=len(text)
    text+='xref\n0 6\n0000000000 65535 f \n'+''.join(f'{i:010} 00000 n \n' for i in offsets)
    return (text+f'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{end}\n%%EOF').encode()

class Platform(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        # Keep the test loop awake on hosts where socketpair wakeups are restricted.
        async def tick():
            while True:
                await asyncio.sleep(.01)
        task=asyncio.create_task(tick())
        self.addCleanup(task.cancel)
        self.addAsyncCleanup(self.c.aclose)

    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        original=app.DB
        self.addCleanup(setattr,app,'DB',original)
        app.DB=Path(tmp.name)/'test.db'
        self.c=httpx.AsyncClient(transport=httpx.ASGITransport(app=app.app),base_url='http://test',headers={'x-lift':'1'})
        self.creds={'name':'alice','password':'sample-password'}
        self.data=dict(day='2026-01-01',ageMonths=48,missed=2,enquiries=4,mixed=True,budget=20000,
            cards=[dict(label='Test',limit=l,balance=b,due='2026-01-07') for l,b in [(50000,45000),(50000,25000),(100000,30000)]])

    async def test_auth_history(self):
        c=self.c
        assert (await c.get('/api/history')).status_code==401
        assert (await c.post('/api/account/register',json=self.creds)).status_code==200
        assert (await c.put('/api/history',json=self.data)).status_code==200
        assert len((await c.put('/api/history',json=dict(self.data,score=710))).json()['items'])==1
        assert (await c.post('/api/logout')).status_code==200
        assert (await c.get('/api/history')).status_code==401
        assert (await c.post('/api/account/register',json=dict(self.creds,name='bob'))).status_code==200
        assert (await c.get('/api/history')).json()['items']==[]
        assert (await c.post('/api/account/login',json=dict(self.creds,password='wrong-password'))).status_code==401
        assert (await c.post('/api/account/login',json=self.creds)).status_code==200
        assert (await c.get('/api/history')).json()['items'][0]['score']==710

    async def test_report(self):
        c=self.c
        (await c.post('/api/account/register',json=self.creds))
        r=(await c.post('/api/report',content=sample_pdf()))
        assert r.json()==dict(score=750,missed=2,cards=[dict(label='Card 1',limit=50000,balance=42000,due=None)]),r.text
        assert (await c.get('/api/history')).json()['items']==[]
        assert (await c.post('/api/report',content=b'junk')).status_code==422

    async def test_planner(self):
        assert (await self.c.get('/')).status_code==200
        result=(await self.c.post('/api/plan',json=self.data))
        assert result.json()['amounts']==[20000,0,0],result.text
        assert (await self.c.post('/api/plan',json=dict(self.data,budget=-1))).status_code==422
        assert (await self.c.post('/api/plan',json=dict(self.data,budget=120000))).json()['unused']==20000
