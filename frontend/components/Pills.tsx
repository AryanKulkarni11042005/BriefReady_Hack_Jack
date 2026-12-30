type Props<Id extends string> = {
  label: string;
  options: { id: Id; name: string }[];
  selected: Id;
  onSelect: (id: Id) => void;
};

export function Pills<Id extends string>({
  label,
  options,
  selected,
  onSelect,
}: Props<Id>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === selected}
          onClick={() => onSelect(id)}
          className={`min-h-11 cursor-pointer rounded-full border px-4 text-sm ${id === selected ? "border-ink font-medium text-ink" : "border-line text-muted hover:border-field"}`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
