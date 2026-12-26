"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CreateScreen } from "@popshorts/ui";
import { createVideoAction } from "../app/actions";

export function CreateClient() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <CreateScreen
        costCredits={0}
        costLabel="free while testing"
        busy={busy}
        onCreate={async (input) => {
          setBusy(true);
          setError(null);
          const res = await createVideoAction(input);
          if (res.ok) router.push(`/videos/${res.id}`);
          else {
            setError(res.error);
            setBusy(false);
          }
        }}
      />
      {error ? (
        <p role="alert" className="mx-auto max-w-4xl px-4 pb-8 font-bold text-danger sm:px-8">{error}</p>
      ) : null}
    </>
  );
}
