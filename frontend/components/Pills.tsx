const colours = {
  brand: {
    on: "border-brand bg-brand text-on-fill",
    off: "border-brand text-brand hover:bg-card",
  },
  confirmed: {
    on: "border-confirmed bg-confirmed text-on-fill",
    off: "border-confirmed text-confirmed hover:bg-card",
  },
  unclear: {
    on: "border-unclear bg-unclear text-on-fill",
    off: "border-unclear text-unclear hover:bg-card",
  },
  missing: {
    on: "border-missing bg-missing text-on-fill",
    off: "border-missing text-missing hover:bg-card",
  },
};

type Props<Id extends string> = {
  label: string;
  options: { id: Id; name: string; colour?: keyof typeof colours }[];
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
      {options.map(({ id, name, colour = "brand" }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === selected}
          onClick={() => onSelect(id)}
          className={`min-h-11 cursor-pointer rounded-full border px-3 text-sm font-medium sm:px-4 sm:text-base ${colours[colour][id === selected ? "on" : "off"]}`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
