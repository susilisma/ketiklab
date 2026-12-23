"""American spelling: English on the site is American only (the owner's rule of 2026-12-21).

british-forms.json gives each British form its American one. The builders pass the English they
take from the wordnets through american(), so a rebuild brings no British spelling back, and
check-us-spelling.py fails the build when one is left. A form that is also a right American word
stays out of the table: draughts, spelt (the wheat), mum ("keep mum").
"""
import json
import os
import re

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "british-forms.json"), encoding="utf-8") as _f:
    FORMS = json.load(_f)
WORD = re.compile(r"[A-Za-z]+")
AFTER_A_WORD = re.compile(r"[\w,'’-] $")


def _american(m):
    """The American form of a matched word, or None. A capital inside a sentence is a name's, and
    a name keeps its spelling: Earl Grey, the Labour Party, the port of Tyre."""
    us = FORMS.get(m[0].lower())
    if us and m[0][0].isupper() and not m[0].isupper() and AFTER_A_WORD.search(m.string[:m.start()]):
        return None
    return us


def british(text):
    """The British forms in the text, as (form, American form)."""
    return [(m[0], us) for m in WORD.finditer(text) for us in [_american(m)] if us]


def american(text):
    """The text with each British form in its American spelling, its capitals kept."""
    def one(m):
        us = _american(m)
        if not us:
            return m[0]
        if m[0].isupper():
            return us.upper()
        return us[:1].upper() + us[1:] if m[0][0].isupper() else us
    text = re.sub(r"\bmulti-storey\b", "multistory", text)
    return WORD.sub(one, re.sub(r"\bmetric tonne(s?)\b", r"metric ton\1", text))


def american_glosses(glosses):
    """The glosses in American spelling, each once: color / colour are one."""
    return list(dict.fromkeys(american(g) for g in glosses))
