"""One nonblocking worker slot for the existing single Linux container."""
import os
import stat
import sys
from contextlib import contextmanager
from contextvars import ContextVar

if sys.platform == "linux":
    import fcntl


class WorkerBusy(Exception):
    pass


class WorkerUnavailable(Exception):
    pass


_FD = ContextVar("pvp_worker_fd", default=None)


def _check(info, kind, mode):
    if (not kind(info.st_mode) or info.st_uid != os.geteuid()
            or stat.S_IMODE(info.st_mode) != mode):
        raise WorkerUnavailable("Invalid worker slot ownership or mode")


def _open_lock():
    uid = os.geteuid()
    with_parent = os.open("/tmp", os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    folder = f"vigil-pvp-worker-{uid}"
    try:
        try:
            os.mkdir(folder, mode=0o700, dir_fd=with_parent)
        except FileExistsError:
            pass
        directory = os.open(
            folder, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=with_parent,
        )
        try:
            _check(os.fstat(directory), stat.S_ISDIR, 0o700)
            fd = os.open("slot", os.O_RDONLY | os.O_CREAT | os.O_NOFOLLOW | os.O_NONBLOCK,
                         mode=0o600, dir_fd=directory)
            try:
                info = os.fstat(fd)
                _check(info, stat.S_ISREG, 0o600)
                if info.st_nlink != 1:
                    raise WorkerUnavailable("Worker slot has unexpected links")
                return fd
            except BaseException:
                os.close(fd)
                raise
        finally:
            os.close(directory)
    finally:
        os.close(with_parent)


@contextmanager
def worker_slot():
    if sys.platform != "linux" or _FD.get() is not None:
        raise WorkerUnavailable("Unsupported or nested worker slot")
    try:
        fd = _open_lock()
    except OSError as exc:
        raise WorkerUnavailable("Worker slot unavailable") from exc
    try:
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as exc:
            raise WorkerBusy from exc
        except OSError as exc:
            raise WorkerUnavailable("Worker slot unavailable") from exc
        token = _FD.set(fd)
        try:
            yield
        finally:
            _FD.reset(token)
    finally:
        # Never explicitly unlock or unlink: the child owns the same description.
        os.close(fd)


def child_fds():
    fd = _FD.get()
    if fd is None:
        raise WorkerUnavailable("No worker slot held")
    return (fd,)
