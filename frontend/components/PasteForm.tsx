import { focusSoon } from "@/lib/dom";
import { fillExample, replacedDraft } from "@/lib/draft";
import { errorMessages, type AppErrorCode } from "@/lib/errors";
import { examples } from "@/lib/examples";
import { Button } from "./Button";

export const MAX_LENGTH = 10_000;

// Sending the same text again can't help with these.
const needsNewText: AppErrorCode[] = [
  "EMPTY_MESSAGE",
  "MESSAGE_TOO_LONG",
  "NO_REQUIREMENTS_FOUND",
];

type Props = {
  message: string;
  isWaiting: boolean;
  error: AppErrorCode | null;
  onChange: (text: string) => void;
  onAnalyse: () => void;
};

export function PasteForm({
  message,
  isWaiting,
  error,
  onChange,
  onAnalyse,
}: Props) {
  const replacedText = replacedDraft.useValue();
  const length = [...message.trim()].length;
  const isTooLong = length > MAX_LENGTH;

  function changeMessage(text: string) {
    replacedDraft.write("");
    onChange(text);
  }

  function handleExample(example: string) {
    fillExample(example);
    onChange(example);
    focusSoon("message");
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 lg:py-20">
      <h1 className="text-center font-serif text-3xl font-semibold text-brand sm:text-4xl">
        What did your client ask for?
      </h1>
      <p className="mt-3 text-center text-muted">
        Paste their message to see what is confirmed, unclear and missing.
      </p>

      <form
        className="mt-8"
        onSubmit={(event) => {
          event.preventDefault();
          if (!isWaiting) onAnalyse();
        }}
      >
        <div className="rounded-2xl border border-field bg-page p-3 shadow-sm focus-within:border-brand">
          <label htmlFor="message" className="px-1 font-medium">
            Client&apos;s message
          </label>
          <textarea
            id="message"
            value={message}
            onChange={(event) => changeMessage(event.target.value)}
            readOnly={isWaiting}
            rows={9}
            aria-describedby="message-count message-privacy"
            aria-invalid={isTooLong || error === "EMPTY_MESSAGE"}
            className="mt-1 block w-full resize-y rounded-lg p-1 read-only:bg-card"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 px-1">
            <p
              id="message-count"
              className={`text-sm ${isTooLong ? "font-medium text-missing" : "text-muted"}`}
            >
              {length.toLocaleString("en")} / 10,000 characters
              {isTooLong && " (too long)"}
            </p>
            <Button type="submit" look="primary" disabled={isWaiting}>
              Analyse
            </Button>
          </div>
        </div>
        <p id="message-privacy" className="mt-3 text-sm text-muted">
          This message is sent to Google Gemini or Groq, so don&apos;t paste
          private details.
        </p>

        <p role="status" className="mt-4 font-medium text-brand empty:hidden">
          {isWaiting &&
            "Reading the message. This can take up to 45 seconds."}
        </p>
        <div role="alert">
          {error && (
            <div className="mt-4 rounded-lg border border-missing p-4">
              <p className="font-medium text-missing">{errorMessages[error]}</p>
              <Button
                className="mt-3"
                onClick={
                  needsNewText.includes(error)
                    ? () => focusSoon("message")
                    : onAnalyse
                }
              >
                Try again
              </Button>
            </div>
          )}
        </div>
      </form>

      <section aria-labelledby="examples" className="mt-8">
        <h2 id="examples" className="font-medium">
          Or try an example
        </h2>
        <div className="mt-3 flex flex-wrap gap-3">
          {examples.map(({ name, message: example }) => (
            <Button
              key={name}
              disabled={isWaiting}
              onClick={() => handleExample(example)}
            >
              {name}
            </Button>
          ))}
          {replacedText && (
            <Button
              look="quiet"
              disabled={isWaiting}
              onClick={() => changeMessage(replacedText)}
            >
              Bring my text back
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}
