import { FirstVisitScreen } from "@popshorts/ui";
import { costCredits } from "../../lib/sample";

export const metadata = { title: "Welcome | PopShorts" };

export default function Page() {
  return <FirstVisitScreen createHref="/" freeCredits={30} costCredits={costCredits} />;
}
