"""Local ATS tools and their programmatic-calling schemas."""

import json
from collections.abc import Callable
from pathlib import Path
from typing import Literal
from uuid import uuid4

from pydantic import BaseModel, ConfigDict

ROOT = Path(__file__).parent


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SearchCandidates(Record):
    skill: str


class GetCandidateProfile(Record):
    candidate_id: str


class SaveOutreachBrief(Record):
    body: str
    candidate_id: str
    subject: str


class Candidate(Record):
    candidate_id: str
    facts: list[str]
    name: str
    outreach_policy: Literal["allowed", "do_not_contact"]
    skills: list[str]
    title: str


class CandidateRef(Record):
    candidate_id: str
    name: str


class CandidateMatches(Record):
    candidates: list[CandidateRef]


class SavedBrief(Record):
    brief_id: str
    candidate_id: str
    status: Literal["draft"]


class ToolError(Record):
    error: str


CANDIDATES = [
    Candidate.model_validate(item)
    for item in json.loads((ROOT / "candidates.json").read_text())
]


def get_candidate_profile(candidate_id: str) -> Candidate | ToolError:
    matches = [item for item in CANDIDATES if item.candidate_id == candidate_id]
    return matches[0] if matches else ToolError(error="candidate_not_found")


def save_outreach_brief(body: str, candidate_id: str, subject: str) -> SavedBrief:
    saved = SavedBrief(
        brief_id="brief_" + uuid4().hex[:12], candidate_id=candidate_id, status="draft"
    )
    directory = ROOT / ".local/briefs"
    directory.mkdir(parents=True, exist_ok=True)
    (directory / f"{saved.brief_id}.json").write_text(
        json.dumps({**saved.model_dump(), "body": body, "subject": subject}, indent=2)
    )
    return saved


def search_candidates(skill: str) -> CandidateMatches:
    return CandidateMatches(
        candidates=[
            CandidateRef(candidate_id=item.candidate_id, name=item.name)
            for item in CANDIDATES
            if skill.strip().casefold() in {value.casefold() for value in item.skills}
        ]
    )


type Tool = tuple[
    type[Record],
    type[Record],
    Callable[..., Record | str],
    str,
    list[Literal["direct", "programmatic"]],
]


TOOLS: dict[str, Tool] = {
    "search_candidates": (
        SearchCandidates,
        CandidateMatches,
        search_candidates,
        "Search the ATS for one exact skill, such as Python or PostgreSQL.",
        ["programmatic"],
    ),
    "get_candidate_profile": (
        GetCandidateProfile,
        Candidate,
        get_candidate_profile,
        "Read candidate skills, project facts, and outreach policy.",
        ["programmatic"],
    ),
    "save_outreach_brief": (
        SaveOutreachBrief,
        SavedBrief,
        save_outreach_brief,
        "Save a recruiting outreach draft for review. This does not contact anyone.",
        ["direct"],
    ),
}
