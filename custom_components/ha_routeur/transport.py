"""Read a fixed local script over a pinned SSH connection."""
import asyncio
from pathlib import Path
import asyncssh
from .inventory import decode


async def fetch(hass, data):
    script = await hass.async_add_executor_job(Path(__file__).with_name("probe.sh").read_text)
    async with asyncio.timeout(22):
        key = await asyncssh.get_server_host_key(data["host"], data["port"], config=None)
        if not key or key.get_fingerprint() != data["fingerprint"].strip():
            raise ValueError("fingerprint")
        async with asyncssh.connect(
            data["host"], data["port"], username=data["username"], config=None,
            password=data["password"], known_hosts=([key], [], []),
            client_keys=[], agent_path=None, preferred_auth="password,keyboard-interactive"
        ) as client:
            response = await client.run("sh -s", input=script, check=True)
            if decode(response.stdout) is None:
                raise ValueError("payload")
            return response.stdout
