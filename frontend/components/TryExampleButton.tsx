"use client";

import { useRouter } from "next/navigation";
import { fillExample } from "@/lib/draft";
import { examples } from "@/lib/examples";
import { Button } from "./Button";

export function TryExampleButton({ label }: { label: string }) {
  const router = useRouter();

  return (
    <Button
      look="primary"
      onClick={() => {
        fillExample(examples[0].message);
        router.push("/");
      }}
    >
      {label}
    </Button>
  );
}
