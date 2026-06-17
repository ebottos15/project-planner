import {
  listEvents,
  listPeople,
  listProjects,
  listSubprojects,
} from "@/lib/data";
import { Planner } from "@/components/Planner";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [projects, subprojects, people, events] = await Promise.all([
    listProjects(),
    listSubprojects(),
    listPeople(),
    listEvents(),
  ]);

  return (
    <Planner
      initialProjects={projects}
      initialSubprojects={subprojects}
      initialPeople={people}
      initialEvents={events}
    />
  );
}
