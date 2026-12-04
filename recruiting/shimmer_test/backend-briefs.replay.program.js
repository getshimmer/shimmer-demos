const skills = ["Python", "PostgreSQL"];
const results = await Promise.all(skills.map(skill => tools.search_candidates({skill})));
const sets = results.map(r => new Set(r.candidates.map(c => c.candidate_id)));
const ids = [...sets[0]].filter(id => sets.every(s => s.has(id)));
const refs = new Map(results.flatMap(r => r.candidates).map(c => [c.candidate_id, c]));
if (ids.length === 0) {
  text(JSON.stringify({eligible_candidates: []}));
  exit();
}
const profiles = await Promise.all(ids.map(candidate_id => tools.get_candidate_profile({candidate_id})));
const eligible = profiles.filter(p => p.outreach_policy !== "do_not_contact" && ["Python", "PostgreSQL"].every(skill => p.skills.includes(skill)));
text(JSON.stringify({eligible_candidates: eligible.map(p => ({
  candidate_id: p.candidate_id,
  name: p.name,
  skills: p.skills,
  project_facts: p.facts
}))}));
