import Link from "next/link";
import { Button, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "ues-ui";

export default function NotFound() {
  return (
    <Empty className="h-full min-h-80">
      <EmptyHeader>
        <EmptyTitle>No encontramos esta página</EmptyTitle>
        <EmptyDescription>Puede que la sesión no exista o que el enlace esté incompleto.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild>
          <Link href="/learn">Ir a Aprender</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}
