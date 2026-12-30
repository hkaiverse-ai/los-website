"""Leanova's static-only ACA release and daily revision reconciliation.

No HK app, application API, identity grant, scale setting, revision deletion or
registry retention operation is reachable from this fixed-scope entry point.
"""
from __future__ import annotations

import argparse
import copy
import json
import os
import re
import subprocess
import time
import urllib.request
import urllib.error
from typing import Any, Callable

SUBSCRIPTION = "7d6b911f-a222-42ae-89e5-f95bd67389a1"
GROUP = "leanova-prod-rg"
APP = "leanova-website"
REGISTRY = "leanovaprodacr261209.azurecr.io"
SCOPE = ["--name", APP, "--resource-group", GROUP, "--subscription", SUBSCRIPTION]
HOST_ROUTES = {
    "sales.leanovaopexsolutions.com": "Every enquiry.",
    "inventory.leanovaopexsolutions.com": "quantity-engine.js",
    "store.leanovaopexsolutions.com": "A website that helps",
}

MAIN_HOSTS = ("leanovaopexsolutions.com", "www.leanovaopexsolutions.com")


class Held(RuntimeError):
    pass


def az(args: list[str]) -> Any:
    result = subprocess.run(["az", *args, "--only-show-errors", "--output", "json"],
                            check=True, capture_output=True, text=True, timeout=600)
    return json.loads(result.stdout or "null")


def app() -> dict[str, Any]:
    return az(["containerapp", "show", *SCOPE])


def revisions() -> list[dict[str, Any]]:
    return az(["containerapp", "revision", "list", *SCOPE, "--all"])


def inspect(value: dict[str, Any], rows: list[dict[str, Any]], *, allow_stopped: bool = False, allow_scaled_to_zero: bool = False) -> dict[str, Any]:
    """Resolve default traffic, labels and readiness without inferring null as zero."""
    try:
        properties = value["properties"]
        if value.get("name") != APP or properties["configuration"]["activeRevisionsMode"] != "Single":
            raise Held("Static website cleanup requires the exact app in Single mode")
        ready, latest = properties["latestReadyRevisionName"], properties["latestRevisionName"]
        if not ready or latest != ready:
            raise Held("A new revision is still reconciling; cleanup cannot run")
        by_name = {row["name"]: row for row in rows}
        if len(by_name) != len(rows):
            raise Held("Duplicate revision names")
        serving = by_name[ready]["properties"]
        if serving.get("active") is not True or serving.get("healthState") != "Healthy":
            raise Held("Serving revision health or activity is unknown")
        allowed_states = {"Running", "RunningAtMaxScale"}
        if allow_stopped:
            allowed_states.add("Stopped")
        if allow_scaled_to_zero and serving.get("runningState") == "ScaledToZero":
            minimum = serving["template"]["scale"].get("minReplicas")
            physical_count = serving.get("replicas")
            if type(minimum) is not int or minimum != 0 or type(physical_count) is not int or physical_count != 0:
                raise Held("Scale-to-zero wake requires known zero floor and replica count")
            allowed_states.add("ScaledToZero")
        if serving.get("runningState") not in allowed_states:
            raise Held("Serving revision running state is not admitted")
        labels, total, weights = set(), 0, {}
        traffic = properties["configuration"]["ingress"]["traffic"]
        if not isinstance(traffic, list) or not traffic:
            raise Held("Traffic is unknown")
        for row in traffic:
            weight = row.get("weight")
            if type(weight) is not int or not 0 <= weight <= 100:
                raise Held("Traffic weight is unknown")
            name = row.get("revisionName")
            if row.get("latestRevision") is True:
                if name and name != ready:
                    raise Held("Latest traffic route disagrees")
                name = ready
            if not isinstance(name, str) or name not in by_name or name in weights:
                raise Held("Traffic route is incomplete or duplicated")
            weights[name] = weight
            total += weight
            label = row.get("label")
            if label not in (None, ""):
                if not isinstance(label, str):
                    raise Held("Label route is unknown")
                labels.add(name)
        if total != 100 or weights.get(ready) != 100:
            raise Held("Cutover is not exactly 100 percent to the ready revision")
        candidates = []
        for row in rows:
            active = row["properties"].get("active")
            if type(active) is not bool:
                raise Held("Revision activity is unknown")
            if active and row["name"] != ready and row["name"] not in labels:
                candidates.append(row["name"])
        containers = serving["template"]["containers"]
        if len(containers) != 1:
            raise Held("Expected one static website container")
        return {"serving": ready, "image": containers[0]["image"],
                "protected": sorted(labels), "candidates": sorted(candidates),
                "fqdn": properties["configuration"]["ingress"]["fqdn"]}
    except (KeyError, TypeError, IndexError) as exc:
        raise Held("Incomplete website snapshot") from exc


def ready_snapshot(*, timeout: int = 90,
                   sleep: Callable[[float], None] = time.sleep) -> dict[str, Any]:
    deadline = time.monotonic() + timeout
    while True:
        value, rows = app(), revisions()
        try:
            return inspect(value, rows)
        except Held:
            # Only a fully validated healthy, active, 100%-serving Stopped
            # or known zero-floor/zero-replica ScaledToZero revision may wake. A transient state may be
            # observed again, but is never accepted or treated as zero replicas.
            try:
                state = inspect(value, rows, allow_stopped=True, allow_scaled_to_zero=True)
                break
            except Held as waiting:
                if str(waiting) != "Serving revision running state is not admitted":
                    raise
                if time.monotonic() >= deadline:
                    raise Held("Website running state remained unknown; no wake or mutation performed") from waiting
                sleep(3)
    fqdn = state["fqdn"]
    if not re.fullmatch(r"[a-z0-9.-]+\.azurecontainerapps\.io", fqdn):
        raise Held("Unexpected ACA hostname")
    # Pin the already admitted serving/configuration while waking it. Transient
    # runtime state may change; revision identity, routes and template may not.
    configuration = copy.deepcopy(value["properties"]["configuration"])
    template = copy.deepcopy(next(row for row in rows if row["name"] == state["serving"])["properties"]["template"])

    def recheck() -> dict[str, Any] | None:
        if time.monotonic() >= deadline:
            raise Held("Pre-write website wake deadline expired")
        current, current_rows = app(), revisions()
        props = current.get("properties", {})
        matching = [row for row in current_rows if row.get("name") == state["serving"]]
        if (current.get("name") != APP or props.get("configuration") != configuration
                or props.get("latestRevisionName") != state["serving"]
                or props.get("latestReadyRevisionName") != state["serving"]
                or len(matching) != 1
                or matching[0].get("properties", {}).get("template") != template
                or matching[0]["properties"].get("active") is not True
                or matching[0]["properties"].get("healthState") != "Healthy"):
            raise Held("Serving release changed while waking the website; pre-write hold")
        if time.monotonic() >= deadline:
            raise Held("Pre-write website wake deadline expired after metadata")
        try:
            return inspect(current, current_rows)
        except Held as waiting:
            # Unknown/transient runtime state is only observed, never accepted.
            # Known cold states retain the original scale/count validation.
            if matching[0]["properties"].get("runningState") in ("Stopped", "ScaledToZero"):
                inspect(current, current_rows, allow_stopped=True, allow_scaled_to_zero=True)
            elif str(waiting) != "Serving revision running state is not admitted":
                raise
            return None

    class NoWakeRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            raise Held("Pre-write website wake readiness redirect refused")

    url = "https://" + fqdn + "/healthz"
    opener = urllib.request.build_opener(NoWakeRedirect())
    for attempt in range(3):
        if attempt:
            recheck()
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise Held("Pre-write website wake deadline expired; no mutation performed")
        transient = False
        try:
            with opener.open(url, timeout=min(30, remaining)) as response:
                if response.geturl() != url:
                    raise Held("Pre-write website wake readiness redirect refused")
                if response.status in (502, 503, 504):
                    transient = True
                elif response.status != 200 or response.read(101) not in (b"ok", b"ok\n"):
                    raise Held("Pre-write website wake readiness endpoint failed")
        except urllib.error.HTTPError as error:
            if error.code not in (502, 503, 504):
                raise Held("Pre-write website wake readiness HTTP status refused") from error
            transient = True
        except (TimeoutError, urllib.error.URLError) as error:
            if not isinstance(error, TimeoutError) and not isinstance(error.reason, TimeoutError):
                raise Held("Pre-write website wake readiness transport refused") from error
            transient = True
        except OSError as error:
            raise Held("Pre-write website wake readiness transport refused") from error
        if not transient:
            break
        remaining = deadline - time.monotonic()
        if attempt == 2 or remaining <= 0:
            raise Held("Pre-write website wake readiness exhausted; no mutation performed")
        sleep(min(3, remaining))
    while True:
        fresh = recheck()
        if fresh is not None:
            return fresh
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise Held("Pre-write website did not resume a verified running state")
        sleep(min(3, remaining))


def wait_ready(expected: str, image: str, *, timeout: int = 240,
               sleep: Callable[[float], None] = time.sleep) -> dict[str, Any]:
    deadline = time.monotonic() + timeout
    while True:
        try:
            state = inspect(app(), revisions())
            if state["serving"] == expected and state["image"] == image:
                return state
        except Held:
            pass
        if time.monotonic() >= deadline:
            raise Held("Expected website revision did not become healthy at 100 percent")
        sleep(5)


def route_checks(fqdn: str, *, allow_previous_inventory: bool = False) -> dict[str, Any]:
    if not re.fullmatch(r"[a-z0-9.-]+\.azurecontainerapps\.io", fqdn):
        raise Held("Unexpected ACA hostname")
    # Verify actual HTTPS/SNI endpoints; apex DNS migration is independent of
    # proving the container's homepage and the three active service domains.
    current = app()
    ingress = current["properties"]["configuration"]["ingress"]
    if current.get("name") != APP or ingress.get("fqdn") != fqdn:
        raise Held("Website ingress changed before route verification")
    bindings = ingress.get("customDomains") or []
    if not isinstance(bindings, list):
        raise Held("Website domain bindings are unknown")
    bound = {row.get("name") for row in bindings
             if isinstance(row, dict) and row.get("bindingType") == "SniEnabled"
             and row.get("certificateId")}
    routes = {fqdn: "Lean consulting", **HOST_ROUTES}
    for host in MAIN_HOSTS:
        if host in bound:
            routes[host] = "Lean consulting"
    for host, expected in routes.items():
        url = "https://" + host + "/"
        with urllib.request.urlopen(url, timeout=30) as response:
            body = response.read(1_000_000).decode("utf-8")
            matches = expected in body
            if allow_previous_inventory and host == "inventory.leanovaopexsolutions.com":
                matches = matches or ("Know your stock." in body and "workspace-engine.js" in body)
            if response.status != 200 or response.geturl() != url or not matches:
                raise Held("A website HTTPS route failed verification")
    with urllib.request.urlopen("https://" + fqdn + "/healthz", timeout=20) as response:
        if response.status != 200 or response.read(100).strip() != b"ok":
            raise Held("Website readiness endpoint failed")
    return {"verified_https_hosts": list(routes),
            "main_domain_pending": [host for host in MAIN_HOSTS if host not in bound]}


def cleanup(*, expected_serving: str | None = None,
            expected_image: str | None = None) -> dict[str, Any]:
    initial = ready_snapshot()
    if ((expected_serving is not None and initial["serving"] != expected_serving)
            or (expected_image is not None and initial["image"] != expected_image)):
        raise Held("The release changed before post-deploy retirement")
    changed = []
    for target in initial["candidates"]:
        # Re-read both authorities immediately before every single write.
        fresh = inspect(app(), revisions())
        if (fresh["serving"], fresh["image"]) != (initial["serving"], initial["image"]):
            raise Held("Serving revision changed during cleanup")
        if target not in fresh["candidates"]:
            continue
        az(["containerapp", "revision", "deactivate", *SCOPE, "--revision", target])
        deadline = time.monotonic() + 90
        while True:
            value, rows = app(), revisions()
            after = inspect(value, rows)
            if (after["serving"], after["image"]) != (initial["serving"], initial["image"]):
                raise Held("Serving revision changed after deactivation")
            target_row = next((row for row in rows if row["name"] == target), None)
            if target_row is None:
                raise Held("Retired revision history unexpectedly disappeared")
            replicas = az(["containerapp", "replica", "list", *SCOPE, "--revision", target])
            if target_row["properties"].get("active") is False and replicas == []:
                changed.append(target)
                break
            if time.monotonic() >= deadline:
                raise Held("Retired replica drain was not confirmed; no next target")
            time.sleep(3)
    return {"status": "CLEAN", "serving": initial["serving"], "deactivated": changed,
            "history_deleted": False, "scale_changed": False}


SIGNIN_SECRETS = ("website-session-secret", "website-google-client-secret", "website-microsoft-client-secret")


def signin_env_args(env: dict[str, str] | None = None) -> list[str]:
    """Website Google / Microsoft sign-in settings for the new revision (see signin.mjs).

    WEBSITE_SIGNIN=true switches it on, =false switches it off, unset leaves the app as it is.
    Secret values never appear here: the workflow stores them as Container App secrets first and
    the revision only receives secretref: names. Client IDs are public identifiers.
    """
    env = os.environ if env is None else env
    mode = env.get("WEBSITE_SIGNIN", "")
    if mode == "false":
        return ["--set-env-vars", "SIGNIN_ENABLED=false"]
    if mode != "true":
        return []
    google = env.get("WEBSITE_GOOGLE_CLIENT_ID", "")
    microsoft = env.get("WEBSITE_MICROSOFT_CLIENT_ID", "")
    if google and not re.fullmatch(r"[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com", google):
        raise Held("Unexpected Google client ID")
    if microsoft and not re.fullmatch(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", microsoft):
        raise Held("Unexpected Microsoft client ID")
    if not (google or microsoft):
        raise Held("Sign-in needs a Google or Microsoft client ID")
    out = ["SIGNIN_ENABLED=true", "SIGNIN_HOSTS=leanovaopexsolutions.com",
           "SESSION_SECRET=secretref:website-session-secret"]
    if google:
        out += ["GOOGLE_CLIENT_ID=" + google, "GOOGLE_CLIENT_SECRET=secretref:website-google-client-secret"]
    if microsoft:
        out += ["MICROSOFT_ISSUER=https://login.microsoftonline.com/common/v2.0",
                "MICROSOFT_CLIENT_ID=" + microsoft,
                "MICROSOFT_CLIENT_SECRET=secretref:website-microsoft-client-secret"]
    return ["--set-env-vars", *out]


def enquiry_env_args(env: dict[str, str] | None = None) -> list[str]:
    """Website enquiry email settings for the new revision (see enquiry-email-sink.mjs).

    WEBSITE_ENQUIRY_EMAIL=true switches it on, =false switches it off, unset leaves the app as it is.
    An enquiry has one destination and start.mjs ignores email while Dynamics is enabled, so switching email
    on also switches Dynamics off. Switching email off does not switch Dynamics back on.
    The connection string is never passed here, only its secretref: name.
    """
    env = os.environ if env is None else env
    mode = env.get("WEBSITE_ENQUIRY_EMAIL", "")
    if mode == "false":
        return ["--set-env-vars", "ENQUIRY_EMAIL_ENABLED=false"]
    if mode != "true":
        return []
    sender = env.get("WEBSITE_EMAIL_SENDER", "")
    if not re.fullmatch(r"[A-Za-z0-9._-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", sender):
        raise Held("Unexpected enquiry email sender")
    # One trusted proxy: the Container Apps ingress. Each visitor then has their own rate limit.
    return ["--set-env-vars", "ENQUIRY_EMAIL_ENABLED=true", "ENQUIRY_EMAIL_SENDER=" + sender,
            "ENQUIRY_EMAIL_CONNECTION=secretref:website-email-connection", "ENQUIRY_TRUST_PROXY_HOPS=1",
            "DIRECT_DYNAMICS_ENABLED=false"]


def release_env_args(env: dict[str, str] | None = None) -> list[str]:
    """All revision settings under a single --set-env-vars flag."""
    values = signin_env_args(env)[1:] + enquiry_env_args(env)[1:]
    return ["--set-env-vars", *values] if values else []


def deploy(image: str, suffix: str) -> dict[str, Any]:
    if not re.fullmatch(re.escape(REGISTRY) + r"/leanova-website@sha256:[a-f0-9]{64}", image):
        raise Held("An exact image digest in the dedicated registry is required")
    if not re.fullmatch(r"rel-[a-f0-9]{12}-[1-9][0-9]*-[1-9][0-9]*", suffix):
        raise Held("Unexpected release identity")
    settings = release_env_args()  # checked before any Azure read or write
    before = ready_snapshot()
    if "@sha256:" not in before["image"]:
        raise Held("Rollback image must already be pinned by digest")
    expected = APP + "--" + suffix
    try:
        az(["containerapp", "update", *SCOPE, "--image", image, "--revision-suffix", suffix, *settings])
        state = wait_ready(expected, image)
        routes = route_checks(state["fqdn"])
    except Exception as primary:
        # Only roll back a revision this invocation owns; never overwrite a
        # concurrent manual release, and never retry an unknown mutation.
        current = app()
        latest = current["properties"].get("latestRevisionName")
        if latest == before["serving"]:
            raise Held("Deployment failed before replacing the previous serving revision") from primary
        if latest != expected:
            raise Held("Unknown concurrent release; no rollback write admitted") from primary
        rollback_suffix = suffix.replace("rel-", "rb-", 1)
        az(["containerapp", "update", *SCOPE, "--image", before["image"],
            "--revision-suffix", rollback_suffix])
        recovered = wait_ready(APP + "--" + rollback_suffix, before["image"])
        route_checks(recovered["fqdn"], allow_previous_inventory=True)
        raise Held("Release failed; previous image restored and verified") from primary
    return {"status": "DEPLOYED", "revision": expected, "image": image, "routes": routes,
            "retirement": cleanup(expected_serving=expected, expected_image=image)}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["deploy", "cleanup"])
    parser.add_argument("--image")
    parser.add_argument("--suffix")
    parser.add_argument("--receipt", required=True)
    args = parser.parse_args()
    try:
        result = deploy(args.image or "", args.suffix or "") if args.action == "deploy" else cleanup()
        code = 0
    except Exception as error:
        # Held messages originate only from fixed strings in this controller.
        # Never print provider response bodies, environment or credentials.
        reason = str(error) if isinstance(error, Held) else type(error).__name__
        result, code = {"status": "FAILED_OR_UNKNOWN", "action": args.action,
                        "reason": reason,
                        "retry": "Inspect the native state before retrying"}, 1
        print("::error title=Website ACA operation incomplete::See the saved receipt and inspect native state before retrying.")
    from pathlib import Path
    Path(args.receipt).write_text(json.dumps(result, sort_keys=True) + "\n")
    print(json.dumps(result, sort_keys=True))
    return code


if __name__ == "__main__":
    raise SystemExit(main())
