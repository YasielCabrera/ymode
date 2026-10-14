#!/usr/bin/env python3
"""Prepare a mapped three-way pstack port outside both source repositories."""

import argparse
import collections
import json
from pathlib import Path, PurePosixPath
import re
import subprocess

PREFIXES = ("pstack/skills/", "pstack/agents/")


def git(repo, *args):
    return subprocess.check_output(["git", "-C", str(repo), *args])


def tree(repo, revision, prefix="."):
    entries = {}
    for entry in git(repo, "ls-tree", "-rz", revision, "--", prefix).split(b"\0"):
        if entry:
            metadata, path = entry.split(b"\t", 1)
            mode, kind, oid = metadata.decode().split()
            if kind == "blob":
                entries[path.decode()] = (mode, oid)
    return entries


def map_path(path):
    mapped = path.removeprefix("pstack/")
    for source, target in [
        ("skills/poteto-mode/", "skills/ymode/"),
        ("skills/setup-pstack/", "skills/setup-ymode/"),
        ("skills/poteto-help/", "skills/ymode-help/"),
        ("agents/poteto-agent.md", "agents/yagent.md"),
        ("agents/comment-sicko.md", "agents/comment-killer.md"),
    ]:
        mapped = mapped.replace(source, target)
    return mapped


def normalize(data, path):
    text = data.decode()
    urls = []

    def preserve_url(match):
        urls.append(match[0])
        return f"YM_UPSTREAM_URL_{len(urls) - 1}_END"

    text = re.sub(r"https?://[^\s<>\"'`()]+", preserve_url, text)
    text = text.replace("`deslop` skill from the `cursor-team-kit` plugin", "`code-cleanup` skill")
    text = text.replace("`/deslop` from `cursor-team-kit`", "`/code-cleanup`")
    text = text.replace("cursor-team-kit:deslop", "code-cleanup").replace("/deslop", "/code-cleanup")
    for source, target in [
        ("~/.cursor/rules/pstack-models.mdc", ".ymode/preferences.md"),
        ("setup-pstack", "setup-ymode"),
        ("poteto-agent", "yagent"),
        ("comment-sicko", "comment-killer"),
        ("poteto-help", "ymode-help"),
        ("poteto-mode", "ymode"),
        ("Poteto Mode", "Ymode"),
        ("Poteto mode", "Ymode"),
        ("Poteto subagent", "Ymode subagent"),
        ("poteto's", "Yasiel's"),
        ("unslopped", "deslopped"),
        ("unslop", "deslop"),
        ("@pstack/poteto-tools", "@ymode/ymode-tools"),
    ]:
        text = text.replace(source, target)
    if path.endswith(".md"):
        for source, target in [("Task", "agent tool"), ("AskQuestion", "question tool")]:
            suffix = r"(?! as a verb phrase)" if source == "Task" else ""
            text = re.sub(r"\b" + source + r"\b" + suffix, target, text)
        if text.startswith("---\n"):
            ending = text.index("\n---", 4)
            metadata = text[4:ending]
            metadata = re.sub(r"^(?:mode|icon|color|reminder|disable-model-invocation|is_background):.*\n?", "", metadata, flags=re.M)
            if path.endswith("/SKILL.md"):
                metadata = re.sub(r"^name:.*$", "name: " + PurePosixPath(map_path(path)).parent.name, metadata, flags=re.M)
            text = "---\n" + metadata.rstrip("\n") + text[ending:]
    for i, url in enumerate(urls):
        text = text.replace(f"YM_UPSTREAM_URL_{i}_END", url)
    return text.encode()


def write(root, path, data, mode="100644"):
    destination = root / path
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(data)
    destination.chmod(int(mode, 8) & 0o777)
    return destination


def prepare(upstream, local, output, base, target, local_ref):
    upstream, local, output = upstream.resolve(), local.resolve(), output.resolve()
    if output.is_relative_to(upstream) or output.is_relative_to(local):
        raise ValueError("Output must be outside both repositories")
    revisions = {"base": git(upstream, "rev-parse", base + "^{commit}").decode().strip(),
                 "target": git(upstream, "rev-parse", target + "^{commit}").decode().strip(),
                 "local": git(local, "rev-parse", local_ref + "^{commit}").decode().strip()}
    inputs = {"upstream": str(upstream), "local": str(local), "revisions": revisions}
    record = output / "inputs.json"
    if output.exists() and any(output.iterdir()):
        if not record.is_file() or json.loads(record.read_text()) != inputs:
            raise ValueError("Nonempty output has different inputs; choose a new directory")
    output.mkdir(parents=True, exist_ok=True)
    record.write_text(json.dumps(inputs, indent=2) + "\n")
    old, new = tree(upstream, revisions["base"], "pstack"), tree(upstream, revisions["target"], "pstack")
    current = tree(local, revisions["local"])
    rows = []
    for path in sorted(old.keys() | new.keys()):
        if not path.startswith(PREFIXES) or path.startswith("pstack/skills/unslop/") or old.get(path) == new.get(path):
            continue
        mapped = map_path(path)
        row = {"upstream": path, "local": mapped, "result": "", "conflicts": 0}
        if path not in new:
            row["result"] = "deletion-review"
        else:
            incoming = write(output / "incoming", mapped, normalize(git(upstream, "cat-file", "blob", new[path][1]), path), new[path][0])
            if path not in old:
                row["result"] = "addition-collision" if mapped in current else "new"
                if mapped not in current:
                    write(output / "merged", mapped, incoming.read_bytes(), new[path][0])
            elif mapped not in current:
                row["result"] = "missing-local"
            else:
                base_file = write(output / "base", mapped, normalize(git(upstream, "cat-file", "blob", old[path][1]), path), old[path][0])
                local_file = write(output / "current", mapped, git(local, "cat-file", "blob", current[mapped][1]), current[mapped][0])
                merge = subprocess.run(["git", "merge-file", "-p", "--diff3", "-L", mapped, "-L", revisions["base"], "-L", revisions["target"], str(local_file), str(base_file), str(incoming)], capture_output=True)
                if merge.returncode < 0 or merge.returncode > 127:
                    raise RuntimeError(merge.stderr.decode())
                write(output / "merged", mapped, merge.stdout, current[mapped][0])
                row["conflicts"] = len(re.findall(br"^<<<<<<< ", merge.stdout, flags=re.M))
                row["result"] = "conflict" if row["conflicts"] else "clean"
        rows.append(row)
    report = {"revisions": revisions, "counts": dict(collections.Counter(row["result"] for row in rows)), "files": rows}
    (output / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--upstream", type=Path, required=True)
    parser.add_argument("--local", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--base", required=True)
    parser.add_argument("--target", required=True)
    parser.add_argument("--local-ref", default="HEAD")
    args = parser.parse_args()
    report = prepare(args.upstream, args.local, args.output, args.base, args.target, args.local_ref)
    print(json.dumps({"revisions": report["revisions"], "counts": report["counts"], "output": str(args.output.resolve())}))


if __name__ == "__main__":
    main()
