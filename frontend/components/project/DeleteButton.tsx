import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { deleteProject, getErrorCode } from "@/lib/api";
import { errorMessages, type AppErrorCode } from "@/lib/errors";
import { forgetProject } from "@/lib/recentProjects";
import { Button } from "../Button";

type Props = { id: string; onDeleting: () => void };

export function DeleteButton({ id, onDeleting }: Props) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<AppErrorCode | null>(null);

  async function handleDelete() {
    setIsDeleting(true);
    setError(null);
    try {
      await deleteProject(id);
    } catch (caught) {
      const code = getErrorCode(caught);
      if (code !== "NOT_FOUND") {
        setError(code);
        setIsDeleting(false);
        return;
      }
    }
    onDeleting();
    forgetProject(id);
    router.push("/");
  }

  return (
    <>
      <Button onClick={() => dialog.current?.showModal()}>Delete</Button>
      <dialog
        ref={dialog}
        aria-labelledby="delete-title"
        className="m-auto max-w-md rounded-2xl bg-page p-6 text-ink backdrop:bg-black/40"
      >
        <h2
          id="delete-title"
          className="font-serif text-2xl font-semibold text-brand"
        >
          Delete this project?
        </h2>
        <p className="mt-3">
          The message, brief, questions and drafts will be deleted for good.
        </p>
        <p role="alert" className="mt-3 font-medium text-missing empty:hidden">
          {error && errorMessages[error]}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button disabled={isDeleting} onClick={() => dialog.current?.close()}>
            Keep project
          </Button>
          <Button look="danger" disabled={isDeleting} onClick={handleDelete}>
            Delete project
          </Button>
        </div>
      </dialog>
    </>
  );
}
