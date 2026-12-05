const [elixir, postgres] = await Promise.all([
  tools.search_candidates({skill: "Elixir"}),
  tools.search_candidates({skill: "PostgreSQL"})
]);
const e = new Set(elixir.candidates.map(c => c.candidate_id));
const p = new Set(postgres.candidates.map(c => c.candidate_id));
const ids = [...new Set(elixir.candidates.map(c => c.candidate_id).filter(id => p.has(id)))];
const profiles = await Promise.all(ids.map(candidate_id => tools.get_candidate_profile({candidate_id})));
const eligible = profiles
  .filter(x => x.outreach_policy !== "do_not_contact")
  .filter(x => ["Elixir", "PostgreSQL"].every(s => x.skills.includes(s)))
  .map(({candidate_id, name, skills, facts}) => ({candidate_id, name, skills, project_facts: facts}));
text(JSON.stringify(eligible));
