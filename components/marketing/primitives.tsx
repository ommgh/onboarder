import { Gloss } from "@/components/marketing/gloss/gloss";
import { cn } from "@/lib/utils";

/** Display heading in raised gloss, with its supporting copy printed flat beneath. */
export function SectionHeading({
  title,
  body,
  align = "left",
  className,
}: {
  title: React.ReactNode;
  body?: React.ReactNode;
  align?: "left" | "center";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "max-w-xl",
        align === "center" && "mx-auto max-w-2xl text-center",
        className,
      )}
    >
      <Gloss
        as="h2"
        className="text-[2rem] leading-[1.04] text-balance sm:text-[2.75rem]"
      >
        {title}
      </Gloss>
      {body ? (
        <p
          className={cn(
            "mt-4 max-w-[46ch] text-base leading-relaxed text-muted-foreground text-pretty sm:text-[17px]",
            align === "center" && "mx-auto",
          )}
        >
          {body}
        </p>
      ) : null}
    </div>
  );
}
