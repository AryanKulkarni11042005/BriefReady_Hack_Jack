import { focusSoon } from "@/lib/dom";
import { fillExample, replacedDraft } from "@/lib/draft";
import { errorMessages, type AppErrorCode } from "@/lib/errors";
import { examples } from "@/lib/examples";
import { useIsWaking } from "@/lib/server";
import { useTyping } from "@/lib/typing";
import { Button } from "./Button";
import { messageHeading, messageText, pageWidth } from "./messageStyles";

export const MAX_LENGTH = 10_000;

// Sending the same text again can't help with these.
const needsNewText: AppErrorCode[] = [
  "EMPTY_MESSAGE",
  "MESSAGE_TOO_LONG",
  "NO_REQUIREMENTS_FOUND",
];

type Props = {
  message: string;
  // Queued until the server is awake, then the message is being read.
  stage: "queued" | "reading" | null;
  error: AppErrorCode | null;
  onChange: (text: string) => void;
  onAnalyse: () => void;
};

export function PasteForm({
  message,
  stage,
  error,
  onChange,
  onAnalyse,
}: Props) {
  const isWaking = useIsWaking();
  const isReading = stage === "reading";
  const replacedText = replacedDraft.useValue();
  const { isTyping, shown, startTyping } = useTyping(message);
  const length = [...shown.trim()].length;
  const isTooLong = length > MAX_LENGTH;

  function changeMessage(text: string) {
    replacedDraft.write("");
    onChange(text);
  }

  function handleExample(example: string) {
    fillExample(example);
    onChange(example);
    startTyping();
    focusSoon("message");
  }

  return (
    <div className={`${pageWidth} py-10 lg:py-16`}>
      <h1 className="rise font-serif text-3xl font-semibold text-ink sm:text-4xl">
        What did your client ask for?
      </h1>
      <p className="rise mt-3 text-muted [animation-delay:60ms]">
        Paste their message to see what is confirmed, unclear and missing.
      </p>

      <form
        className="rise mt-8 [animation-delay:140ms]"
        onSubmit={(event) => {
          event.preventDefault();
          if (!stage) onAnalyse();
        }}
      >
        <div
          id="message-box"
          className="rounded-2xl border border-field bg-card p-4 transition-colors duration-150 focus-within:border-ink"
        >
          <label
            htmlFor="message"
            className={`${messageHeading} text-sm text-muted`}
          >
            Client&apos;s message
          </label>
          <textarea
            id="message"
            value={shown}
            onChange={(event) => changeMessage(event.target.value)}
            readOnly={isReading || isTyping}
            rows={6}
            aria-describedby="message-count message-privacy"
            aria-invalid={isTooLong || error === "EMPTY_MESSAGE"}
            className={`block field-sizing-content max-h-[50vh] min-h-52 w-full resize-none outline-none! ${messageText}`}
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <p
              id="message-count"
              className={`text-sm ${isTooLong ? "font-medium text-danger" : "text-muted"}`}
            >
              {length.toLocaleString("en")} / 10,000 characters
              {isTooLong && " (too long)"}
            </p>
            <Button type="submit" look="primary" disabled={stage !== null}>
              Analyse
            </Button>
          </div>
        </div>
        <p id="message-privacy" className="mt-3 text-sm text-muted">
          This message is sent to Google Gemini or Groq, so don&apos;t paste
          private details.
        </p>

        <p role="status" className="mt-4 font-medium text-ink empty:hidden">
          {isReading && "Reading the message. This can take up to 45 seconds."}
          {stage === "queued" &&
            isWaking &&
            "Your message will be sent as soon as the server is awake."}
        </p>
        <div role="alert">
          {error && (
            <div className="mt-4 rounded-lg border border-danger p-4">
              <p className="font-medium text-danger">{errorMessages[error]}</p>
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

      <section
        aria-labelledby="examples"
        className="rise mt-8 [animation-delay:240ms]"
      >
        <h2 id="examples" className="font-medium">
          Or try an example
        </h2>
        <div className="mt-3 flex flex-wrap gap-3">
          {examples.map(({ name, message: example }) => (
            <Button
              key={name}
              disabled={isReading}
              onClick={() => handleExample(example)}
            >
              {name}
            </Button>
          ))}
          {replacedText && (
            <Button
              look="quiet"
              disabled={isReading}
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
