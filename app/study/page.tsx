import { Suspense } from "react";
import ExplorePage from "../explore/page";

export default function StudyPage() {
  return (
    <Suspense fallback={<main>Loading study…</main>}>
      <ExplorePage />
    </Suspense>
  );
}
