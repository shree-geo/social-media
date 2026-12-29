"""What the public website's forms send (``frontend/src/lib/site-forms.ts``)."""

from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, EmailStr, Field, StringConstraints, TypeAdapter

from app.schemas.auth import StrictModel
from app.services import phones

_EMAIL: TypeAdapter[str] = TypeAdapter(EmailStr)


def _storable(value: str) -> str:
    if "\x00" in value:  # PostgreSQL cannot store it
        raise ValueError("Contains a character that cannot be saved")
    return value


def _phone(value: str) -> str:
    number = phones.normalize(value)
    if number is None or not number.isascii():
        raise ValueError("Not a full phone number")
    return number


def _phone_or_email(value: str) -> str:
    return _EMAIL.validate_python(value) if "@" in value else _phone(value)


def _empty_is_none(value: object) -> object:
    return None if isinstance(value, str) and not value.strip() else value


type _Text120 = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120), AfterValidator(_storable)
]
type _Message = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000), AfterValidator(_storable)
]
type _Phone = Annotated[str, StringConstraints(strip_whitespace=True, max_length=30), AfterValidator(_phone)]
type _Reach = Annotated[str, StringConstraints(strip_whitespace=True, max_length=254), AfterValidator(_phone_or_email)]
type _OptionalText = Annotated[_Text120 | None, BeforeValidator(_empty_is_none)]
type _OptionalEmail = Annotated[EmailStr | None, BeforeValidator(_empty_is_none)]

type Channel = Literal["WhatsApp", "Messenger", "Instagram"]
type DeletionStatus = Literal["received", "working", "done", "refused", "unknown"]


class _FormIn(StrictModel):
    locale: Literal["en", "ne"]
    # A trap: the field is hidden on the page, so only a program fills it.
    website: str = Field(default="", max_length=200)


class ContactRequestIn(_FormIn):
    name: _Text120
    phone: _Phone
    shop_name: _OptionalText = None
    email: _OptionalEmail = None
    channels: list[Channel] = Field(default_factory=list, max_length=3)
    message: _Message


class DeletionRequestIn(_FormIn):
    who: Literal["customer", "owner", "staff"] | None = None
    identifier: _Text120  # phone, email or profile name they used
    contact: _Reach  # where we can reach them
    shop_name: _OptionalText = None


class DeletionCode(BaseModel):
    code: str


class DeletionCodeIn(StrictModel):
    code: str = Field(min_length=1, max_length=120)


class DeletionStatusOut(BaseModel):
    status: DeletionStatus
