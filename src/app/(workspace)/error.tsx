"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/workspace/page-ui";

export default function WorkspaceError({ reset }: { reset: () => void }) {
  return <main className="workspace-page"><EmptyState error title="Não foi possível abrir esta página"><Button size="sm" onClick={reset}>Tentar novamente</Button></EmptyState></main>;
}
