"""Thwo's part of the made-up household (scripts/household.py in the beacon repo): its two documents. The first room is solved, four rows of the
rebuild are guessed and a line of Ada's own is in the press; `--empty` is nothing solved."""


def fill(h):
    h.doc("progress", {"v": 1, "rooms": {"grimm": {"day": h.day(-12), "found": ["grimm1 grimm2 grimm3"]}}, "rebuild": {"guess": {"night": "kt", "milk": "kt", "eight": "kt", "goat": "p"}, "lid": False}})
    text = "The pilot took the two brothers over the deep water before the tide turned"
    h.doc("words", {"v": 1, "text": ". ".join([text, h.long] * 6) if h.full else text, "runs": ["a", "b", "c", "d"]})
