import Link from "next/link";
import { ArrowRight, GitFork, ListChecks, Rocket } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const features = [
  {
    icon: GitFork,
    title: "GitHub repositories and progressions",
    description:
      "A progression attaches to your GitHub similar to a task manager, giving you and your team one place to view and update the codebase, and another place to sort tasks and issues, allowing the two to be more seperate, and giving more freedom over how features and issues are planned around.",
  },
  {
    icon: ListChecks,
    title: "Why progressions matter",
    description:
      "Progresisons allow all sides of a team to collaborate equally in a single area. Testers and QA teams need not understand the codebase to file an issue, they can simply file an issue in the progression itself, and let the programmers handle it. And those managing clients don't need to send emails to various people when new tasks come up - simply create a new task in the progression. Progressions keeps what matters centralized and distinct from the codebase itself.",
  },
];

const iconClass =
  "grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20";

export default function Home() {
  return (
    <main className="landing-background flex flex-1 flex-col items-center px-5 pb-16 sm:px-8 sm:pb-24">
      <header className="relative w-full max-w-5xl pt-24 pb-14 text-center sm:pt-36 sm:pb-20">
        <div className="hero-orbits" aria-hidden="true" />
        <div className="relative">
          <h1 className="text-[clamp(2.5rem,8.5vw,5.5rem)] leading-[1.05] font-semibold tracking-[-0.065em]">
            Repo <span className="text-primary">Progression</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-balance text-muted-foreground sm:text-2xl">
            Turn your GitHub repositories into workspaces for your team.
          </p>
        </div>
      </header>

      <div className="relative grid w-full max-w-5xl gap-4 md:grid-cols-2 md:gap-5">
        {features.map(({ icon: Icon, title, description }) => (
          <Card
            key={title}
            className="gap-3 shadow-xl shadow-black/20 ring-primary/20 [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]"
          >
            <CardHeader className="gap-4">
              <span className={iconClass}><Icon aria-hidden="true" className="size-5" /></span>
              <CardTitle><h2 className="text-xl font-semibold tracking-tight">{title}</h2></CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-base leading-relaxed text-muted-foreground">{description}</p>
            </CardContent>
          </Card>
        ))}

        <Card className="bg-linear-to-br from-card to-[#211631] shadow-xl shadow-black/20 ring-primary/25 [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)] md:col-span-2">
          <CardContent className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex max-w-xl flex-col gap-4 sm:flex-row sm:items-start">
              <span className={iconClass}><Rocket aria-hidden="true" className="size-5" /></span>
              <div>
                <h2 className="text-xl font-semibold tracking-tight">How to start</h2>
                <p className="mt-2 text-base leading-relaxed text-muted-foreground">
                  Create an account and make a progression, linking it with your GitHub repository.
                  If your team already has a progression, simply ask the owner of that progression to add your account to it.
                </p>
              </div>
            </div>
            <Link href="/signup" className={buttonVariants({ className: "h-10 px-4" })}>
              Create an account <ArrowRight aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
