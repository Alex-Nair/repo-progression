import { GitFork, ListChecks } from "lucide-react";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const features = [
  {
    icon: GitFork,
    title: "A workspace for each repository",
    description:
      "Give every GitHub repository a dedicated page so your team knows where to find its work.",
  },
  {
    icon: ListChecks,
    title: "Clear tasks and roles",
    description:
      "Group tasks into categories and give teammates roles so everyone knows where they can help.",
  },
];

export default function Home() {
  return (
    <main className="landing-background flex flex-1 flex-col items-center px-5 pb-20 sm:px-8">
      <section className="relative w-full max-w-4xl pt-28 text-center sm:pt-40">
        <div className="hero-orbits" aria-hidden="true" />
        <div className="relative">
          <h1 className="text-[clamp(2.5rem,8.5vw,5.5rem)] leading-[1.05] font-semibold tracking-[-0.065em]">
            Repo <span className="text-primary">Progression</span>
          </h1>
          <p className="mt-5 text-base text-muted-foreground sm:text-xl">
            The one-stop place for team repo management
          </p>
        </div>

        <div className="relative mt-16 grid gap-4 text-left sm:mt-24 sm:grid-cols-2 sm:gap-5">
          {features.map(({ icon: Icon, title, description }) => (
            <Card
              key={title}
              className="shadow-xl shadow-black/20 ring-primary/20 [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(7)]"
            >
              <CardHeader className="gap-2">
                <span className="mb-3 grid size-11 place-items-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <CardTitle className="text-lg">
                  <h2>{title}</h2>
                </CardTitle>
                <CardDescription className="leading-relaxed">
                  {description}
                </CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
