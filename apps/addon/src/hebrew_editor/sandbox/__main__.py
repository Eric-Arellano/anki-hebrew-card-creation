import argparse
import signal

from hebrew_editor.sandbox.server import Sandbox, SandboxServer


def main() -> None:
    parser = argparse.ArgumentParser(
        prog="sandbox", description="A sandbox Anki that speaks AnkiConnect on 127.0.0.1."
    )
    parser.add_argument("scenario", nargs="?", help="a scenario in tests/scenarios/, without .json")
    parser.add_argument("--port", type=int, default=0, help="the port, or 0 for a free one")
    args = parser.parse_args()

    # Whatever started the sandbox stops it with SIGTERM, whose default skips the cleanup below and
    # leaves the collection's folder behind.
    signal.signal(signal.SIGTERM, signal.default_int_handler)
    try:
        sandbox = Sandbox(args.scenario)
    # A scenario that doesn't exist, or names a fixture that doesn't, is a mistake in the command
    # or the scenario, not in the sandbox, so it gets a line rather than a traceback.
    except (ValueError, OSError) as error:
        parser.error(str(error))
    server = SandboxServer(sandbox, args.port)
    # The first line out is the URL and the second the Forvo folder, for whatever started the
    # sandbox to read.
    print(f"http://127.0.0.1:{server.server_port}", flush=True)
    print(sandbox.forvo_downloads, flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        # Ctrl-C reaches the sandbox, and `pnpm sandbox` then sends SIGTERM too, which must not
        # cut the cleanup short.
        signal.signal(signal.SIGINT, signal.SIG_IGN)
        signal.signal(signal.SIGTERM, signal.SIG_IGN)
        server.server_close()
        sandbox.close()


if __name__ == "__main__":
    main()
