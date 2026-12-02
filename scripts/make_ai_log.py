#!/usr/bin/env python3
"""Create ai-log/session_NN_full.md and ai-log/NN_slug.md from the latest Claude Code session.

Run from the repository root.

By default the record uses your LATEST prompt and the assistant answers after it.
Use --match "text" to pick the latest prompt that CONTAINS that text instead
(useful when you have sent short follow-up messages after the real prompt).
The response is cut at the next user message.

Usage:
  python3 scripts/make_ai_log.py 3 testing "Testing: ..." --match "Now testing" \
      --phase testing --reqs "AC-01..AC-14" --used "..." --problems "..." --changes "..." --verify "..." --decision "..."
"""
import argparse
import datetime
import glob
import json
import os
import sys

ap = argparse.ArgumentParser()
ap.add_argument("num")
ap.add_argument("slug")
ap.add_argument("title")
ap.add_argument("--match", default=None, help="pick the latest user message containing this text")
ap.add_argument("--phase", default="implementation")
ap.add_argument("--reqs", default="TODO(Ali)")
ap.add_argument("--model", default="Sonnet 5.5")
ap.add_argument("--context", default="AGENTS.md, docs/01-03, content/facts.md, repository files")
ap.add_argument("--used", default="TODO(Ali)")
ap.add_argument("--problems", default="TODO(Ali)")
ap.add_argument("--changes", default="TODO(Ali)")
ap.add_argument("--verify", default="TODO(Ali)")
ap.add_argument("--decision", default="TODO(Ali)")
a = ap.parse_args()

n = f"{int(a.num):02d}"
base = os.path.expanduser("~/.claude/projects/")
files = glob.glob(base + "*portfolio-site*/*.jsonl")
if not files:
    sys.exit("No Claude Code session found for portfolio-site")
src = max(files, key=os.path.getmtime)

msgs = []
for line in open(src, encoding="utf-8"):
    m = json.loads(line)
    if m.get("type") not in ("user", "assistant"):
        continue
    c = m["message"]["content"]
    if isinstance(c, list):
        c = "\n".join(x.get("text", "") for x in c if x.get("type") == "text")
    if c.strip():
        msgs.append((m["type"].upper(), c.strip()))

full = "\n".join(f"## {r}\n\n{t}\n" for r, t in msgs)
os.makedirs("ai-log", exist_ok=True)
open(f"ai-log/session_{n}_full.md", "w", encoding="utf-8").write(full)

users = [i for i, (r, _) in enumerate(msgs) if r == "USER"]
if a.match:
    cands = [i for i in users if a.match in msgs[i][1]]
    if not cands:
        sys.exit(f'No user message contains "{a.match}"')
    start = cands[-1]
else:
    start = users[-1]

nxt = [i for i in users if i > start]
end = nxt[0] if nxt else len(msgs)

prompt = msgs[start][1]
resp = "\n\n".join(t for r, t in msgs[start + 1:end] if r == "ASSISTANT")
today = datetime.date.today().isoformat()

doc = f"""# AI exchange {n}: {a.title}

- Exchange no.: {int(a.num)}
- Phase: {a.phase}
- Date and time: {today}
- Tool and model (as shown): Claude Code (desktop app), model: {a.model}
- Context provided: {a.context}
- Linked requirements: {a.reqs}

## Exact prompt
~~~~
{prompt}
~~~~

## Complete response
~~~~
{resp}
~~~~

## Evaluation
- Output used: {a.used}
- Problems found: {a.problems}
- Changes made by me: {a.changes}
- Verification (tests, commands, sources): {a.verify}
- Decision: {a.decision}
"""
out = f"ai-log/{n}_{a.slug}.md"
open(out, "w", encoding="utf-8").write(doc)
print("session:", src)
print("written:", out, f"(prompt {len(prompt)} chars, response {len(resp)} chars)")
