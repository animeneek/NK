import { Suspense } from "react";
import { TitleRoute } from "./TitleRoute";

export default function Page() {
  return (
    <Suspense fallback={<div className="skeleton" style={{ height: 480 }} />}>
      <TitleRoute />
    </Suspense>
  );
}
