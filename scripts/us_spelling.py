"""American spelling: English on the site is American only (the owner's rule of 2026-12-21).

british-forms.json gives each British form its American one. The builders pass the English they
take from the wordnets through american(), so a rebuild brings no British spelling back, and
check-us-spelling.py fails the build when one is left.
"""
import json
import os
import re

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "british-forms.json"), encoding="utf-8") as _f:
    FORMS = json.load(_f)
WORD = re.compile(r"[A-Za-z]+")


def american(text):
    """The text with each British form in its American spelling, a leading capital kept."""
    def one(m):
        us = FORMS.get(m[0].lower())
        if not us:
            return m[0]
        return us[:1].upper() + us[1:] if m[0][:1].isupper() else us
    return WORD.sub(one, re.sub(r"\bmulti-storey\b", "multistory", text))


def american_glosses(glosses):
    """The glosses in American spelling, each once: color / colour are one."""
    return list(dict.fromkeys(american(g) for g in glosses))
