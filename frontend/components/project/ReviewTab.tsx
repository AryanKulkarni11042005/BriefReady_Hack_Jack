import { fillIn } from "@/lib/briefLines";
import type { Project, ProjectPatch, Status } from "@/lib/types";
import { statusWords } from "../Badges";
import { ReviewItem } from "./ReviewItem";

const groups: { status: Status; look: string; hint: string; empty: string }[] =
  [
    {
      status: "confirmed",
      look: "border-confirmed text-confirmed",
      hint: "The client said this clearly.",
      empty: "The client didn't confirm anything.",
    },
    {
      status: "unclear",
      look: "border-unclear text-unclear",
      hint: "Mentioned, but it needs more detail.",
      empty: "Nothing is unclear.",
    },
    {
      status: "missing",
      look: "border-dashed border-field text-muted",
      hint: "The client didn't mention this.",
      empty: "Nothing important is missing.",
    },
  ];

type Props = {
  project: Project;
  activeId: string | null;
  onPoint: (itemId: string | null) => void;
  onSelect: (itemId: string) => void;
  onEdit: (patch: ProjectPatch) => void;
};

export function ReviewTab({
  project: { items, brief },
  activeId,
  onPoint,
  onSelect,
  onEdit,
}: Props) {
  return (
    <div className="grid gap-8 @2xl:grid-cols-3 @2xl:gap-6 @4xl:gap-8">
      {groups.map(({ status, look, hint, empty }) => {
        const group = items.filter((item) => item.status === status);
        return (
          <section key={status} aria-labelledby={`group-${status}`}>
            <h2
              id={`group-${status}`}
              className={`border-t-2 pt-2 font-semibold ${look}`}
            >
              {statusWords[status]} ({group.length})
            </h2>
            <p className="text-sm text-muted">
              {group.length > 0 ? hint : empty}
            </p>
            <ul className={`mt-2 ${status === "missing" ? "space-y-2" : ""}`}>
              {group.map((item) => (
                <ReviewItem
                  key={item.id}
                  item={item}
                  brief={brief}
                  isActive={item.id === activeId}
                  onPoint={onPoint}
                  onSelect={onSelect}
                  onFill={(filled, answer) =>
                    onEdit({ brief: fillIn(brief, filled, answer) })
                  }
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
