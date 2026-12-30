from datetime import datetime, timezone

from app.models import (
    Brief,
    BriefLine,
    BriefSection,
    ChecklistItem,
    Item,
    ItemCategory,
    ItemStatus,
    MailDraft,
    Project,
    Question,
)


def build_restaurant_sample() -> Project:
    now = datetime.now(timezone.utc)
    return Project(
        id=None,
        saved=False,
        title="Restaurant website",
        original_message=(
            "Build a modern website for my restaurant quickly. "
            "Customers should be able to order food online. I will provide the photos."
        ),
        items=[
            Item(
                id="i1",
                category=ItemCategory.DELIVERABLE,
                text="Restaurant website",
                status=ItemStatus.CONFIRMED,
                quote="website for my restaurant",
                note=None,
            ),
            Item(
                id="i2",
                category=ItemCategory.FEATURE,
                text="Customers can order food online",
                status=ItemStatus.CONFIRMED,
                quote="Customers should be able to order food online",
                note=None,
            ),
            Item(
                id="i3",
                category=ItemCategory.RESPONSIBILITY,
                text="Client provides the photos",
                status=ItemStatus.CONFIRMED,
                quote="I will provide the photos",
                note=None,
            ),
            Item(
                id="i4",
                category=ItemCategory.DESIGN,
                text="Design style",
                status=ItemStatus.UNCLEAR,
                quote="modern",
                note="No style or example given",
            ),
            Item(
                id="i5",
                category=ItemCategory.DEADLINE,
                text="Delivery date",
                status=ItemStatus.UNCLEAR,
                quote="quickly",
                note="No date given",
            ),
            Item(
                id="i6",
                category=ItemCategory.DELIVERABLE,
                text="Number of pages",
                status=ItemStatus.MISSING,
                quote=None,
                note=None,
            ),
            Item(
                id="i7",
                category=ItemCategory.FEATURE,
                text="Payment method",
                status=ItemStatus.MISSING,
                quote=None,
                note=None,
            ),
        ],
        vague_terms=["modern", "quickly"],
        brief=Brief(
            sections=[
                BriefSection(
                    heading="Deliverables",
                    lines=[
                        BriefLine(
                            text="Restaurant website",
                            to_be_confirmed=False,
                            source_item_id="i1",
                        ),
                        BriefLine(
                            text="Number of pages: To be confirmed",
                            to_be_confirmed=True,
                            source_item_id="i6",
                        ),
                    ],
                ),
                BriefSection(
                    heading="Features",
                    lines=[
                        BriefLine(
                            text="Customers can order food online",
                            to_be_confirmed=False,
                            source_item_id="i2",
                        ),
                        BriefLine(
                            text="Payment method: To be confirmed",
                            to_be_confirmed=True,
                            source_item_id="i7",
                        ),
                    ],
                ),
                BriefSection(
                    heading="Design",
                    lines=[
                        BriefLine(
                            text="Design style: To be confirmed",
                            to_be_confirmed=True,
                            source_item_id="i4",
                        ),
                    ],
                ),
                BriefSection(
                    heading="Deadline",
                    lines=[
                        BriefLine(
                            text="Delivery date: To be confirmed",
                            to_be_confirmed=True,
                            source_item_id="i5",
                        ),
                    ],
                ),
                BriefSection(
                    heading="Responsibilities",
                    lines=[
                        BriefLine(
                            text="Client provides the photos",
                            to_be_confirmed=False,
                            source_item_id="i3",
                        ),
                    ],
                ),
            ]
        ),
        checklist=[
            ChecklistItem(
                id="c1",
                text="Restaurant website",
                done=False,
                source_item_id="i1",
            ),
            ChecklistItem(
                id="c2",
                text="Customers can order food online",
                done=False,
                source_item_id="i2",
            ),
        ],
        questions=[
            Question(
                id="q1",
                priority=1,
                text="By what date do you need the website?",
                source_item_id="i5",
            ),
            Question(
                id="q2",
                priority=2,
                text="How many pages do you need?",
                source_item_id="i6",
            ),
        ],
        mail_draft=MailDraft(
            subject="A few questions before I start",
            long=(
                "Hi,\n\n"
                "Thanks for the details. Before I start, could you confirm:\n"
                "1. By what date do you need the website?\n"
                "2. How many pages do you need?\n\n"
                "Thank you"
            ),
            short=(
                "Hi! Before I start: "
                "1. By what date do you need the website? "
                "2. How many pages do you need?"
            ),
        ),
        created_at=now,
        updated_at=now,
    )
