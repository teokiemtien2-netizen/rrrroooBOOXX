// Ported & typed from AntiBoomz/BTRoblox (js/feat/sourceviewer.js) — Luau syntax tokenizer

export type LuauTokenKind =
  | 'plain'
  | 'whitespace'
  | 'keyword'
  | 'global'
  | 'member'
  | 'number'
  | 'string'
  | 'comment'
  | 'operator'
  | 'attribute';

export interface LuauToken {
  kind: LuauTokenKind;
  text: string;
}

const KEYWORDS = new Set([
  'function', 'local', 'end', 'if', 'elseif', 'else', 'then', 'repeat', 'until',
  'while', 'do', 'for', 'not', 'and', 'or', 'break', 'in', 'return',
  'continue', 'export', 'type', 'true', 'false', 'nil',
]);

const BUILTIN_GLOBALS = new Set([
  '_G', '_VERSION', 'assert', 'collectgarbage', 'delay', 'Delay', 'elapsedTime',
  'error', 'Game', 'game', 'getfenv', 'getmetatable', 'ipairs', 'loadstring',
  'next', 'pairs', 'pcall', 'plugin', 'print', 'rawequal', 'rawget', 'rawlen',
  'rawset', 'require', 'script', 'select', 'setfenv', 'setmetatable', 'settings',
  'shared', 'spawn', 'Spawn', 'stats', 'tick', 'time', 'tonumber', 'tostring',
  'typeof', 'unpack', 'wait', 'Wait', 'warn', 'workspace', 'Workspace', 'xpcall',
  'task', 'math', 'string', 'table', 'coroutine', 'bit32', 'buffer', 'utf8',
  'vector', 'os', 'CFrame', 'Vector3', 'Vector2', 'UDim2', 'UDim', 'Color3',
  'BrickColor', 'Instance', 'Enum', 'TweenInfo', 'RaycastParams', 'OverlapParams',
  'NumberSequence', 'ColorSequence', 'NumberRange', 'Rect', 'DateTime', 'Random',
]);

const LIBRARIES: Record<string, Set<string>> = {
  task: new Set(['defer', 'cancel', 'wait', 'desynchronize', 'synchronize', 'delay', 'spawn']),
  math: new Set([
    'abs', 'acos', 'asin', 'atan', 'atan2', 'ceil', 'clamp', 'cos', 'cosh', 'deg',
    'exp', 'floor', 'fmod', 'huge', 'ldexp', 'lerp', 'log', 'log10', 'map', 'max',
    'min', 'modf', 'noise', 'pi', 'pow', 'rad', 'random', 'randomseed', 'round',
    'sign', 'sin', 'sinh', 'sqrt', 'tan', 'tanh',
  ]),
  table: new Set([
    'clear', 'clone', 'concat', 'create', 'find', 'foreach', 'freeze', 'getn',
    'insert', 'isfrozen', 'maxn', 'move', 'pack', 'remove', 'sort', 'unpack',
  ]),
  string: new Set([
    'byte', 'char', 'find', 'format', 'gmatch', 'gsub', 'len', 'lower', 'match',
    'pack', 'packsize', 'rep', 'reverse', 'split', 'sub', 'unpack', 'upper',
  ]),
  CFrame: new Set([
    'Angles', 'fromAxisAngle', 'fromEulerAngles', 'fromEulerAnglesXYZ',
    'fromEulerAnglesYXZ', 'fromMatrix', 'fromOrientation', 'identity', 'lookAlong',
    'lookAt', 'new',
  ]),
  Vector3: new Set([
    'fromAxis', 'fromNormalId', 'new', 'one', 'xAxis', 'yAxis', 'zAxis', 'zero',
  ]),
  Color3: new Set(['fromHex', 'fromHSV', 'fromRGB', 'new', 'toHSV']),
  BrickColor: new Set(['Black', 'Blue', 'DarkGray', 'Green', 'New', 'palette', 'Random', 'Red', 'White', 'Yellow', 'new', 'random']),
  Instance: new Set(['fromExisting', 'new']),
};

export function tokenizeLuauLines(source: string): LuauToken[][] {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const result: LuauToken[][] = [];
  let inBlockComment = false;
  let blockEquals = 0;

  for (const line of lines) {
    const tokens: LuauToken[] = [];
    let i = 0;
    const n = line.length;
    let prevWord = '';

    while (i < n) {
      if (inBlockComment) {
        const closeTag = `]${'='.repeat(blockEquals)}]`;
        const closeIdx = line.indexOf(closeTag, i);
        if (closeIdx === -1) {
          tokens.push({ kind: 'comment', text: line.slice(i) });
          i = n;
        } else {
          tokens.push({ kind: 'comment', text: line.slice(i, closeIdx + closeTag.length) });
          i = closeIdx + closeTag.length;
          inBlockComment = false;
        }
        continue;
      }

      const ch = line[i];

      // Whitespace
      if (ch === ' ' || ch === '\t') {
        let j = i + 1;
        while (j < n && (line[j] === ' ' || line[j] === '\t')) j++;
        tokens.push({ kind: 'whitespace', text: line.slice(i, j) });
        i = j;
        continue;
      }

      // Comments (-- or --[[ ]])
      if (ch === '-' && line[i + 1] === '-') {
        const rest = line.slice(i + 2);
        const eqMatch = rest.match(/^\[(=*)\[/);
        if (eqMatch) {
          blockEquals = eqMatch[1].length;
          const closeTag = `]${'='.repeat(blockEquals)}]`;
          const closeIdx = line.indexOf(closeTag, i + 2 + eqMatch[0].length);
          if (closeIdx === -1) {
            tokens.push({ kind: 'comment', text: line.slice(i) });
            inBlockComment = true;
            i = n;
          } else {
            tokens.push({ kind: 'comment', text: line.slice(i, closeIdx + closeTag.length) });
            i = closeIdx + closeTag.length;
          }
        } else {
          tokens.push({ kind: 'comment', text: line.slice(i) });
          i = n;
        }
        continue;
      }

      // Attributes (@native, @checked)
      if (ch === '@') {
        let j = i + 1;
        while (j < n && /\w/.test(line[j])) j++;
        tokens.push({ kind: 'attribute', text: line.slice(i, j) });
        i = j;
        continue;
      }

      // Strings ('...', "...", `...`)
      if (ch === '"' || ch === "'" || ch === '`') {
        const quote = ch;
        let j = i + 1;
        while (j < n) {
          if (line[j] === '\\') {
            j += 2;
            continue;
          }
          if (line[j] === quote) {
            j++;
            break;
          }
          j++;
        }
        tokens.push({ kind: 'string', text: line.slice(i, j) });
        i = j;
        prevWord = '';
        continue;
      }

      // Numbers
      if (/\d/.test(ch) || (ch === '.' && /\d/.test(line[i + 1] || ''))) {
        const sub = line.slice(i);
        const m = sub.match(/^(?:0x[0-9a-fA-F_]+|0b[01_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?)/);
        if (m) {
          tokens.push({ kind: 'number', text: m[0] });
          i += m[0].length;
          prevWord = '';
          continue;
        }
      }

      // Identifiers / Keywords
      if (/[a-zA-Z_]/.test(ch)) {
        let j = i + 1;
        while (j < n && /\w/.test(line[j])) j++;
        const word = line.slice(i, j);
        let kind: LuauTokenKind = 'plain';
        if (KEYWORDS.has(word)) {
          kind = 'keyword';
        } else if (prevWord && LIBRARIES[prevWord]?.has(word)) {
          kind = 'member';
        } else if (BUILTIN_GLOBALS.has(word)) {
          kind = 'global';
        }
        tokens.push({ kind, text: word });
        prevWord = tokens.length >= 2 && tokens[tokens.length - 2].text === '.' ? prevWord : word;
        if (tokens.length >= 2 && tokens[tokens.length - 2].text !== '.') {
          prevWord = word;
        }
        i = j;
        continue;
      }

      // Operators & punctuation
      const two = line.slice(i, i + 2);
      if (['==', '~=', '<=', '>=', '..', '+=', '-=', '*=', '/=', '//', '::', '->'].includes(two)) {
        tokens.push({ kind: 'operator', text: two });
        i += 2;
      } else {
        tokens.push({ kind: 'operator', text: ch });
        if (ch !== '.') prevWord = '';
        i++;
      }
    }

    result.push(tokens);
  }

  return result;
}
