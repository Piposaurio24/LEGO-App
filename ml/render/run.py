"""Make thousands of pictures with render.py. Safe to stop at any time and start again.

    python ml/render/run.py <ldraw complete.zip> <output folder> --count 20000

Works in batches, two at a time, and starts Blender afresh for each one, so a crash or a
memory leak costs one batch at most. To stop, press Ctrl+C. The same command goes on where
it stopped. Runs at low priority, so the computer stays usable.
"""

import argparse
import re
import shutil
import subprocess
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

RENDER = Path(__file__).resolve().parent / "render.py"
LOW_PRIORITY = getattr(subprocess, "BELOW_NORMAL_PRIORITY_CLASS", 0)  # Windows only
MIN_FREE_GB = 3
TRIES = 3

running: set[subprocess.Popen] = set()
stop = threading.Event()


def finished(out: Path) -> set[int]:
    return {int(p.stem) for p in (out / "labels").glob("*.json") if re.fullmatch(r"\d{6}", p.stem)}


def render(options: list[str], log: Path, minutes: float) -> bool:
    """Run render.py once. False if it fails or takes far too long."""
    with open(log, "a", encoding="utf-8") as f:
        job = subprocess.Popen([sys.executable, str(RENDER), *options], stdout=f, stderr=subprocess.STDOUT, creationflags=LOW_PRIORITY)
        running.add(job)
        try:
            return job.wait(minutes * 60) == 0
        except subprocess.TimeoutExpired:
            return False
        finally:
            job.kill()
            job.wait()
            running.discard(job)


def main() -> None:
    ask = argparse.ArgumentParser(description="Make thousands of labelled pictures.")
    ask.add_argument("library", help="LDraw's complete.zip")
    ask.add_argument("out", type=Path, help="folder for the pictures")
    ask.add_argument("--count", type=int, default=20000)
    ask.add_argument("--seed", type=int, default=2)
    ask.add_argument("--batch", type=int, default=250)
    ask.add_argument("--workers", type=int, default=2, help="two keep a 6 GB graphics card busy")
    a = ask.parse_args()

    logs = a.out / "logs"
    logs.mkdir(parents=True, exist_ok=True)
    done = finished(a.out)
    todo = [s for s in range(0, a.count, a.batch) if not done.issuperset(range(s, min(s + a.batch, a.count)))]
    before = sum(n < a.count for n in done)
    print(f"{before} of {a.count} pictures are there; {len(todo)} batches to go", flush=True)

    def batch(start: int) -> int | None:
        count = min(a.batch, a.count - start)
        options = [a.library, str(a.out), "--all-classes", "--no-list", "--seed", str(a.seed), "--start", str(start), "--count", str(count)]
        for _ in range(TRIES):
            if stop.is_set():
                return None
            if shutil.disk_usage(a.out).free < MIN_FREE_GB * 1e9:
                stop.set()
                print(f"Stopped: less than {MIN_FREE_GB} GB free on the drive", flush=True)
                return None
            if render(options, logs / f"{start:06d}.log", minutes=10 + count / 4):
                return start
        return None

    began, failed = time.time(), []
    with ThreadPoolExecutor(a.workers) as pool:
        jobs = {pool.submit(batch, start): start for start in todo}
        try:
            for job in as_completed(jobs):
                if job.result() is None:
                    failed.append(jobs[job])
                    if len(failed) >= 3:  # something is wrong with all of them
                        stop.set()
                    continue
                have = sum(n < a.count for n in finished(a.out))
                hours = (time.time() - began) / 3600 / max(have - before, 1) * (a.count - have)
                print(f"{time.strftime('%H:%M')}  {have} of {a.count}, about {hours:.1f} hours left", flush=True)
        except KeyboardInterrupt:
            stop.set()
            for process in list(running):
                process.kill()
            pool.shutdown(cancel_futures=True)
            sys.exit("Stopped. Use the same command to go on.")
    if failed or stop.is_set():
        sys.exit(f"Not finished. Batches with a problem: {sorted(failed)[:10]}. See {logs}")

    print("Writing the list of all boxes", flush=True)
    if not render([a.library, str(a.out), "--all-classes", "--count", "0"], logs / "list.log", minutes=30):
        sys.exit(f"Couldn't write the list. See {logs / 'list.log'}")
    print(f"Done: {a.count} pictures in {a.out}")


if __name__ == "__main__":
    main()
