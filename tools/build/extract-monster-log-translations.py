"""Extract aligned, fixed monster log text from a bilingual DCSS data tree.

Usage: python tools/build/extract-monster-log-translations.py DATABASE OUTPUT
DATABASE must contain matching English and zh/ database files. Do not align
different engine versions by position. Review changes before importing them.
"""

import json
import re
import sys
from pathlib import Path


def blocks(path):
    result = {}
    for block in re.split(r'^%%%%[^\S\n]*$', path.read_text(encoding='utf-8-sig'), flags=re.M):
        lines = [line.strip() for line in block.splitlines() if line.strip() and not line.lstrip().startswith('#')]
        if lines:
            key, *body = lines
            result[key] = body if key not in result else None
    return result


def fixed(text):
    return not re.search(r'[@<>\[\]{}%]', text)


def quote(line):
    return re.search(r'["\u201c]([^"\u201c\u201d]+)["\u201d]$', line)


def shape(line):
    selector = re.match(r'^(?:VISUAL:|SOUND:|TALK:)', line)
    return (selector.group() if selector else '', bool(re.search(r'["\u201c\u201d]', line)),
            re.findall(r'@(?:The_monster(?:_possessive)?|Subjective)@', line))


def extract(database):
    candidates = {kind: {} for kind in ('quotes', 'actorEffects', 'effects')}
    for filename in ('monspeak.txt', 'monspell.txt', 'shout.txt'):
        english = blocks(database / filename)
        chinese = blocks(database / 'zh' / filename)
        for key, source in english.items():
            target = chinese.get(key)
            if not source or not target or list(map(shape, source)) != list(map(shape, target)):
                continue
            if [line for line in source if line.startswith('w:')] != [line for line in target if line.startswith('w:')]:
                continue
            for en, zh in zip(source, target):
                if not re.search(r'[\u3400-\u9fff]', zh):
                    continue
                en, zh = (re.sub(r'^(?:VISUAL:|SOUND:|TALK:)\s*', '', line) for line in (en, zh))
                en_quote, zh_quote = quote(en), quote(zh)
                if en_quote and zh_quote and en.startswith(('@The_monster@', '@Subjective@')):
                    kind, en, zh = 'quotes', en_quote[1], zh_quote[1]
                elif en.startswith('@The_monster@ ') and zh.startswith('@The_monster@'):
                    kind, en, zh = 'actorEffects', en.removeprefix('@The_monster@ '), zh.removeprefix('@The_monster@').strip()
                elif en.startswith('You hear '):
                    kind = 'effects'
                else:
                    continue
                if fixed(en) and fixed(zh):
                    candidates[kind].setdefault(en, set()).add(zh)
    return {kind: {en: next(iter(zh)) for en, zh in sorted(entries.items()) if len(zh) == 1}
            for kind, entries in candidates.items()}


if __name__ == '__main__':
    database, output = map(Path, sys.argv[1:])
    data = extract(database)
    output.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print({kind: len(entries) for kind, entries in data.items()})
