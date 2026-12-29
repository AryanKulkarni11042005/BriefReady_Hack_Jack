import { ProjectLoader } from "@/components/project/ProjectLoader";

export default async function ProjectPage({
  params,
}: PageProps<"/projects/[id]">) {
  const { id } = await params;
  return <ProjectLoader key={id} id={decodeURIComponent(id)} />;
}
