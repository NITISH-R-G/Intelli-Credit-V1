import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

async function generateDocs() {
  console.log('Generating documentation...');

  if (!fs.existsSync('architecture.json')) {
    console.error('architecture.json not found. Run analyze-architecture.ts first.');
    process.exit(1);
  }

  const architecture = JSON.parse(fs.readFileSync('architecture.json', 'utf8'));

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.log('No GEMINI_API_KEY found, creating a basic markdown README locally.');
    createBasicReadme(architecture);
    return;
  }

  const ai = new GoogleGenAI({ apiKey });

  const prompt = `
You are an expert AI Documentation Agent. I have analyzed a repository and generated this architecture summary:
\`\`\`json
${JSON.stringify(architecture, null, 2)}
\`\`\`

Based on this, generate a comprehensive, world-class README.md.
It MUST contain:
- Project overview
- Key features
- Technology stack
- Architecture overview
- A Mermaid.js diagram representing the architecture and dependencies (wrap in \`\`\`mermaid)
- Setup and Installation instructions
- Usage instructions
- Available Scripts

Write the entire README.md content below.
  `;

  try {
    console.log('Calling Gemini API for README generation...');
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    let readmeContent = response.text || '';

    // Clean up if the model wrapped it in markdown code blocks
    if (readmeContent.startsWith('```markdown')) {
      readmeContent = readmeContent.replace(/^```markdown\n/, '').replace(/\n```$/, '');
    } else if (readmeContent.startsWith('```')) {
        readmeContent = readmeContent.replace(/^```\n/, '').replace(/\n```$/, '');
    }

    fs.writeFileSync('README.md', readmeContent);
    console.log('README.md generated successfully using Gemini API.');

    // Create docs dir if it doesn't exist
    if (!fs.existsSync('docs')) {
        fs.mkdirSync('docs');
    }

    fs.writeFileSync('docs/architecture.md', `# Architecture\n\nGenerated automatically.\n\n## Structure\n\n\`\`\`json\n${JSON.stringify(architecture.directoryStructure, null, 2)}\n\`\`\``);

  } catch (error) {
    console.error('Error generating docs with Gemini:', error);
    console.log('Falling back to basic README generation.');
    createBasicReadme(architecture);
  }
}

function createBasicReadme(architecture: any) {
  const newContent = `
## Auto-Generated Architecture Summary

### Technology Stack
${architecture.frameworks.map((f: string) => `- ${f}`).join('\n')}

### Architecture Diagram
\`\`\`mermaid
graph TD
  A[Frontend Vite/React] --> B[Backend Server Express]
  B --> C[Gemini AI]
\`\`\`

### Scripts
${Object.entries(architecture.scripts).map(([name, script]) => `- \`${name}\`: ${script}`).join('\n')}
`;

  if (fs.existsSync('README.md')) {
    let existingContent = fs.readFileSync('README.md', 'utf8');
    // Remove old auto-generated summary if it exists
    existingContent = existingContent.split('## Auto-Generated Architecture Summary')[0];
    fs.writeFileSync('README.md', existingContent.trim() + '\n\n' + newContent.trim() + '\n');
    console.log('Appended architecture summary to existing README.md.');
  } else {
    fs.writeFileSync('README.md', `# ${architecture.project}\n\n` + newContent.trim() + '\n');
    console.log('Basic README.md created.');
  }
}

generateDocs().catch(console.error);
