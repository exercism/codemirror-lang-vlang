// The keywords, built-in functions and types offered by completion. The
// module members are in `vlib-members.ts`, generated from vlib.

export const keywords = [
  "as", "asm", "assert", "atomic", "break", "const", "continue", "defer", "else", "enum",
  "false", "fn", "for", "go", "goto", "if", "implements", "import", "in", "interface", "is",
  "isreftype", "lock", "match", "module", "mut", "nil", "none", "or", "pub", "return",
  "rlock", "select", "shared", "sizeof", "spawn", "static", "struct", "true", "type",
  "typeof", "union", "unsafe", "volatile", "__global", "__offsetof",
];

export const builtinFunctions = [
  "print", "println", "eprint", "eprintln", "panic", "exit", "error", "error_with_code",
  "dump", "free", "isnil", "malloc", "memdup", "print_backtrace", "arguments",
];

export const builtinTypes = [
  "bool", "string", "rune", "byte", "u8", "u16", "u32", "u64", "usize", "i8", "i16",
  "int", "i32", "i64", "isize", "f32", "f64", "voidptr", "byteptr", "charptr", "any",
  "map", "chan", "thread", "IError", "Error",
];
