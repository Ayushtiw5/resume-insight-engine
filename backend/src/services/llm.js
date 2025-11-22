const axios = require('axios');

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_API_URL = process.env.OPENAI_API_URL || 'https://api.openai.com/v1/chat/completions';
const MOCK_MODE = process.env.MOCK_MODE === 'true' || !OPENAI_API_KEY;

if (!OPENAI_API_KEY) console.warn('OPENAI_API_KEY not set - mock LLM responses will be used');

function calculateATSScore(text, analysis) {
  let score = 0;
  const maxScore = 100;
  
  // 1. Contact Information (15 points)
  let contactScore = 0;
  const emailRegex = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
  const phoneRegex = /(\+?\d[\d ()-]{6,}\d)/;
  const linkedinRegex = /linkedin\.com\/in\/[^\s]+/i;
  
  if (emailRegex.test(text)) contactScore += 5;
  if (phoneRegex.test(text)) contactScore += 5;
  if (linkedinRegex.test(text)) contactScore += 5;
  score += Math.min(15, contactScore);
  
  // 2. Professional Summary or Objective (10 points)
  const summaryKeywords = ['summary', 'objective', 'profile', 'about'];
  if (summaryKeywords.some(k => new RegExp(`\\b${k}\\b`, 'i').test(text))) {
    const summaryMatch = text.match(/(?:summary|objective|profile|about)[:\s]+([^\n]{20,150})/i);
    if (summaryMatch && summaryMatch[1].trim().length > 20) score += 10;
  }
  
  // 3. Work Experience (25 points)
  const experienceMatch = text.match(/experience|work experience|professional experience|employment|previous roles/i);
  if (experienceMatch) {
    const hasCompanyNames = /\b(inc|llc|ltd|corp|co|company|pvt|gmbh|ag|pty)\b/i.test(text);
    const hasDates = /\b(19|20)\d{2}\s*[-–]\s*(19|20)?\d{2}/g.test(text) || /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(20|19)\d{2}\b/i.test(text);
    const hasJobTitles = /\b(developer|engineer|analyst|manager|consultant|lead|architect|designer|tester|admin|director|head|intern)/i.test(text);
    
    let expScore = 8;
    if (hasCompanyNames) expScore += 8;
    if (hasDates) expScore += 7;
    if (hasJobTitles) expScore += 2;
    score += Math.min(25, expScore);
  } else {
    // Penalty for no clear experience section
    score += 5;
  }
  
  // 4. Education (15 points)
  const educationMatch = text.match(/education|degree|bachelor|master|mba|phd|b\.?sc|m\.?sc|b\.?a|m\.?a|b\.?tech|m\.?tech|academic|qualifications|diploma|institute|university|college|schooling|cgpa|gpa|graduation/i);
  if (educationMatch) {
    const degreePatterns = /\b(bachelor|master|mba|phd|b\.?sc|m\.?sc|b\.?a|m\.?a|diploma|b\.?tech|m\.?tech|bcom|mcom|bca|mca|associate|doctorate|b\.?e|m\.?e|llb|llm|ca|cs|post[- ]?graduate|undergraduate)\b/i;
    const universityMatch = /\b(university|college|institute|school|academy|polytechnic|iit|nit|bits)\b/i;
    const graduationYear = /(?:graduated|passed|completed|expected)\s*[:\s]*(\d{4})|[(\[](\d{4})[)\]]|(?:20|19)\d{2}\s*(?:to|-|–)\s*(?:20|19)\d{2}/i;
    const gpaCgpaMatch = /\b(?:cgpa|gpa|grade|percentage|aggregate)\b[:\s]*([0-9.]+|[a-z])\b/i;
    const educationSection = /\b(education|academic|qualifications|degree|schooling)\b/i;
    
    let eduScore = 4;
    if (degreePatterns.test(text)) eduScore += 4;
    if (universityMatch.test(text)) eduScore += 3;
    if (graduationYear.test(text)) eduScore += 2;
    if (gpaCgpaMatch.test(text)) eduScore += 1;
    if (educationSection.test(text)) eduScore += 1;
    score += Math.min(15, eduScore);
  } else {
    score += 2;
  }
  
  // 5. Skills Section (15 points)
  const skillsMatch = text.match(/skills|technical skills|competencies|expertise|proficiencies/i);
  if (skillsMatch) {
    const skillCount = (analysis.skills || []).length;
    let skillScore = 5 + Math.min(10, skillCount * 2);
    score += Math.min(15, skillScore);
  } else {
    score += 3;
  }
  
  // 6. Projects or Achievements (10 points)
  const projectsMatch = text.match(/projects|achievements|accomplishments|key accomplishments|highlights|certifications/i);
  if (projectsMatch) {
    const projectCount = (text.match(/(?:project|achievement|accomplishment|certification|award|recognition)[\s:]/gi) || []).length;
    let projectScore = Math.min(10, 4 + projectCount);
    score += projectScore;
  } else {
    score += 1;
  }
  
  // 7. Keywords and Content Quality (10 points)
  const technicalKeywords = [
    'python', 'javascript', 'java', 'c#', 'c++', 'sql', 'mongodb', 'aws', 'azure',
    'docker', 'kubernetes', 'react', 'angular', 'vue', 'nodejs', 'express', 'django',
    'spring', 'api', 'rest', 'json', 'xml', 'agile', 'scrum', 'jira', 'git'
  ];
  const keywordCount = technicalKeywords.filter(k => {
    try {
      // Escape special regex characters
      const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
    } catch (e) {
      // Fallback to simple string matching if regex fails
      return text.toLowerCase().includes(k.toLowerCase());
    }
  }).length;
  score += Math.min(10, Math.max(1, keywordCount));
  
  // 8. Format and Structure (5 points - bonus)
  const textLength = text.trim().length;
  const lineCount = text.split(/\r?\n/).length;
  const hasProperStructure = lineCount > 5 && textLength > 300;
  if (hasProperStructure) score += 5;
  
  // Normalize to 100
  return Math.min(100, Math.round(score));
}

function buildMock(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const contactLines = new Set();
  const emailRegex = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
  const phoneRegex = /(\+?\d[\d ()-]{6,}\d)/;
  const contactKeywords = [/linkedin/i, /github/i, /www\.|http/i, /portfolio/i, /email/i, /phone/i];

  lines.forEach((ln, idx) => {
    if (emailRegex.test(ln) || phoneRegex.test(ln) || contactKeywords.some(rx => rx.test(ln))) contactLines.add(idx);
    if (/@/.test(ln) && ln.length < 80) contactLines.add(idx);
  });

  const topContactBlock = new Set();
  Array.from(contactLines).forEach(i => {
    for (let j = Math.max(0, i - 2); j <= Math.min(lines.length - 1, i + 2); j++) topContactBlock.add(j);
  });
  for (let i = 0; i < Math.min(5, lines.length); i++) if (lines[i].length < 80) topContactBlock.add(i);

  const topContactArray = Array.from(topContactBlock).sort((a, b) => a - b).map(i => lines[i]);
  const emailMatch = text.match(emailRegex);
  const phoneMatch = text.match(phoneRegex);

  let name = null;
  const nameExplicit = text.match(/\bName[:\-\s]+([A-Z][A-Za-z\-']+(?:\s+[A-Z][A-Za-z\-']+){0,3})/i);
  if (nameExplicit) name = nameExplicit[1].trim();
  if (!name) {
    const candidates = lines.slice(0, Math.min(8, lines.length)).map((l, i) => ({ line: l, idx: i })).filter(o => !topContactBlock.has(o.idx));
    for (const c of candidates) {
      const l = c.line;
      if (/resume|curriculum|summary|profile/i.test(l)) continue;
      if (/^[A-Za-z\-']+(\s+[A-Za-z\-']+){1,2}$/.test(l) && !/\d/.test(l)) { name = l; break }
      if (/^[A-Za-z\-']+,\s*[A-Za-z\-']+(\s+[A-Za-z\-']+)?$/.test(l)) { name = l.replace(',', '').trim(); break }
    }
  }
  if (!name && emailMatch) {
    const local = emailMatch[0].split('@')[0];
    const guessed = local.replace(/[._\d-]+/g, ' ').split(' ').map(w => w && w[0]?.toUpperCase() + w.slice(1)).filter(Boolean).slice(0, 2).join(' ');
    if (guessed) name = guessed;
  }
  if (!name) name = 'Unknown';

  const bodyLines = lines.filter((_, idx) => !topContactBlock.has(idx));

  const skills = [];
  const skillCandidates = ['JavaScript', 'Node.js', 'React', 'Python', 'Django', 'MongoDB', 'SQL', 'TypeScript', 'AWS', 'Docker', 'C#', 'Java', 'Go', 'Kubernetes'];
  skillCandidates.forEach(s => { if (new RegExp('\\b' + s.replace('.', '\\.') + '\\b', 'i').test(text)) skills.push(s) });

  let experience_summary = '';
  const expIdx = bodyLines.findIndex(l => /^experience\b/i.test(l) || /^work experience\b/i.test(l) || /^professional experience\b/i.test(l));
  let is_fresher = false;
  if (expIdx >= 0) {
    experience_summary = bodyLines.slice(expIdx + 1, expIdx + 6).join(' ');
  } else {
    const yearPattern = /\b(19|20)\d{2}\b/;
    const yearIdx = bodyLines.findIndex(l => yearPattern.test(l));
    if (yearIdx >= 0) {
      const windowStart = Math.max(0, yearIdx - 2);
      const windowEnd = Math.min(bodyLines.length - 1, yearIdx + 2);
      const windowLines = bodyLines.slice(windowStart, windowEnd + 1).join(' ');
      const eduKeywords = /(college|university|school|inter|xii|class|degree|bachelor|master|mba|ssc|hsc|percentage|%|gpa|aggregate|institute|course)/i;
      const expKeywords = /(developer|engineer|intern|manager|consultant|software|worked at|at\s+[A-Za-z]|projects|lead|sde|sdet|backend|frontend|full[- ]stack|company|inc|llc|pvt|gmbh)/i;
      const looksLikeEducation = eduKeywords.test(windowLines);
      const looksLikeExperience = expKeywords.test(windowLines);
      if (looksLikeExperience && !looksLikeEducation) {
        experience_summary = bodyLines.slice(Math.max(0, yearIdx - 2), yearIdx + 3).join(' ');
      } else if (looksLikeEducation && !looksLikeExperience) {
        is_fresher = true;
        experience_summary = 'No professional experience entries detected. Candidate appears to be a fresher.';
      } else {
        if (looksLikeExperience) {
          experience_summary = bodyLines.slice(Math.max(0, yearIdx - 2), yearIdx + 3).join(' ');
        } else {
          is_fresher = true;
          experience_summary = 'No professional experience entries detected. Candidate appears to be a fresher.';
        }
      }
    } else {
      is_fresher = true;
      experience_summary = 'No professional experience entries detected. Candidate appears to be a fresher.';
    }
  }
  experience_summary = experience_summary.slice(0, 500);

  // ===== STRICT EDUCATION-ONLY PARSING =====
  let education = [];
  let achievements = [];
  
  function isEducationLine(line) {
    // Return true if line looks like actual education (degree, college, GPA, coursework, project)
    // Only reject lines that are purely achievement-focused
    const eduPatterns = [
      /\b(bachelor|master|mba|phd|doctorate|associate|diploma|b\.?sc|m\.?sc|b\.?a|m\.?a|b\.?tech|m\.?tech|bca|mca|llb|llm|ca|cs|b\.?e|m\.?e|bcom|mcom)\b/i,
      /\b(university|college|institute|school|academy|polytechnic|iit|nit|bits)\b/i,
      /\b(degree|graduation|graduated|passed|completed|expected|coursework|courses|subjects|modules|relevant\s+coursework|project|thesis|dissertation)\b/i,
      /\b(cgpa|gpa|grade|percentage|aggregate|score)\b[:\s]*[\d.a-z]/i,
      /^\s*[-•]\s+\w+/  // Bullet point (broad)
    ];
    
    const strictlyAchievementPatterns = [
      /^(achievement|accomplishment|award|recognition|certification)[\s:]/i,
      /\b(achieved|won|earned|received)\s+(award|recognition|trophy)/i
    ];
    
    // Reject only if it's explicitly marked as achievement
    if (strictlyAchievementPatterns.some(p => p.test(line))) return false;
    
    // Include if it matches education patterns
    return eduPatterns.some(p => p.test(line));
  }
  
  function isAchievementLine(line) {
    // Return true if line looks like an achievement/accomplishment
    const achievementPatterns = [
      /achieved|accomplished|delivered|improved|increased|reduced|optimized|enhanced/i,
      /award|recognition|certified|certification|achievement/i,
      /[0-9]+%|[0-9]+\s*(x|times|ms|ms|seconds|hours|days)/i,  // Metrics: "50% faster", "3x growth"
      /led\s+|managed\s+|directed\s+|coordinated\s+/i  // Leadership verbs
    ];
    
    return achievementPatterns.some(p => p.test(line));
  }
  
  // Extract Education from dedicated section
  const eduIdx = bodyLines.findIndex(l => /^(education|academic|qualifications|academic qualifications|degree|degrees|universities?|schooling)\b/i.test(l));
  if (eduIdx >= 0) {
    for (let i = eduIdx + 1; i < bodyLines.length; i++) {
      const line = bodyLines[i].trim();
      // Stop if we hit another major section
      if (line && /^(experience|work|skills|projects|certifications|summary|objective|professional|contact|languages|awards|achievements)\b/i.test(line)) break;
      // Only add if it looks like education
      if (line && isEducationLine(line)) {
        education.push(line);
      }
    }
  }
  
  // Extract Achievements from dedicated section
  const achIdx = bodyLines.findIndex(l => /^(achievements|accomplishments|awards|recognitions|key achievements|highlights|key highlights)\b/i.test(l));
  if (achIdx >= 0) {
    for (let i = achIdx + 1; i < bodyLines.length; i++) {
      const line = bodyLines[i].trim();
      // Stop if we hit another major section
      if (line && /^(experience|work|skills|projects|certifications|education|summary|objective|professional|contact|languages)\b/i.test(line)) break;
      if (line && !line.match(/^(achievements|accomplishments|awards)/i)) {
        achievements.push(line);
      }
    }
  }
  
  // Clean up and deduplicate education entries
  education = education
    .map(e => e.replace(/\s+/g, ' ').trim())
    .filter((e, i, arr) => e.length > 5 && arr.indexOf(e) === i)
    .slice(0, 10); // Limit to top 10 entries
  
  // If no education found from dedicated section, do a broader search across entire resume
  if (!education.length) {
    const eduKeywords = /\b(bachelor|master|mba|phd|b\.?tech|m\.?tech|bca|mca|university|college|institute|iit|nit|bits|cgpa|gpa|degree|graduation)\b/i;
    const resumeLines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    for (const line of resumeLines) {
      if (eduKeywords.test(line) && line.length > 10 && !education.includes(line)) {
        education.push(line);
        if (education.length >= 5) break;
      }
    }
  }
  
  if (!education.length) education = ['Not detected'];
  
  // Clean up and deduplicate achievements entries
  achievements = achievements
    .map(e => e.replace(/\s+/g, ' ').trim())
    .filter((e, i, arr) => e.length > 5 && arr.indexOf(e) === i)
    .slice(0, 10); // Limit to top 10 entries
  
  if (!achievements.length) achievements = ['Not detected'];

  // ===== PROJECTS SECTION (ONLY FROM PROJECTS HEADER) =====
  let projects = [];
  const projIdx = bodyLines.findIndex(l => /^(projects|personal projects|academic projects|project|projects and initiatives|portfolio)\b/i.test(l));
  if (projIdx >= 0) {
    for (let i = projIdx + 1; i < bodyLines.length; i++) {
      const line = bodyLines[i].trim();
      if (line && /^(experience|work|skills|education|certifications|summary|objective|professional|contact|languages|awards|achievements)\b/i.test(line)) break;
      if (line) projects.push(line);
    }
  }
  if (!projects.length) projects = ['Not detected'];

  // Base score calculation (used for software_engineer_match_score)
  let baseScore = 50 + (skills.length * 8) + (education[0] && education[0] !== 'Not detected' ? 10 : 0);
  if (is_fresher) baseScore = Math.min(80, 40 + (skills.length * 10) + (education[0] && education[0] !== 'Not detected' ? 15 : 0));

  let suggested_job_titles = [];
  const skillStr = skills.join(' ').toLowerCase();
  if (skillStr.includes('react') || skillStr.includes('javascript')) suggested_job_titles.push('Frontend Developer');
  if (skillStr.includes('python') || skillStr.includes('django')) suggested_job_titles.push('Python Developer');
  if (skillStr.includes('java')) suggested_job_titles.push('Java Developer');
  if (skillStr.includes('node') || skillStr.includes('express')) suggested_job_titles.push('Backend Developer');
  if (skillStr.includes('fullstack') || (skillStr.includes('react') && skillStr.includes('node'))) suggested_job_titles.push('Full Stack Developer');
  if (is_fresher && suggested_job_titles.length) suggested_job_titles.push('Junior ' + suggested_job_titles[0]);
  if (!suggested_job_titles.length) suggested_job_titles = ['Software Developer', 'Junior Developer', 'Software Engineer'];

  let career_suggestions = [];
  if (is_fresher) {
    career_suggestions.push('Build portfolio projects to gain practical experience');
    career_suggestions.push('Contribute to open-source projects to improve your resume');
    career_suggestions.push('Pursue internships or entry-level positions to kickstart your career');
  } else {
    if (!education[0] || education[0] === 'Not detected') career_suggestions.push('Consider pursuing relevant certifications or degrees');
    career_suggestions.push('Learn cloud technologies (AWS, Azure, GCP) to stay competitive');
    career_suggestions.push('Develop leadership skills for senior/management roles');
  }

  const analysisObj = {
    name,
    contact: { email: emailMatch ? emailMatch[0] : null, phone: phoneMatch ? phoneMatch[0] : null, contact_block: topContactArray },
    skills: skills.length ? skills : ['Communication', 'Problem Solving'],
    experience_summary,
    education,
    achievements,
    projects,
    is_fresher,
    suggested_job_titles,
    career_suggestions,
    source: 'mock',
    notes: 'This is a mocked analysis; enable OPENAI_API_KEY for real LLM results.'
  };
  
  // Calculate ATS score based on resume content
  analysisObj.ats_score = calculateATSScore(text, analysisObj);
  
  return analysisObj;
}

async function analyzeResume(text) {
  if (MOCK_MODE) return buildMock(text);

  const prompt = `You are a resume analyst and career advisor. Extract the following from the resume and return ONLY valid JSON (no markdown, no code blocks):\n{\n  "name": "Full Name",\n  "contact": {"email": "email@example.com", "phone": "phone number or null"},\n  "skills": ["skill1", "skill2", ...],\n  "experience_summary": "brief 2-3 line summary of work experience or null if fresher",\n  "education": ["degree 1", "degree 2", "college/university info"],\n  "achievements": ["achievement 1", "achievement 2", ...],\n  "is_fresher": true/false,\n  "suggested_job_titles": ["Job Title 1", "Job Title 2", "Job Title 3"],\n  "career_suggestions": ["Suggestion 1", "Suggestion 2", "Suggestion 3"]\n}\n\nIMPORTANT:\n- Extract education as an array of strings (each line is one education entry) - ONLY degrees, colleges, universities, GPA, coursework\n- Extract achievements as an array of strings (awards, recognitions, accomplishments, certifications) - NOT education, NOT skills\n- If no work experience found, set is_fresher to true\n- suggested_job_titles: Based on skills and experience, suggest 3 relevant job titles (e.g., \"Full Stack Developer\", \"Python Developer\", \"Junior Software Engineer\")\n- career_suggestions: Provide 3 actionable career improvement suggestions based on current profile\n- Always include all fields even if empty\n- Do not include any text before or after the JSON`;

  const messages = [
    { role: 'system', content: 'You are a professional resume analyst and career advisor. Extract structured data from resumes and provide helpful career suggestions.' },
    { role: 'user', content: prompt + '\n\nResume text:\n' + text }
  ];

  const maxAttempts = 3;
  let lastErr = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const resp = await axios.post(OPENAI_API_URL, {
        model: 'gpt-4o-mini',
        messages,
        temperature: 0.0,
        max_tokens: 800
      }, {
        headers: { Authorization: `Bearer ${OPENAI_API_KEY}` }
      });

      const content = resp.data.choices?.[0]?.message?.content || '';
      try {
        let jsonText = content.replace(/```json\n?/g, '').replace(/```\n?/g, '');
        const jsonStart = jsonText.indexOf('{');
        const jsonEnd = jsonText.lastIndexOf('}');
        if (jsonStart >= 0 && jsonEnd > jsonStart) jsonText = jsonText.slice(jsonStart, jsonEnd + 1);
        const parsed = JSON.parse(jsonText);
        if (!Array.isArray(parsed.education)) parsed.education = parsed.education ? [parsed.education] : ['Not detected'];
        if (!Array.isArray(parsed.achievements)) parsed.achievements = parsed.achievements ? (Array.isArray(parsed.achievements) ? parsed.achievements : [parsed.achievements]) : ['Not detected'];
        if (!Array.isArray(parsed.projects)) parsed.projects = parsed.projects ? parsed.projects : ['Not detected'];
        if (typeof parsed.is_fresher !== 'boolean') parsed.is_fresher = !parsed.experience_summary || parsed.experience_summary.toLowerCase().includes('no experience') || parsed.experience_summary.toLowerCase().includes('fresher');
        parsed.source = 'openai';
        // Remove legacy match score if present (we no longer expose it)
        if (parsed.hasOwnProperty('software_engineer_match_score')) delete parsed.software_engineer_match_score;
        // Calculate ATS score for OpenAI response
        parsed.ats_score = calculateATSScore(text, parsed);
        return parsed;
      } catch (e) {
        console.warn('Failed to parse OpenAI JSON response:', e.message);
        return { raw: content, error: 'Failed to parse LLM response as JSON' };
      }
    } catch (err) {
      lastErr = err;
      const status = err?.response?.status;
      console.warn('OpenAI request failed', status || '', err?.message || '');
      if ((status === 429 || (status >= 500 && status < 600)) && attempt < maxAttempts - 1) {
        const backoff = 1000 * Math.pow(2, attempt);
        await new Promise(r => setTimeout(r, backoff));
        continue;
      }
      break;
    }
  }

  const fallback = buildMock(text);
  fallback.source = 'mock-fallback';
  fallback.notes = `Fell back to mocked analysis due to OpenAI error: ${lastErr?.response?.status || lastErr?.message || 'unknown'}`;
  return fallback;
    experience_summary = experience_summary.slice(0, 500);
}

module.exports = { analyzeResume };
