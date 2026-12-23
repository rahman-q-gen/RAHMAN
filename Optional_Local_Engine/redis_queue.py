"""Optional Redis FIFO accelerator; SQL remains authoritative and restart-safe.
Only opaque job IDs enter Redis. On Redis failure the SQL queue runs normally.
"""
import os,hashlib,time
class RedisQueue:
    def __init__(self,work):
        self.url=os.environ.get('RESIZE_REDIS_URL','');self.client=None;self.enabled=bool(self.url);self.healthy=False;self.retry=0
        self.key='resize:v4:queue:'+hashlib.sha256(str(work).encode()).hexdigest()[:20]
    def connect(self):
        if not self.enabled or time.monotonic()<self.retry:return False
        if self.client is not None:return True
        try:
            import redis
            self.client=redis.Redis.from_url(self.url,decode_responses=True,socket_connect_timeout=.5,socket_timeout=.5)
            self.client.ping();self.healthy=True;return True
        except Exception:self.client=None;self.healthy=False;self.retry=time.monotonic()+15;return False
    def failed(self):self.client=None;self.healthy=False;self.retry=time.monotonic()+15
    def notify(self,id):
        if not self.connect():return
        try:
            p=self.client.pipeline();p.rpush(self.key,id);p.ltrim(self.key,-256,-1);p.expire(self.key,86400);p.execute()
        except Exception:self.failed()
    def next(self):
        if not self.connect():return None
        try:return self.client.lpop(self.key)
        except Exception:self.failed();return None
    @property
    def label(self):return 'Redis + SQL' if self.healthy else ('SQL (Redis unavailable)' if self.enabled else 'SQL')
