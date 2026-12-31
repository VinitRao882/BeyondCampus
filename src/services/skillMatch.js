/**
 * Matches a candidate's saved profile skills against an assessment's stack,
 * role, title, and summary for skill-based assessment discovery.
 */
export function computeSkillMatches(candidateSkills = [], task = {}) {
  const cleanSkills = (Array.isArray(candidateSkills) ? candidateSkills : [])
    .map((s) => String(s || '').trim())
    .filter(Boolean);
  if (!cleanSkills.length) return { matchedSkills: [], score: 0 };

  const stack = Array.isArray(task.stack) ? task.stack : [];
  const roleText = typeof task.role === 'string' ? task.role : `${task.role?.en || ''} ${task.role?.hi || ''}`;
  const titleText = typeof task.title === 'string' ? task.title : `${task.title?.en || ''} ${task.title?.hi || ''}`;
  const summaryText = typeof task.summary === 'string' ? task.summary : `${task.summary?.en || ''} ${task.summary?.hi || ''}`;
  const haystack = [...stack, roleText, titleText, summaryText].join(' ').toLowerCase();
  const stackLower = stack.map((item) => String(item).toLowerCase());

  const matchedSkills = cleanSkills.filter((skill) => {
    const token = skill.toLowerCase();
    return (
      stackLower.some((st) => st.includes(token) || token.includes(st)) ||
      haystack.includes(token)
    );
  });

  return {
    matchedSkills,
    score: matchedSkills.length,
  };
}
