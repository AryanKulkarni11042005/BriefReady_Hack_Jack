import type { Project } from "./types";

// Sample project for NEXT_PUBLIC_USE_FAKE_DATA=true.
export const exampleProject: Project = {
  "id": "7d0f2b1e-5a43-4c7e-9a51-3f0c6f0f8a11",
  "saved": true,
  "title": "Restaurant website",
  "original_message": "Build a modern website for my restaurant quickly. Customers should be able to order food online. I will provide the photos.",
  "items": [
    {
      "id": "i1",
      "category": "deliverable",
      "text": "Restaurant website",
      "status": "confirmed",
      "quote": "website for my restaurant",
      "note": null
    },
    {
      "id": "i2",
      "category": "feature",
      "text": "Customers can order food online",
      "status": "confirmed",
      "quote": "Customers should be able to order food online",
      "note": null
    },
    {
      "id": "i3",
      "category": "responsibility",
      "text": "Client provides the photos",
      "status": "confirmed",
      "quote": "I will provide the photos",
      "note": null
    },
    {
      "id": "i4",
      "category": "design",
      "text": "Design style",
      "status": "unclear",
      "quote": "modern",
      "note": "No style or example given"
    },
    {
      "id": "i5",
      "category": "deadline",
      "text": "Delivery date",
      "status": "unclear",
      "quote": "quickly",
      "note": "No date given"
    },
    {
      "id": "i6",
      "category": "deliverable",
      "text": "Number of pages",
      "status": "missing",
      "quote": null,
      "note": null
    },
    {
      "id": "i7",
      "category": "feature",
      "text": "Payment method",
      "status": "missing",
      "quote": null,
      "note": null
    }
  ],
  "vague_terms": [
    "modern",
    "quickly"
  ],
  "brief": {
    "sections": [
      {
        "heading": "Deliverables",
        "lines": [
          {
            "text": "Restaurant website",
            "to_be_confirmed": false,
            "source_item_id": "i1"
          },
          {
            "text": "Number of pages: To be confirmed",
            "to_be_confirmed": true,
            "source_item_id": "i6"
          }
        ]
      },
      {
        "heading": "Features",
        "lines": [
          {
            "text": "Customers can order food online",
            "to_be_confirmed": false,
            "source_item_id": "i2"
          },
          {
            "text": "Payment method: To be confirmed",
            "to_be_confirmed": true,
            "source_item_id": "i7"
          }
        ]
      },
      {
        "heading": "Design",
        "lines": [
          {
            "text": "Design style: To be confirmed",
            "to_be_confirmed": true,
            "source_item_id": "i4"
          }
        ]
      },
      {
        "heading": "Deadline",
        "lines": [
          {
            "text": "Delivery date: To be confirmed",
            "to_be_confirmed": true,
            "source_item_id": "i5"
          }
        ]
      },
      {
        "heading": "Responsibilities",
        "lines": [
          {
            "text": "Client provides the photos",
            "to_be_confirmed": false,
            "source_item_id": "i3"
          }
        ]
      }
    ]
  },
  "checklist": [
    {
      "id": "c1",
      "text": "Restaurant website",
      "done": false,
      "source_item_id": "i1"
    },
    {
      "id": "c2",
      "text": "Customers can order food online",
      "done": false,
      "source_item_id": "i2"
    }
  ],
  "questions": [
    {
      "id": "q1",
      "priority": 1,
      "text": "By what date do you need the website?",
      "source_item_id": "i5"
    },
    {
      "id": "q2",
      "priority": 2,
      "text": "How many pages do you need?",
      "source_item_id": "i6"
    }
  ],
  "mail_draft": {
    "subject": "A few questions before I start",
    "long": "Hi,\n\nThanks for the details. Before I start, could you confirm:\n1. By what date do you need the website?\n2. How many pages do you need?\n\nThank you",
    "short": "Hi! Before I start: 1. By what date do you need the website? 2. How many pages do you need?"
  },
  "created_at": "2026-12-29T05:00:00Z",
  "updated_at": "2026-12-29T05:00:00Z"
};
