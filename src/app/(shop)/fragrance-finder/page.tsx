import type { Metadata } from "next";
import { Finder } from "./Finder";

export const metadata: Metadata = { title: "Fragrance Finder", description: "Answer five questions and we will recommend three perfumes from our collection, matched to the scents and moments you love." };

export default function FinderPage() {
  return (
    <div className="container-site max-w-[1100px] pb-28 pt-12 sm:pt-16">
      <h1 className="sr-only">Fragrance Finder</h1>
      <Finder />
    </div>
  );
}
