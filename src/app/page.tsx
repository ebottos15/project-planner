import { listEvents, listPeople, listProjects } from "@/lib/data";
import { Planner } from "@/components/Planner";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [projects, people, events] = await Promise.all([
    listProjects(),
    listPeople(),
    listEvents(),
  ]);

  return (
    <Planner
      initialProjects={projects}
      initialPeople={people}
      initialEvents={events}
    />
  );
}
