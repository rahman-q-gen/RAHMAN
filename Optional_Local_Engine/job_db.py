"""Durable SQL metadata and per-chunk SHA-256 receipts. SQLite (default) or PostgreSQL."""
from __future__ import annotations
import os,sqlite3,time,contextlib
from pathlib import Path
SCHEMA=[
"""CREATE TABLE IF NOT EXISTS jobs(
 id TEXT PRIMARY KEY, tool TEXT NOT NULL, filename TEXT NOT NULL, input_size BIGINT NOT NULL,
 received BIGINT NOT NULL DEFAULT 0, state TEXT NOT NULL,
 progress INTEGER NOT NULL DEFAULT 0, message TEXT NOT NULL,
 created DOUBLE PRECISION NOT NULL, touched DOUBLE PRECISION NOT NULL,
 output_name TEXT, output_size BIGINT, target BIGINT
)""",
"""CREATE TABLE IF NOT EXISTS chunks(
 job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
 byte_offset BIGINT NOT NULL, byte_length BIGINT NOT NULL, sha256 TEXT NOT NULL,
 PRIMARY KEY(job_id,byte_offset)
)""",
"CREATE INDEX IF NOT EXISTS jobs_state_idx ON jobs(state,touched)"]
class JobDB:
    def __init__(self,path:Path,url:str=''):
        self.path=path;self.url=url;self.is_pg=bool(url)
        if self.is_pg:
            from psycopg import connect
            from psycopg.rows import dict_row
            self.connect_pg=lambda:connect(self.url,row_factory=dict_row,connect_timeout=8)
        with self.conn() as c:
            for sql in SCHEMA:self.exec(c,sql)
    @contextlib.contextmanager
    def conn(self):
        if self.is_pg:c=self.connect_pg()
        else:
            c=sqlite3.connect(self.path,timeout=15);c.row_factory=sqlite3.Row
            c.execute('PRAGMA foreign_keys = ON');c.execute('PRAGMA journal_mode = WAL');c.execute('PRAGMA synchronous = FULL')
        try:
            yield c;c.commit()
        except BaseException:c.rollback();raise
        finally:c.close()
    def exec(self,c,sql,params=()):return c.execute(sql.replace('?','%s') if self.is_pg else sql,params)
    def one(self,id):
        with self.conn() as c:
            r=self.exec(c,'SELECT * FROM jobs WHERE id=?',(id,)).fetchone();return dict(r) if r else None
    def all(self):
        with self.conn() as c:return [dict(r) for r in self.exec(c,'SELECT * FROM jobs ORDER BY created DESC').fetchall()]
    def create(self,id,tool,filename,size,target):
        t=time.time()
        with self.conn() as c:self.exec(c,'INSERT INTO jobs(id,tool,filename,input_size,state,progress,message,created,touched,target) VALUES(?,?,?,?,?,?,?,?,?,?)',(id,tool,filename,size,'waiting',0,'Waiting for upload',t,t,target))
    def status(self,id,state,progress,message,output_name=None,output_size=None,touch=True):
        with self.conn() as c:self.exec(c,'UPDATE jobs SET state=?,progress=?,message=?,output_name=?,output_size=?,touched=CASE WHEN ?=1 THEN ? ELSE touched END WHERE id=?',(state,int(progress or 0),str(message)[:1000],output_name,output_size,1 if touch else 0,time.time(),id))
    def touch(self,id):
        with self.conn() as c:self.exec(c,'UPDATE jobs SET touched=? WHERE id=?',(time.time(),id))
    def record(self,id,offset,length,digest,total):
        # Same durable transaction: receipt + confirmed offset.
        with self.conn() as c:
            r=self.exec(c,'SELECT received,state FROM jobs WHERE id=?',(id,)).fetchone()
            if not r or r['received']!=offset or r['state'] not in ('waiting','uploading'):raise ValueError('Upload state has changed.')
            self.exec(c,'INSERT INTO chunks(job_id,byte_offset,byte_length,sha256) VALUES(?,?,?,?)',(id,offset,length,digest))
            self.exec(c,'UPDATE jobs SET received=?,state=?,progress=?,message=?,touched=? WHERE id=?',(offset+length,'uploading',int(65*(offset+length)/total),'Chunk verified and committed',time.time(),id))
    def chunks(self,id):
        with self.conn() as c:return [dict(r) for r in self.exec(c,'SELECT byte_offset,byte_length,sha256 FROM chunks WHERE job_id=? ORDER BY byte_offset',(id,)).fetchall()]
    def delete(self,id):
        with self.conn() as c:self.exec(c,'DELETE FROM jobs WHERE id=?',(id,))
