// Display server-derived stages only; never infer eligibility from client scores.
export const JOB_STAGES = {
  applied: ['Applied', 'आवेदन किया'], assessed: ['Assessment submitted', 'मूल्यांकन भेजा'],
  shortlisted: ['Shortlisted', 'चयनित'], not_shortlisted: ['Not shortlisted', 'चयनित नहीं'],
  invited: ['Interview invited', 'साक्षात्कार निमंत्रण'], accepted: ['Interview accepted', 'साक्षात्कार स्वीकार'],
  declined: ['Interview declined', 'साक्षात्कार अस्वीकार'], expired: ['Invitation expired', 'निमंत्रण समाप्त'],
  assessment_closed: ['Assessment closed', 'मूल्यांकन बंद'],
};
export function jobStageLabel(stage, lang) {
  return JOB_STAGES[stage]?.[lang === 'hi' ? 1 : 0] || (lang === 'hi' ? 'स्थिति उपलब्ध नहीं' : 'Status unavailable');
}
export function mergeJobCatalog(jobs, applications) {
  const own = new Map(applications.map(a => [a.job.id, a]));
  return [...new Map([...jobs, ...applications.map(a => a.job)].map(job => [job.id, job])).values()]
    .map(job => ({ job, application: own.get(job.id) || null }));
}
