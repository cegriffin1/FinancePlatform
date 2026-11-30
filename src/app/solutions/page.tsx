import type { Metadata } from "next";
import Link from "next/link";
import { HighwaterSimplePage } from "@/components/highwater/HighwaterSimplePage";

export const metadata: Metadata = {
  title: "Solutions",
  description:
    "Educational pathways from Highwater Capital to explore retirement priorities and next steps.",
};

export default function SolutionsPage() {
  return (
    <HighwaterSimplePage title="Solutions">
      <p>
        Highwater Capital helps you explore retirement priorities through a free
        educational assessment, clear resource articles, and optional next steps
        such as a consultation or callback when available.
      </p>
      <p>
        Visit the{" "}
        <Link href="/" className="font-semibold underline underline-offset-2">
          homepage
        </Link>{" "}
        to begin, or browse{" "}
        <Link
          href="/resources"
          className="font-semibold underline underline-offset-2"
        >
          educational resources
        </Link>
        .
      </p>
    </HighwaterSimplePage>
  );
}
