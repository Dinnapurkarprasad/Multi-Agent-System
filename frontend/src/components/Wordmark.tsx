import { BRAND } from "@/lib/brand";

export default function Wordmark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const text = { sm: "text-lg", md: "text-2xl", lg: "text-3xl" }[size];
  const dot = { sm: "h-1.5 w-1.5", md: "h-2 w-2", lg: "h-2.5 w-2.5" }[size];

  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span className={`font-display ${text} leading-none`}>
        {BRAND.wordmark}
      </span>
      <span className={`${dot} rounded-full bg-accent`} aria-hidden="true" />
    </span>
  );
}
