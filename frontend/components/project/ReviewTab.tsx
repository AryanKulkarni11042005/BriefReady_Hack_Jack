import type { Item, Status } from "@/lib/types";
import { StatusBadge, statusWords } from "../Badges";
import { Pills } from "../Pills";

const groups: { status: Status; hint: string; empty: string }[] = [
  {
    status: "confirmed",
    hint: "The client said this clearly. Choose an item to see their exact words.",
    empty: "The client didn't confirm anything.",
  },
  {
    status: "unclear",
    hint: "The client mentioned this, but it needs more detail. Choose an item to see their exact words.",
    empty: "Nothing is unclear.",
  },
  {
    status: "missing",
    hint: "The client didn't mention this.",
    empty: "Nothing important is missing.",
  },
];

type Props = {
  items: Item[];
  shown: Status;
  selectedId: string | null;
  onShow: (status: Status) => void;
  onSelect: (itemId: string) => void;
};

export function ReviewTab({
  items,
  shown,
  selectedId,
  onShow,
  onSelect,
}: Props) {
  const visible = items.filter((item) => item.status === shown);
  const group = groups.find(({ status }) => status === shown);

  return (
    <div>
      <Pills
        label="Show items"
        options={groups.map(({ status }) => ({
          id: status,
          name: `${statusWords[status]} (${items.filter((item) => item.status === status).length})`,
          colour: status,
        }))}
        selected={shown}
        onSelect={onShow}
      />
      <p role="status" className="mt-3 text-sm text-muted">
        {visible.length > 0 ? group?.hint : group?.empty}
      </p>
      <ul className="mt-3 grid gap-3 @lg:grid-cols-2">
        {visible.map((item) => (
          <li
            key={item.id}
            id={`item-${item.id}`}
            className="scroll-mt-[45vh] scroll-mb-4 lg:scroll-mt-4"
          >
            <ItemCard
              item={item}
              isSelected={item.id === selectedId}
              onSelect={onSelect}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ItemCard({
  item,
  isSelected,
  onSelect,
}: {
  item: Item;
  isSelected: boolean;
  onSelect: (itemId: string) => void;
}) {
  const content = (
    <>
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0 text-lg leading-snug font-medium wrap-anywhere">{item.text}</span>
        <StatusBadge status={item.status} />
      </span>
      {item.quote && (
        <span className="mt-2 block wrap-anywhere">
          Client&apos;s words: &ldquo;{item.quote}&rdquo;
        </span>
      )}
      {item.note && (
        <span className="mt-1 block text-muted wrap-anywhere">
          {item.note}
        </span>
      )}
    </>
  );

  if (!item.quote) {
    return <div className="h-full rounded-lg bg-card p-4">{content}</div>;
  }

  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={() => onSelect(item.id)}
      className={`flex h-full w-full cursor-pointer flex-col rounded-lg border-2 bg-card p-4 text-left *:w-full hover:border-brand ${isSelected ? "border-brand" : "border-transparent"}`}
    >
      {content}
    </button>
  );
}
