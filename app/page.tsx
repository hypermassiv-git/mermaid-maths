import { Bubbles } from "@/components/Bubbles";
import { Disclaimer } from "@/components/Disclaimer";
import { Calculator } from "@/components/Calculator";

export default function Home() {
  return (
    <div className="relative isolate overflow-x-clip">
      <Bubbles />
      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        <Calculator />
      </main>
      <Disclaimer />
    </div>
  );
}
