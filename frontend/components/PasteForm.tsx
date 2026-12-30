import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorCode, importFile, usesFakeData } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { focusSoon } from "@/lib/dom";
import { draft, fillExample, replacedDraft } from "@/lib/draft";
import { errorMessages, type AppErrorCode } from "@/lib/errors";
import { examples } from "@/lib/examples";
import { useIsWaking } from "@/lib/server";
import { useTyping } from "@/lib/typing";
import { Button } from "./Button";
import {
  messageBox,
  messageHeading,
  messageText,
  pageWidth,
} from "./messageStyles";
import { FILL_EXAMPLE_EVENT } from "./Sidebar";

export const MAX_LENGTH = 10_000;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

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
  const { mode, signOut } = useAuth();
  const isGuest = mode === "guest" && !usesFakeData;
  const isWaking = useIsWaking();
  const isReading = stage === "reading";
  const replacedText = replacedDraft.useValue();
  const { isTyping, shown, startTyping } = useTyping(message);
  const length = [...shown.trim()].length;
  const isTooLong = length > MAX_LENGTH;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<AppErrorCode | null>(null);
  const [importWarning, setImportWarning] = useState<string | null>(null);
  const isBusy = stage !== null || isImporting;

  function changeMessage(text: string) {
    replacedDraft.write("");
    setImportError(null);
    setImportWarning(null);
    onChange(text);
  }

  const handleExample = useCallback(
    (example: string) => {
      setImportError(null);
      setImportWarning(null);
      fillExample(example);
      onChange(example);
      startTyping();
      focusSoon("message");
    },
    [onChange, startTyping],
  );

  useEffect(() => {
    function onFillExample(event: Event) {
      const detail = (event as CustomEvent<string>).detail;
      if (typeof detail === "string") handleExample(detail);
    }
    window.addEventListener(FILL_EXAMPLE_EVENT, onFillExample);
    return () => window.removeEventListener(FILL_EXAMPLE_EVENT, onFillExample);
  }, [handleExample]);

  async function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setImportError(null);
    setImportWarning(null);
    if (file.size === 0) {
      setImportError("EMPTY_FILE");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setImportError("FILE_TOO_LARGE");
      return;
    }

    setIsImporting(true);
    try {
      const result = await importFile(file);
      const current = draft.read();
      if (current.trim()) replacedDraft.write(current);
      else replacedDraft.write("");
      onChange(result.text);
      setImportWarning(result.warning);
      focusSoon("message");
    } catch (caught) {
      setImportError(getErrorCode(caught));
    } finally {
      setIsImporting(false);
    }
  }

  return (
    <div className={`${pageWidth} py-10 lg:py-16`}>
      <h1 className="rise font-serif text-3xl font-semibold text-ink sm:text-4xl">
        What did your client ask for?
      </h1>
      <p className="rise mt-3 text-muted [animation-delay:60ms]">
        Paste their message or upload a .pdf, .txt, or .eml file to see what is
        confirmed, unclear and missing.
      </p>

      {isGuest && (
        <div className="mt-6 rounded-2xl border border-field bg-card p-4">
          <p className="text-sm text-ink">
            You are in <strong>Guest mode</strong>. Try out the sample or sign
            in to save your projects.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button look="primary" onClick={() => void signOut()}>
              Sign In
            </Button>
          </div>
        </div>
      )}

      <form
        className="rise mt-8 [animation-delay:140ms]"
        onSubmit={(event) => {
          event.preventDefault();
          if (!isBusy) onAnalyse();
        }}
      >
        <div
          id="message-box"
          className={`rounded-2xl border border-field bg-card transition-colors duration-150 focus-within:border-ink ${messageBox}`}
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
            readOnly={isReading || isTyping || isImporting}
            rows={3}
            aria-describedby="message-count message-privacy"
            aria-invalid={isTooLong || error === "EMPTY_MESSAGE"}
            className={`block field-sizing-content max-h-[40vh] min-h-21 w-full resize-none outline-none! ${messageText}`}
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <p
              id="message-count"
              className={`text-sm ${isTooLong ? "font-medium text-danger" : "text-muted"}`}
            >
              {length.toLocaleString("en")} / 10,000 characters
              {isTooLong && " (too long)"}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.eml"
                onChange={handleFileSelect}
                className="hidden"
                aria-label="Upload a .pdf, .txt, or .eml file"
              />
              <Button
                disabled={isBusy}
                onClick={() => fileInputRef.current?.click()}
              >
                {isImporting ? "Reading file..." : "Upload file"}
              </Button>
              <Button type="submit" look="primary" disabled={isBusy}>
                Analyse
              </Button>
            </div>
          </div>
        </div>
        <p id="message-privacy" className="mt-3 text-sm text-muted">
          This message is sent to Google Gemini or Groq, so don&apos;t paste
          private details.
        </p>

        <p role="status" className="mt-4 font-medium text-ink empty:hidden">
          {isImporting && "Reading the file..."}
          {isReading && "Reading the message. This can take up to 45 seconds."}
          {stage === "queued" &&
            isWaking &&
            "Your message will be sent as soon as the server is awake."}
          {!isImporting &&
            !isReading &&
            !(stage === "queued" && isWaking) &&
            importWarning}
        </p>
        <div role="alert">
          {importError && (
            <div className="mt-4 rounded-lg border border-danger p-4">
              <p className="font-medium text-danger">
                {errorMessages[importError]}
              </p>
            </div>
          )}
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

      {(mode !== "user" || usesFakeData) && (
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
                disabled={isBusy}
                onClick={() => handleExample(example)}
              >
                {name}
              </Button>
            ))}
            {replacedText && (
              <Button
                look="quiet"
                disabled={isBusy}
                onClick={() => changeMessage(replacedText)}
              >
                Bring my text back
              </Button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
