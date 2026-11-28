import { ContextTracker, ExternalTokenizer } from "@lezer/lr";
import {
  insertedSemi,
  space as spaceToken,
  BlockComment,
  LineComment,
  NotIn,
  NotIs,
  identifier,
  typeIdentifier,
  atIdentifier,
  comptimeIdentifier,
  Number,
  Rune,
  RawString,
  stringEnd1,
  stringEnd2,
  Boolean,
  None,
  Nil,
  primitiveWord,
  IncDecOp,
  question,
  bang,
  _return,
  _break,
  _continue,
  closeParen,
  closeBracket,
  closeBrace,
} from "./syntax.grammar.terms";

const newline = 10,
  carriageReturn = 13,
  space = 32,
  tab = 9,
  slash = 47,
  star = 42,
  dot = 46,
  pipe = 124,
  ampersand = 38,
  braceR = 125,
  bangChar = 33;

function isIdentifierChar(ch: number) {
  return (
    (ch >= 48 && ch <= 57) ||
    (ch >= 65 && ch <= 90) ||
    (ch >= 97 && ch <= 122) ||
    ch == 95 ||
    ch >= 0xa1
  );
}

function isLetter(ch: number) {
  return (ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) || ch == 95;
}

// After these tokens, a line end ends the statement.
const endsStatement = new Set([
  identifier,
  typeIdentifier,
  atIdentifier,
  comptimeIdentifier,
  Number,
  Rune,
  RawString,
  stringEnd1,
  stringEnd2,
  Boolean,
  None,
  Nil,
  primitiveWord,
  IncDecOp,
  question,
  bang,
  _return,
  _break,
  _continue,
  closeParen,
  closeBracket,
  closeBrace,
]);

// The context says what the last token was: 0 when a line end after it
// continues the statement, 1 when it ends it, and 2 after a `}`.
export const trackTokens = new ContextTracker<number>({
  start: 0,
  shift: (context, term) => {
    if (term == spaceToken || term == BlockComment || term == LineComment) return context;
    if (term == closeBrace) return 2;
    return endsStatement.has(term) ? 1 : 0;
  },
  strict: false,
});

// A line that starts with `.name` carries on a method chain from the line
// above, and a line that starts with `|`, `&&` or `||` carries on a sum type
// or a condition. After a `}`, a line that starts with `.name` is the next
// arm of a `match`, so the statement ends there, and a line that starts with
// `else` or `$else` carries on an `if`.
function continuesOnNextLine(input: { peek(n: number): number }, offset: number, context: number) {
  for (;;) {
    const ch = input.peek(offset);
    if (ch == space || ch == tab || ch == newline || ch == carriageReturn) {
      offset++;
      continue;
    }
    if (ch == slash && input.peek(offset + 1) == slash) {
      // A comment line between the two lines doesn't count.
      while (input.peek(offset) >= 0 && input.peek(offset) != newline) offset++;
      continue;
    }
    if (ch == 101 && input.peek(offset + 1) == 108 && input.peek(offset + 2) == 115 &&
        input.peek(offset + 3) == 101 && !isIdentifierChar(input.peek(offset + 4)))
      return context == 2;
    if (ch == 36 && input.peek(offset + 1) == 101) return context == 2;
    if (ch == dot) return context != 2 && isLetter(input.peek(offset + 1));
    if (ch == pipe) return true;
    if (ch == ampersand) return input.peek(offset + 1) == ampersand;
    return false;
  }
}

export const semicolon = new ExternalTokenizer(
  (input, stack) => {
    let scan = 0;
    let next = input.next;
    while (next == space || next == tab) next = input.peek(++scan);
    if (!stack.context) return;
    if (next == braceR) {
      if (stack.canShift(insertedSemi)) input.acceptToken(insertedSemi);
      return;
    }
    const atLineEnd =
      next < 0 ||
      next == newline ||
      next == carriageReturn ||
      (next == slash && (input.peek(scan + 1) == slash || input.peek(scan + 1) == star));
    if (!atLineEnd) return;
    if (next == slash && input.peek(scan + 1) == star) {
      // A block comment after the code: look for a line end after it.
      let offset = scan + 2;
      let sawNewline = false;
      for (let ch = input.peek(offset); ch >= 0; ch = input.peek(++offset)) {
        if (ch == newline) sawNewline = true;
        if (ch == star && input.peek(offset + 1) == slash) break;
      }
      if (!sawNewline) {
        offset += 2;
        while (input.peek(offset) == space || input.peek(offset) == tab) offset++;
        const after = input.peek(offset);
        if (after >= 0 && after != newline && after != carriageReturn) return;
      }
    }
    if (next >= 0 && continuesOnNextLine(input, scan, stack.context)) return;
    if (stack.canShift(insertedSemi)) input.acceptToken(insertedSemi);
  },
  { contextual: true },
);

// `x !in xs` and `x !is T` are operators, but `!inside` is `!` and a name.
export const notOperators = new ExternalTokenizer((input, stack) => {
  if (input.next != bangChar || input.peek(1) != 105) return;
  const second = input.peek(2);
  if ((second != 110 && second != 115) || isIdentifierChar(input.peek(3))) return;
  const token = second == 110 ? NotIn : NotIs;
  if (!stack.canShift(token)) return;
  input.advance(3);
  input.acceptToken(token);
});

// V comments nest, so `/* a /* b */ c */` is one comment. A Lezer token
// can't count, so this tokenizer does.
export const blockComments = new ExternalTokenizer((input) => {
  if (input.next != slash || input.peek(1) != star) return;
  input.advance(2);
  let depth = 1;
  for (let next: number = input.next; next >= 0; next = input.next) {
    if (next == slash && input.peek(1) == star) {
      input.advance(2);
      depth++;
    } else if (next == star && input.peek(1) == slash) {
      input.advance(2);
      if (--depth == 0) break;
    } else {
      input.advance();
    }
  }
  input.acceptToken(BlockComment);
});
