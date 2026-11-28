// The fixed names offered by completion. They come from V's documentation and
// vlib (https://modules.vlang.io).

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

type Member = [string, string];

const fns = (names: string) => names.split(/\s+/).filter(Boolean).map((n): Member => [n, "function"]);
const consts = (names: string) => names.split(/\s+/).filter(Boolean).map((n): Member => [n, "constant"]);
const types = (names: string) => names.split(/\s+/).filter(Boolean).map((n): Member => [n, "type"]);

export const moduleMembers: { [module: string]: Member[] } = {
  arrays: fns(`
    append binary_search carray_to_varray chunk chunk_while concat copy distinct each
    each_indexed filter_indexed find_first find_last flat_map flat_map_indexed flatten
    fold fold_indexed group group_by idx_max idx_min index_of_first index_of_last
    join_to_string lower_bound map_indexed map_of_counts map_of_indexes max merge min
    partition reduce reduce_indexed reverse_iterator rotate_left rotate_right sum uniq
    uniq_all_repeated uniq_only uniq_only_repeated upper_bound window
  `),
  strings: [
    ...fns(`
      new_builder repeat repeat_string dice_coefficient levenshtein_distance
      levenshtein_distance_percentage hamming_distance hamming_similarity
      jaro_similarity jaro_winkler_similarity split_capital find_between_pair_u8
      find_between_pair_rune find_between_pair_string wrap
    `),
    ...types("Builder"),
  ],
  math: [
    ...fns(`
      abs acos acosh asin asinh atan atan2 atanh cbrt ceil clamp copysign cos cosh cot
      degrees digits divide_euclid divide_floored divide_truncated egcd erf erfc exp exp2
      expm1 factorial floor fmod frexp gamma gcd hypot inf is_finite is_inf is_nan lcm
      ldexp log log10 log1p log2 log_factorial log_gamma log_n max min modf nan nextafter
      pow powi radians round round_sig round_to_even sign signbit sin sincos sinh sqrt
      sqrtf sqrti tan tanh trunc
    `),
    ...consts(`
      e pi pi_2 pi_4 tau phi sqrt2 sqrt_e sqrt_pi sqrt_phi ln2 ln10 log2_e log10_e
      max_i8 min_i8 max_i16 min_i16 max_i32 min_i32 max_i64 min_i64 max_u8 max_u16
      max_u32 max_u64 max_f32 max_f64 smallest_non_zero_f32 smallest_non_zero_f64
    `),
  ],
  os: [
    ...fns(`
      abs_path base chdir chmod cp cp_all create dir executable execute exists exists_in_system
      expand_tilde_to_home file_ext file_name file_size get_line get_lines get_lines_joined
      getenv getenv_opt getpid getwd glob home_dir input input_opt is_abs_path is_dir
      is_dir_empty is_executable is_file is_link is_readable is_writable join_path
      join_path_single ls mkdir mkdir_all mv mv_by_cp open open_append open_file quoted_path
      read_bytes read_file read_lines real_path rm rmdir rmdir_all setenv system temp_dir
      unsetenv user_os walk walk_ext write_file write_file_array
    `),
    ...consts("args"),
    ...types("File Result"),
  ],
};
