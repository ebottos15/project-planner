"use server";

import { revalidatePath } from "next/cache";
import * as data from "@/lib/data";
import type {
  CreateEventInput,
  CreatePersonInput,
  CreateProjectInput,
  CreateSubprojectInput,
  UpdateEventInput,
  UpdatePersonInput,
  UpdateProjectInput,
  UpdateSubprojectInput,
} from "@/lib/types";

/* events */

export async function createEventAction(input: CreateEventInput) {
  const event = await data.createEvent(input);
  revalidatePath("/");
  return event;
}

export async function updateEventAction(id: string, input: UpdateEventInput) {
  const event = await data.updateEvent(id, input);
  revalidatePath("/");
  return event;
}

export async function deleteEventAction(id: string) {
  await data.deleteEvent(id);
  revalidatePath("/");
}

/* projects */

export async function createProjectAction(input: CreateProjectInput) {
  const project = await data.createProject(input);
  revalidatePath("/");
  return project;
}

export async function updateProjectAction(id: string, input: UpdateProjectInput) {
  const project = await data.updateProject(id, input);
  revalidatePath("/");
  return project;
}

export async function deleteProjectAction(id: string) {
  await data.deleteProject(id);
  revalidatePath("/");
}

/* subprojects */

export async function createSubprojectAction(input: CreateSubprojectInput) {
  const subproject = await data.createSubproject(input);
  revalidatePath("/");
  return subproject;
}

export async function updateSubprojectAction(
  id: string,
  input: UpdateSubprojectInput,
) {
  const subproject = await data.updateSubproject(id, input);
  revalidatePath("/");
  return subproject;
}

export async function deleteSubprojectAction(id: string) {
  await data.deleteSubproject(id);
  revalidatePath("/");
}

/* people */

export async function createPersonAction(input: CreatePersonInput) {
  const person = await data.createPerson(input);
  revalidatePath("/");
  return person;
}

export async function updatePersonAction(id: string, input: UpdatePersonInput) {
  const person = await data.updatePerson(id, input);
  revalidatePath("/");
  return person;
}

export async function deletePersonAction(id: string) {
  await data.deletePerson(id);
  revalidatePath("/");
}
