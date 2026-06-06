import { GoogleGenAI } from '@google/genai';
import { execSync } from 'child_process';
import fs from 'fs';

async function reviewPR() {
  const prNumber = process.env.PR_NUMBER;
  const apiKey = process.env.GEMINI_API_KEY;
  const githubToken = process.env.GITHUB_TOKEN;

  if (!prNumber || !apiKey || !githubToken) {
    console.log('Skipping PR review due to missing environment variables.');
    return;
  }

  console.log(`Starting review for PR #${prNumber}...`);

  // Simple diff using git (Assumes we are in the context of a PR)
  let diffContent = '';
  try {
    const baseSha = process.env.BASE_SHA;
    if (baseSha) {
      execSync(`git fetch origin ${baseSha}`);
      diffContent = execSync(`git diff ${baseSha}...HEAD`).toString('utf8');
    } else {
      execSync('git fetch origin main');
      diffContent = execSync('git diff origin/main...HEAD').toString('utf8');
    }
  } catch (e) {
    console.error('Failed to get git diff:', e);
    return;
  }

  if (!diffContent.trim()) {
    console.log('No changes found in diff.');
    return;
  }

  // Truncate diff if too large
  if (diffContent.length > 50000) {
    diffContent = diffContent.substring(0, 50000) + '\n... [Diff truncated]';
  }

  const ai = new GoogleGenAI({ apiKey });
  const prompt = `
You are an expert AI Documentation Agent and Code Reviewer.
Analyze the following Git diff for a Pull Request.

Tasks:
1. Summarize the changes (What was added, modified, or removed?).
2. Detect if there are any architectural modifications (e.g., new dependencies, new services, changes to database schemas, or changes in how modules interact).
3. If there are architectural modifications, specify what documentation or diagrams will need to be updated.
4. Provide a brief, constructive review of the code quality.

Git Diff:
\`\`\`diff
${diffContent}
\`\`\`

Format your response in Markdown, suitable to be posted as a PR comment.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    const reviewComment = response.text || 'No review generated.';

    const repo = process.env.GITHUB_REPOSITORY;
    if (repo) {
      console.log('Posting review comment to GitHub PR...');
      const payload = JSON.stringify({ body: reviewComment });

      const response = await fetch(`https://api.github.com/repos/${repo}/issues/${prNumber}/comments`, {
        method: 'POST',
        headers: {
          'Authorization': `token ${githubToken}`,
          'Accept': 'application/vnd.github.v3+json',
          'Content-Type': 'application/json'
        },
        body: payload
      });

      if (!response.ok) {
        console.error(`Failed to post comment: ${response.status} ${response.statusText}`);
      } else {
        console.log('Comment posted successfully.');
      }
    } else {
      console.log('GITHUB_REPOSITORY not set. Review output:');
      console.log(reviewComment);
    }
  } catch (error) {
    console.error('Error during PR review with Gemini:', error);
  }
}

reviewPR().catch(console.error);
