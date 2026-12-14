import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter((w) => w !== "")
    .slice(0, 2)
    .map((w) => Array.from(w)[0] ?? "")
    .join("")
    .toUpperCase();

/** A round picture, or the person's initials when there is none. */
export function UserAvatar({
  name,
  photo,
  className,
}: {
  readonly name: string;
  readonly photo: string | null;
  readonly className?: string;
}) {
  return (
    <Avatar className={cn("h-9 w-9", className)}>
      {photo !== null && <AvatarImage src={photo} alt="" referrerPolicy="no-referrer" />}
      <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
