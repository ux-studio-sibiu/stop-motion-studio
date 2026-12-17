"use client";

import { createProject, type Project } from "@/core/model";
import { ProjectCard } from "@/projects/ProjectCard";
import { Section, Specimen } from "./Specimen";

const nothing = () => {};

export function ProjectsSection() {
  return (
    <Section id="projects" meta="Home page: src/projects (ProjectsPage.tsx, projects.scss). Light in both schemes." title="Projects">
      <Specimen label="A project card" meta="<ProjectCard project coverUrl loadingCover size onDelete onBackUp /> in ul.projects. size in bytes; undefined while unknown. No cover and no frames is the empty state." note="the real ProjectCard: the cover across the top, name, details, actions">
        <ul className="ds-cards">
          <ProjectCard project={SAMPLE_PROJECT} coverUrl={SAMPLE_COVER} size={3_250_000} onDelete={nothing} onBackUp={nothing} />
          <ProjectCard project={{ ...SAMPLE_PROJECT, id: "sample-empty", name: "A new one", frameIds: [] }} size={0} onDelete={nothing} onBackUp={nothing} />
        </ul>
      </Specimen>
    </Section>
  );
}

// A sample animation and its cover, for the project card specimen (a fixed id and date, so the
// page renders the same on the server and in the browser).
const SAMPLE_PROJECT: Project = { ...createProject({ name: "My animation", now: Date.UTC(2026, 10, 17, 12) }), id: "sample", frameIds: Array.from({ length: 24 }, (_, i) => `sample-${i}`) };

const SAMPLE_COVER = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="#d9d4cb"/><rect y="62" width="160" height="28" fill="#b9b2a6"/><circle cx="70" cy="34" r="9" fill="#a27b55"/><rect x="62" y="43" width="16" height="22" rx="5" fill="#a27b55"/><circle cx="120" cy="22" r="8" fill="#f2c94c"/></svg>')}`;
