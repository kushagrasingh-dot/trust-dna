// Pattern-based screening. Runs entirely in the browser. It cannot tell whether a message is true.
export const RULES = [
  { id: 'urgency', weight: 2, title: 'Pressure to act quickly',
    why: 'Rushing you leaves no time to check with the person.',
    patterns: [/\burgent(ly)?\b/gi, /\bimmediate(ly)?\b/gi, /\bright (now|away)\b/gi, /\basap\b/gi, /\bwithin \d+ ?(min(ute)?s?|hours?|hrs?)\b/gi, /\bbefore (it'?s )?too late\b/gi, /\b(act|hurry|reply) (now|fast|quickly)\b/gi, /\bjaldi\b/gi, /\babhi (bhej|karo|kar do)\w*/gi, /\blast chance\b/gi] },
  { id: 'money', weight: 2, title: 'A request for money',
    why: 'Most impersonation scams end in a payment.',
    patterns: [/\b(send|transfer|pay|deposit|wire|lend)\b[^.!?\n]{0,30}?(money|amount|cash|funds|fees?|₹ ?\d[\d,]*|rs\.? ?\d[\d,]*|\$ ?\d[\d,]*|\d{3,}[\d,]*)/gi, /\bgift ?cards?\b/gi, /\b(bitcoin|crypto|usdt)\b/gi, /\bupi (id|pin)\b/gi, /\bscan (this|the) (qr|code)\b/gi, /\bpaise? (bhej|transfer)\w*/gi] },
  { id: 'secrets', weight: 3, title: 'A request for codes or passwords',
    why: 'Genuine contacts and banks do not need your OTP, PIN or password.',
    patterns: [/\b(otp|one[- ]time (password|code|pin))\b/gi, /\b(password|passcode|cvv|atm pin|upi pin)\b/gi, /\bverification code\b/gi, /\b(6|six)[- ]digit code\b/gi, /\b(anydesk|teamviewer|screen ?share)\b/gi] },
  { id: 'secrecy', weight: 2, title: 'Asking you to keep it quiet',
    why: 'Secrecy stops you from asking someone who might spot the problem.',
    patterns: [/\b(don'?t|do not) (tell|call|inform|mention)\b[^.!?\n]{0,25}/gi, /\bkeep (this|it) (a )?(secret|between us|private|confidential)\b/gi, /\bkisi ko (mat|nahi) (batana|bolna)\b/gi] },
  { id: 'identity', weight: 2, title: 'A new number or unusual channel',
    why: '“This is my new number” is a common way to pose as a relative.',
    patterns: [/\b(my )?new (phone )?number\b/gi, /\b(lost|broke|broken) my phone\b/gi, /\bphone (is )?(broken|dead|damaged)\b/gi, /\b(friend'?s|someone else'?s) (phone|number)\b/gi, /\bcan'?t (talk|take calls|call)\b/gi] },
  { id: 'threat', weight: 2, title: 'Threats or alarming claims',
    why: 'Fear of arrest, blocked accounts or an emergency pushes people to comply.',
    patterns: [/\b(digital )?arrest(ed)?\b/gi, /\b(account|sim|card) (will be |is |has been )?(blocked|suspended|frozen|deactivated)\b/gi, /\b(police|cbi|customs|court) (case|notice|complaint|officer)\b/gi, /\b(accident|hospital|emergency|kidnapp?ed)\b/gi, /\blegal action\b/gi] },
  { id: 'reward', weight: 1, title: 'An unexpected reward or offer',
    why: 'Prizes and easy earnings are common bait.',
    patterns: [/\b(you (have )?won|lottery|jackpot|prize|cash ?back)\b/gi, /\b(guaranteed|double) (returns?|money|income)\b/gi, /\bwork from home\b[^.!?\n]{0,30}\b(earn|daily)\b/gi] },
  { id: 'link', weight: 2, title: 'A link or account step to inspect',
    why: 'Shortened or look-alike links can lead to fake sign-in pages.',
    patterns: [/\bhttps?:\/\/(\d{1,3}\.){3}\d{1,3}\S*/gi, /\b(https?:\/\/)?(bit\.ly|tinyurl\.com|t\.co|cutt\.ly|rb\.gy|is\.gd)\/\S+/gi, /\bhttp:\/\/\S+/gi, /\b\S+\.apk\b/gi, /\bclick (on )?(this|the|below) ?(link)?\b/gi, /\b(update|complete|verify) (your )?(kyc|pan|account)\b/gi] },
];

export function checkMessage(text) {
  const found = [];
  const ranges = [];
  for (const rule of RULES) {
    const matches = [];
    for (const p of rule.patterns) {
      for (const m of text.matchAll(p)) {
        matches.push(m[0].trim());
        ranges.push([m.index, m.index + m[0].length]);
      }
    }
    if (matches.length) found.push({ id: rule.id, title: rule.title, why: rule.why, weight: rule.weight, matches: [...new Set(matches)] });
  }
  const score = found.reduce((s, f) => s + f.weight, 0);
  const level = score === 0 ? 'none' : score <= 2 ? 'some' : score <= 4 ? 'caution' : 'high';
  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [a, b] of ranges) {
    const last = merged.at(-1);
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }
  const segments = [];
  let at = 0;
  for (const [a, b] of merged) {
    if (a > at) segments.push({ text: text.slice(at, a), flag: false });
    segments.push({ text: text.slice(a, b), flag: true });
    at = b;
  }
  if (at < text.length) segments.push({ text: text.slice(at), flag: false });
  return { level, score, found, segments };
}
