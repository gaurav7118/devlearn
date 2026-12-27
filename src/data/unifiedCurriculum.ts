import { weeklyDetails, resourceLibrary, interviewQuestions, dsaProblems as seniorDsaProblems, flagshipArchitecture as seniorFlagshipArchitecture } from "./learningPlan";
import { originalWeeklyDetails, originalResourceLibrary, originalInterviewQuestions, originalDsaProblems, originalFlagshipArchitecture } from "./originalRoadmap";

export const curriculumPhases = [
  { phase: 1, name: "Programming foundations", weeks: "1–2" },
  { phase: 2, name: "Backend engineering", weeks: "3–6" },
  { phase: 3, name: "LLM foundations and integration", weeks: "7–10" },
  { phase: 4, name: "Retrieval and knowledge systems", weeks: "11–14" },
  { phase: 5, name: "Agents, architecture and product engineering", weeks: "15–18" },
  { phase: 6, name: "Evaluation, operations and capstone", weeks: "19–24" }
] as const;

import { sequence, unifiedWeeks } from "./legacyWeeks";
export { unifiedWeeks };

const source = (track: "senior" | "ai", week: number) => (track === "senior" ? weeklyDetails : originalWeeklyDetails).find(x => x.week === week)!;
export const unifiedWeeklyDetails = sequence.map((item,index) => {
  const details = item.sources.map(([track,week])=>source(track as "senior"|"ai",week as number));
  const resources = details.flatMap(x=>x.resources);
  const tools = [...new Set(details.flatMap(x=>x.tools))];
  const acceptance = [...new Set(details.flatMap(x=>x.acceptance))];
  const interview = [...new Set(details.flatMap(x=>x.interview))];
  return {
    week:index+1,
    hours:{learn:Math.max(...details.map(x=>x.hours.learn)),build:Math.max(...details.map(x=>x.hours.build)),review:Math.max(...details.map(x=>x.hours.review))},
    tools,resources,assignment:details.map(x=>x.assignment).join("\n\nAdditional application: "),
    acceptance,deliverable:details.map(x=>x.deliverable).join(" + "),
    interview
  };
});
export const unifiedResourceLibrary = [...resourceLibrary,...originalResourceLibrary].filter((item,index,all)=>all.findIndex(x=>x.url===item.url)===index);
export const unifiedInterviewQuestions = [...interviewQuestions,...originalInterviewQuestions].filter((item,index,all)=>all.findIndex(x=>x.category===item.category&&x.question===item.question)===index);
export const dsaProblems = [...new Set([...seniorDsaProblems, ...originalDsaProblems])];
export const flagshipArchitecture = [...new Set([...seniorFlagshipArchitecture, ...originalFlagshipArchitecture])];
export const unifiedPhaseLabel = (week:number) => week<=2?"Programming foundations":week<=6?"Backend engineering":week<=10?"LLM foundations and integration":week<=14?"Retrieval and knowledge systems":week<=18?"Agents, architecture and product engineering": "Evaluation, operations and capstone";
