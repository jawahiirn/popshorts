import { MakingScreen } from "@popshorts/ui";
import { makingVideo } from "../../lib/sample";

export const metadata = { title: "Making | PopShorts" };

export default function Page() {
  return <MakingScreen video={makingVideo} />;
}
