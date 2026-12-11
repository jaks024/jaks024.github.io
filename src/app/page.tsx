import { Contact } from "@/components/Contact";
import { Tree } from "@/components/Tree";

export default function Home() {
  return (
    <main className="overflow-x-clip px-4 pt-6 sm:px-8">
      <Tree />
      <Contact />
    </main>
  );
}
