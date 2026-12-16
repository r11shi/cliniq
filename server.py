"""Serve only public assets. No case persistence or request body logging."""
import os, json, threading, hmac
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import Request,urlopen
from pathlib import Path
from med import review,validate

lock=threading.Lock()
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(Path(__file__).parent/'web'),**kwargs)
    def log_message(self,*args):
        pass
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Security-Policy',"default-src 'self'; frame-ancestors 'self' https://colab.research.google.com; object-src 'none'")
        super().end_headers()
    def reply(self,status,data):
        self.send_response(status)
        self.send_header('Content-Type','application/json')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())
    def do_POST(self):
        if self.path!='/api/review' or self.headers.get('Content-Type')!='application/json':
            return self.reply(400,{})
        key=os.getenv('WORKER_KEY')
        if key and not hmac.compare_digest(self.headers.get('Authorization',''),'Bearer '+key):
            return self.reply(403,{})
        if not lock.acquire(False):
            return self.reply(429,{})
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=16384:
                return self.reply(413,{})
            raw=self.rfile.read(size)
            data=json.loads(raw)
            if not isinstance(data['note'],str) or len(data['note'])>1200 or not isinstance(data['ids'],list):
                return self.reply(400,{})
            url=os.getenv('MED_URL','')
            if url.startswith('https://'):
                req=Request(url,raw,{'Content-Type':'application/json','Authorization':'Bearer '+os.environ['MED_KEY']})
                with urlopen(req,timeout=180) as r:
                    result=validate(data,json.loads(r.read(4096)))
            elif os.getenv('MED_LOCAL')=='1':
                result=review(data)
            else:
                return self.reply(503,{})
            self.reply(200,result)
        except Exception:
            self.reply(502,{})
        finally:
            lock.release()

if __name__=='__main__':
    ThreadingHTTPServer((os.getenv('HOST','127.0.0.1'),int(os.getenv('PORT','8000'))),Handler).serve_forever()
