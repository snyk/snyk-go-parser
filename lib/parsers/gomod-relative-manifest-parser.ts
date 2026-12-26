const relativePathRegex = /^\.\.?\//;

export function parseGoModRelativeManifestReplaces(
  goModFileContent?: string,
): string[] {
  const result: string[] = [];
  if (!goModFileContent) {
    return result;
  }

  let inReplaceBlock = false;
  for (const rawLine of goModFileContent.split('\n')) {
    const line = stripLineComment(rawLine).trim();
    if (!line) {
      continue;
    }

    if (inReplaceBlock) {
      const tokens = tokenize(line);
      const closes = tokens[tokens.length - 1] === ')';
      if (closes) {
        tokens.pop();
      }
      collectRelativePath(tokens, result);
      if (closes) {
        inReplaceBlock = false;
      }
      continue;
    }

    if (/^replace\s*\($/.test(line)) {
      inReplaceBlock = true;
      continue;
    }

    const match = /^replace\s+(.+)$/.exec(line);
    if (match) {
      const tokens = tokenize(match[1]);
      if (tokens[0] === '(') {
        tokens.shift();
        const closes = tokens[tokens.length - 1] === ')';
        if (closes) {
          tokens.pop();
        }
        collectRelativePath(tokens, result);
        if (!closes) {
          inReplaceBlock = true;
        }
      } else {
        collectRelativePath(tokens, result);
      }
    }
  }
  return result;
}

function collectRelativePath(tokens: string[], result: string[]): void {
  const arrow = tokens.indexOf('=>');
  if (arrow === -1 || arrow + 1 >= tokens.length) {
    return;
  }
  const filePath = tokens[arrow + 1];
  if (relativePathRegex.test(filePath)) {
    result.push(filePath);
  }
}

// Remove a // comment while respecting quoted strings.
function stripLineComment(line: string): string {
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote === '"') {
      if (ch === '\\') {
        i++;
      } else if (ch === '"') {
        quote = null;
      }
    } else if (quote === '`') {
      if (ch === '`') {
        quote = null;
      }
    } else if (ch === '"' || ch === '`') {
      quote = ch;
    } else if (ch === '/' && line[i + 1] === '/') {
      return line.slice(0, i);
    }
  }
  return line;
}

// Split a go.mod directive into tokens, unquoting double-quoted and raw string paths.
function tokenize(input: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < input.length) {
    while (i < input.length && /\s/.test(input[i])) {
      i++;
    }
    if (i >= input.length) {
      break;
    }
    if (input[i] === '(' || input[i] === ')') {
      tokens.push(input[i]);
      i++;
    } else if (input[i] === '"' || input[i] === '`') {
      const quote = input[i];
      let token = '';
      i++;
      while (i < input.length && input[i] !== quote) {
        if (quote === '"' && input[i] === '\\' && i + 1 < input.length) {
          const next = input[i + 1];
          if (next === '"' || next === '\\') {
            token += next;
          } else if (next === 't') {
            token += '\t';
          } else if (next === 'n') {
            token += '\n';
          } else {
            token += `\\${next}`;
          }
          i += 2;
        } else {
          token += input[i];
          i++;
        }
      }
      i++; // closing quote
      tokens.push(token);
    } else {
      let token = '';
      while (
        i < input.length &&
        !/\s/.test(input[i]) &&
        input[i] !== '(' &&
        input[i] !== ')'
      ) {
        token += input[i];
        i++;
      }
      tokens.push(token);
    }
  }
  return tokens;
}
