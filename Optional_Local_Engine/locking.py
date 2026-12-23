"""Cross-platform advisory locks for a single server and independent workers."""
import os
class FileLock:
    def __init__(self,path):
        self.fp=open(path,'a+b');self.fp.seek(0)
        if os.fstat(self.fp.fileno()).st_size==0:self.fp.write(b'0');self.fp.flush()
        self.fp.seek(0);self.acquired=False
    def acquire(self):
        if self.acquired:return True
        try:
            if os.name=='nt':
                import msvcrt
                msvcrt.locking(self.fp.fileno(),msvcrt.LK_NBLCK,1)
            else:
                import fcntl
                fcntl.flock(self.fp.fileno(),fcntl.LOCK_EX|fcntl.LOCK_NB)
            self.acquired=True;return True
        except OSError:return False
    def close(self):
        if not self.fp.closed:self.fp.close()
def locked(path):
    lock=FileLock(path)
    try:return not lock.acquire()
    finally:lock.close()
