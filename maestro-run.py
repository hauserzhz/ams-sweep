import sys
from virtuoso_bridge import VirtuosoClient

session, lib, cell = sys.argv[1:]
client = VirtuosoClient.from_env()
maestro = client.maestro
guard = client.dialogs.enable_guard(protect_inflight=True)
if guard.status != "clear":
    raise SystemExit("Check Virtuoso dialogs before running.")
state = maestro.get_session_state(session)
if state.access != "editing" or state.unsaved or (state.lib, state.cell, state.view) != (lib, cell, "maestro"):
    raise SystemExit("Check the saved Maestro session, library and cell.")
history, status = maestro.run_and_wait(session=session, lib=lib, cell=cell, check=True)
print(history, status)
if status != "done":
    raise SystemExit("Check Maestro history before retrying.")
