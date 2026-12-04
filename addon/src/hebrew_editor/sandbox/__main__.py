import argparse

from hebrew_editor.sandbox.server import Sandbox, SandboxServer


def main() -> None:
    parser = argparse.ArgumentParser(
        prog="sandbox", description="A sandbox Anki that speaks AnkiConnect on 127.0.0.1."
    )
    parser.add_argument("scenario", nargs="?", help="a scenario in tests/scenarios/, without .json")
    parser.add_argument("--port", type=int, default=0, help="the port, or 0 for a free one")
    args = parser.parse_args()

    sandbox = Sandbox(args.scenario)
    server = SandboxServer(sandbox, args.port)
    # The first line out is the URL, for whatever started the sandbox to read.
    print(f"http://127.0.0.1:{server.server_port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        sandbox.close()


if __name__ == "__main__":
    main()
