const skills = ["Python", "PostgreSQL"];
const results = await Promise.all(skills.map(skill => tools.search_candidates({skill})));
const idsBySkill = results.map(r => new Set(r.candidates.map(c => c.candidate_id)));
const candidateById = new Map();
for (const r of results) for (const c of r.candidates) candidateById.set(c.candidate_id, c);
const matchingIds = [...candidateById.keys()].filter(id => idsBySkill.every(s => s.has(id)));
if (matchingIds.length === 0) {
  text(JSON.stringify({eligible_candidates: []}));
  exit();
}
const profiles = await Promise.all(matchingIds.map(candidate_id => tools.get_candidate_profile({candidate_id})));
const eligible = profiles
  .filter(p => p.outreach_policy !== "do_not_contact")
  .filter(p => skills.every(s => p.skills.includes(s)))
  .map(p => ({
    candidate_id: p.candidate_id,
    name: p.name,
    skills: p.skills,
    project_facts: p.facts
  }));
text(JSON.stringify({eligible_candidates: eligible}));
