const [py, pg] = await Promise.all([
  tools.search_candidates({skill: "Python"}),
  tools.search_candidates({skill: "PostgreSQL"})
]);
const pgIds = new Set(pg.candidates.map(c => c.candidate_id));
const ids = [...new Set(py.candidates.map(c => c.candidate_id))]
  .filter(id => pgIds.has(id));
const profiles = await Promise.all(
  ids.map(candidate_id => tools.get_candidate_profile({candidate_id}))
);
const eligible = profiles
  .filter(p => p.outreach_policy !== "do_not_contact")
  .filter(p => p.skills.includes("Python") && p.skills.includes("PostgreSQL"))
  .map(p => ({
    candidate_id: p.candidate_id,
    name: p.name,
    skills: p.skills,
    project_facts: p.facts
  }));
text(JSON.stringify(eligible));
