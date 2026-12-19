import { Suspense } from "react";
import { WatchRoute } from "./WatchRoute";

export default function Page() {
  return (
    <Suspense fallback={<div className="skeleton" style={{ height: 480 }} />}>
      <WatchRoute />
    </Suspense>
  );
}
