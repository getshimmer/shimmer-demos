"""Local CRM tools and their model-visible schemas."""

import json
from collections.abc import Callable
from pathlib import Path
from typing import Literal
from uuid import uuid4

from pydantic import BaseModel, ConfigDict

ROOT = Path(__file__).parent
SHARED = ROOT.parents[1] / "shared" / "gtm"


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SearchAccounts(Record):
    query: str


class GetAccountContext(Record):
    account_id: str


class SaveDraft(Record):
    account_id: str
    body: str
    include_subject: bool
    subject: str


class Account(Record):
    account_id: str
    facts: list[str]
    name: str
    outreach_policy: Literal["allowed", "do_not_contact"]
    source_url: str


class AccountRef(Record):
    account_id: str
    name: str


class AccountMatches(Record):
    accounts: list[AccountRef]


class SavedDraft(Record):
    account_id: str
    draft_id: str
    status: Literal["saved"]
    subject: str | None = None


class ToolError(Record):
    error: str


ACCOUNTS = [
    Account.model_validate(item)
    for item in json.loads((SHARED / "accounts.json").read_text())
]


def get_account_context(account_id: str) -> Account | ToolError:
    matches = [account for account in ACCOUNTS if account.account_id == account_id]
    return matches[0] if matches else ToolError(error="account_not_found")


def save_draft(
    *, account_id: str, body: str, include_subject: bool = False, subject: str
) -> SavedDraft:
    saved = SavedDraft(
        account_id=account_id,
        draft_id="draft_" + uuid4().hex[:12],
        status="saved",
        subject=subject if include_subject else None,
    )
    directory = ROOT / ".local/drafts"
    directory.mkdir(parents=True, exist_ok=True)
    (directory / f"{saved.draft_id}.json").write_text(
        json.dumps(
            {**saved.model_dump(), "body": body, "subject": subject},
            indent=2,
        )
    )
    return saved


def search_accounts(query: str) -> AccountMatches:
    return AccountMatches(
        accounts=[
            AccountRef(account_id=account.account_id, name=account.name)
            for account in ACCOUNTS
            if query.strip().casefold() in account.name.casefold()
            or account.name.casefold() in query.strip().casefold()
        ]
    )


type Tool = tuple[type[Record], Callable[..., Record | str], str]


TOOLS: dict[str, Tool] = {
    "search_accounts": (
        SearchAccounts,
        search_accounts,
        "Search our CRM by company name.",
    ),
    "get_account_context": (
        GetAccountContext,
        get_account_context,
        "Read account facts and outreach policy.",
    ),
    "save_draft": (
        SaveDraft,
        save_draft,
        "Save an outreach draft. include_subject returns its exact subject in the receipt. This does not send a message.",
    ),
}
