import { SiteShell } from "@/components/kit/site-shell";
import { ClauseCheck } from "@/components/clausecheck";

export default function Home() {
  return (
    <SiteShell name="ClauseCheck AI" tagline="Every flag quotes the contract. A person signs off." repo="https://github.com/akshay-official-me/clausecheck-ai">
      <ClauseCheck />
    </SiteShell>
  );
}
