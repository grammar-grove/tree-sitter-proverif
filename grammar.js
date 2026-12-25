/**
 * @file ProVerif's typed pi calculus grammar for tree-sitter
 * @author Marian Buschsieweke <marian.buschsieweke@posteo.net>
 * @license 0BSD
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

// Helper for what is seq+() and seq() in the appendix
const _seq1 = (separator, rule) => seq(rule, repeat(seq(separator, rule)));
const _seq = (separator, rule) => optional(_seq1(separator, rule));

// Binding strength, loosest first. Constructs with an open body (`if`, `let`, `new`, ...) have none, so an operator
// after the body belongs to the body.
const PREC = { before: 1, or: 2, and: 3, equal: 4, compare: 5, plus: 6 };

// `operand infix operand` for every infix symbol.
const binary = ($, operand) =>
  [
    [prec.right, PREC.or, "||"],
    [prec.right, PREC.and, "&&"],
    [prec.left, PREC.equal, "="],
    [prec.left, PREC.equal, "<>"],
    [prec.left, PREC.compare, "<="],
    [prec.left, PREC.compare, ">="],
    [prec.left, PREC.compare, "<"],
    [prec.left, PREC.compare, ">"],
  ].map(([assoc, level, operator]) => assoc(level, seq(operand, alias(operator, $.infix), operand)));

// Natural number arithmetic: `M + 1`, `M - 1` and `1 + M`.
const arithmetic = ($, operand) => [
  prec.left(PREC.plus, seq(operand, choice("+", "-"), $.nat)),
  prec.right(PREC.plus, seq($.nat, "+", operand)),
];

export default grammar({
  name: "proverif",

  extras: ($) => [/\s/, $.comment],

  // `(* ... *)` comments nest and are matched by the external scanner.
  externals: ($) => [$.comment, $._unterminated_comment],

  conflicts: ($) => [
    [$.pterm_function_call, $.pterm],
    [$._typedecl, $.nidecl],
    [$.process_function_call, $.process_final_item],
  ],

  reserved: {
    global: ($) => [
      "among",
      "axiom",
      "channel",
      "choice",
      "clauses",
      "const",
      "def",
      "diff",
      "do",
      "elimtrue",
      "else",
      "equation",
      "equivalence",
      "event",
      "expand",
      "fail",
      "for",
      "forall",
      "foreach",
      "free",
      "fun",
      "get",
      "if",
      "implementation",
      "in",
      "inj-event",
      "insert",
      "lemma",
      "let",
      "letfun",
      "letproba",
      "new",
      "noninterf",
      "noselect",
      "not",
      "nounif",
      "or",
      "otherwise",
      "out",
      "param",
      "phase",
      "pred",
      "proba",
      "process",
      "proof",
      "public_vars",
      "putbegin",
      "query",
      "reduc",
      "restriction",
      "secret",
      "select",
      "set",
      "suchthat",
      "sync",
      "table",
      "then",
      "type",
      "weaksecret",
      "yield",
    ],
  },
  word: ($) => $.ident,
  rules: {
    source_file: ($) =>
      seq(
        repeat($.decl),
        optional(seq(choice(seq("process", $.process), seq("equivalence", $.process, $.process)), optional("."))),
      ),

    binding: ($) => _seq1(";", $._binding),
    _binding: ($) => choice(seq("!", $.nat, "=", $.gterm), seq($.ident, "=", $.gterm)),

    // From Appendix A in the manual. `~` starts the names ProVerif prints in traces.
    ident: ($) => token(/~?[A-Za-z][A-Za-z0-9_'À-ÖØ-öø-ÿ]*/),
    nat: ($) => /\d+/,
    int: ($) => /-?\d+/,
    // The projection destructors of a data constructor, such as `1-proj-pair`.
    projection: ($) => /\d+-proj-[A-Za-z0-9][A-Za-z0-9_'-]*/,
    typeid: ($) => choice($.ident, "channel"),
    // A leaf, `name`, `name = value` or `name = {a, b}`.
    option: ($) =>
      seq($._option_word, optional(seq("=", choice($._option_word, seq("{", _seq1(",", $._option_word), "}"))))),
    _option_word: ($) => alias($.ident, "word"),
    options: ($) => seq("[", _seq1(",", $.option), "]"),

    // Figure A.1
    term_function_call: ($) => seq(field("name", $.ident), "(", _seq(",", $.term), ")"),
    term: ($) =>
      choice(
        $.ident,
        $.nat,
        "fail",
        seq("(", _seq(",", $.term), ")"),
        $.term_function_call,
        seq($.projection, "(", $.term, ")"),
        seq(choice("choice", "diff"), "[", $.term, ",", $.term, "]"),
        ...arithmetic($, $.term),
        ...binary($, $.term),
        seq("not", "(", $.term, ")"),
      ),
    pterm_function_call: ($) => seq(field("name", $.ident), "(", _seq(",", $.pterm), ")"),
    pterm: ($) =>
      choice(
        $.ident,
        $.nat,
        seq("(", _seq(",", $.pterm), ")"),
        $.pterm_function_call,
        seq($.projection, "(", $.pterm, ")"),
        seq(choice("choice", "diff"), "[", $.pterm, ",", $.pterm, "]"),
        ...arithmetic($, $.pterm),
        ...binary($, $.pterm),
        seq("not", "(", $.pterm, ")"),
        prec.right(seq("new", $.ident, optional($._new_arguments), ":", $.typeid, ";", $.pterm)),
        prec.right(seq($.ident, "<-R", $.typeid, ";", $.pterm)),
        prec.right(seq("if", $.pterm, "then", $.pterm, optional(seq("else", $.pterm)))),
        prec.right(seq("let", $.pattern, "=", $.pterm, "in", $.pterm, optional(seq("else", $.pterm)))),
        prec.right(seq(choice($.ident, "_"), optional(seq(":", $.typeid)), "<-", $.pterm, ";", $.pterm)),
        prec.right(seq("let", $.typedecl, "suchthat", $.pterm, "in", $.pterm, optional(seq("else", $.pterm)))),
        prec.right(seq("insert", $.ident, "(", _seq(",", $.pterm), ")", ";", $.pterm)),
        prec.right(
          seq(
            "get",
            $.ident,
            "(",
            _seq(",", $.pattern),
            ")",
            optional(seq("suchthat", $.pterm)),
            optional($.options),
            "in",
            $.pterm,
            optional(seq("else", $.pterm)),
          ),
        ),
        prec.right(
          seq("event", $.ident, optional(seq("(", _seq(",", $.pterm), ")")), optional($._new_arguments), ";", $.pterm),
        ),
      ),
    _new_arguments: ($) => seq("[", _seq(",", $.ident), "]"),
    pattern: ($) =>
      choice(
        seq(choice($.ident, "_"), optional(seq(":", $.typeid))),
        $.nat,
        prec.left(PREC.plus, seq($.pattern, "+", $.nat)),
        prec.right(PREC.plus, seq($.nat, "+", $.pattern)),
        seq("(", _seq(",", $.pattern), ")"),
        seq($.ident, "(", _seq(",", $.pattern), ")"),
        seq(choice("choice", "diff"), "[", $.pattern, ",", $.pattern, "]", optional(seq(":", $.typeid))),
        seq("=", $.pterm),
      ),
    mayfailterm: ($) => $.term,
    _typedecl: ($) => seq(_seq1(",", $.ident), ":", $.typeid),
    typedecl: ($) => _seq1(",", $._typedecl),
    // The parameters of a `let` or `letfun` macro may accept failure.
    _macro_typedecl: ($) => _seq1(",", $._failtypedecl),
    _macro_parameters: ($) => seq("(", optional(alias($._macro_typedecl, $.typedecl)), ")"),
    _failtypedecl: ($) => seq(_seq1(",", $.ident), ":", $.typeid, optional(seq("or", "fail"))),
    failtypedecl: ($) => _seq1(",", $._failtypedecl),

    // Figure A.2
    type_def: ($) => seq("type", field("name", $.ident), optional($.options), "."),
    function_macro_def: ($) => seq("letfun", field("name", $.ident), optional($._macro_parameters), "=", $.pterm, "."),
    function_def: ($) =>
      seq(
        "fun",
        field("name", $.ident),
        "(",
        _seq(",", $.typeid),
        ")",
        ":",
        $.typeid,
        optional(seq("reduc", $.mayfailreduc)),
        optional($.options),
        ".",
      ),
    /* These statements are CryptoVerif syntax. The ProVerif tool will tolerate
     * those statements to allow sharing code between CryptoVerif and ProVerif,
     * but there body is effectively ignored by ProVerif. */
    decl_cryptoverif: ($) =>
      choice(
        seq("proba", $.ident, optional(seq("(", optional($._opaque_arguments), ")")), optional($.options), "."),
        seq(
          "letproba",
          $.ident,
          optional(seq("(", optional($._opaque_arguments), ")")),
          "=",
          repeat1($._opaque_formula),
          ".",
        ),
        seq("implementation", repeat1($._opaque_annotations), "."),
        seq("proof", "{", optional($.proof), "}"),
        seq("def", $.ident, "(", _seq(",", $.typeid), ")", "{", repeat($.decl), "}"),
        seq("expand", $.ident, "(", _seq(",", $.typeid), ")", "."),
      ),
    _opaque_arguments: ($) => token(prec(-1, /[^)]+/)),
    // A dot inside a number does not end the declaration, nor does one inside a string or a comment. The text is split
    // at whitespace and `(`, where the scanner gets to read a comment.
    _opaque_formula: ($) => choice(token(prec(-1, /([^.(\s]|\.[0-9])+/)), "("),
    _opaque_annotations: ($) => choice(token(prec(-1, /([^."(\s]|"([^"\\]|\\.)*")+/)), "("),
    decl_pred: ($) =>
      seq("pred", field("name", $.ident), optional(seq("(", _seq(",", $.typeid), ")")), optional($.options), "."),
    decl_table: ($) => seq("table", field("name", $.ident), "(", _seq(",", $.typeid), ")", "."),
    decl_process_macro: ($) => seq("let", field("name", $.ident), optional($._macro_parameters), "=", $.process, "."),
    decl_event: ($) => seq("event", field("name", $.ident), optional(seq("(", _seq(",", $.typeid), ")")), "."),
    decl_query: ($) => seq("query", optional(seq($.typedecl, ";")), $.query, optional($.options), "."),
    decl_channel: ($) => seq("channel", _seq1(",", $.ident), "."),
    decl_free: ($) => seq("free", _seq1(",", $.ident), ":", $.typeid, optional($.options), "."),
    decl_const: ($) => seq("const", _seq1(",", $.ident), ":", $.typeid, optional($.options), "."),
    decl: ($) =>
      choice(
        $.type_def,
        $.decl_channel,
        $.decl_free,
        $.decl_const,
        $.function_macro_def,
        seq("reduc", $.eqlist, optional($.options), "."),
        $.function_def,
        seq("equation", $.eqlist, optional($.options), "."),
        $.decl_pred,
        $.decl_table,
        $.decl_process_macro,
        seq("set", $.name, "=", $.value, "."),
        $.decl_event,
        $.decl_query,
        seq(choice("axiom", "restriction", "lemma"), optional(seq($.typedecl, ";")), $.lemma, optional($.options), "."),
        seq("noninterf", optional(seq($.typedecl, ";")), _seq(",", $.nidecl), "."),
        seq("weaksecret", $.ident, "."),
        seq("not", optional(seq($.typedecl, ";")), $.gterm, "."),
        seq(
          choice("select", "noselect", "nounif"),
          optional(seq($.typedecl, ";")),
          $.nounifdecl,
          optional(seq("/", $.int)),
          optional(seq("[", _seq1(",", $.nounifoption), "]")),
          ".",
        ),
        seq("elimtrue", optional(seq($.failtypedecl, ";")), $.term, "."),
        seq("clauses", $.clauses, "."),
        seq("param", _seq1(",", $.ident), optional($.options), "."),
        $.decl_cryptoverif,
      ),
    nidecl: ($) => seq($.ident, optional(seq("among", "(", _seq1(",", $.term), ")"))),
    /* CryptoVerif-only syntax is ignored in ProVerif */
    proof: ($) => repeat1(choice(token(prec(-1, /([^}("\s]|"([^"\\]|\\.)*")+/)), "(")),
    name: ($) => $.ident,
    value: ($) => choice($.ident, $.int, $.string, "true", "false"),
    string: ($) => token(seq('"', repeat(choice(/[^"\\]/, /\\./)), '"')),

    // Figure A.3
    equality: ($) =>
      choice(
        // The same level as the infix `=`, so that both readings are kept and the one that fits wins.
        prec.dynamic(1, prec.left(PREC.equal, seq($.term, "=", $.term))),
        seq("let", $.ident, "=", $.term, "in", $.equality),
        seq($.ident, "<-", $.term, ";", $.equality),
      ),
    mayfailequality: ($) =>
      choice(
        seq($.ident, "(", _seq(",", $.mayfailterm), ")", "=", $.mayfailterm),
        seq("let", $.ident, "=", $.term, "in", $.mayfailequality),
        seq($.ident, "<-", $.term, ";", $.mayfailequality),
      ),
    _eqlist: ($) => seq(optional(seq("forall", $.typedecl, ";")), $.equality),
    eqlist: ($) => seq(_seq1(";", $._eqlist), optional(";")),
    _mayfailreduc: ($) => seq(optional(seq("forall", $.failtypedecl, ";")), $.mayfailequality),
    mayfailreduc: ($) => _seq1("otherwise", $._mayfailreduc),

    // Figure A.4
    _query: ($) =>
      choice(
        seq($.gterm, optional($._public_vars)),
        prec.right(seq("secret", $.ident, optional($._public_vars), optional($.options))),
        seq("putbegin", choice("event", "inj-event"), ":", _seq1(",", $.ident)),
      ),
    _public_vars: ($) => seq("public_vars", _seq1(",", $.ident)),
    query: ($) => seq(_seq1(";", $._query), optional(";")),
    lemma: ($) =>
      prec.right(
        seq(
          $.gterm,
          optional(
            seq(
              "for",
              "{",
              choice($._public_vars, seq("secret", $.ident, optional($._public_vars), "[", "real_or_random", "]")),
              "}",
            ),
          ),
          optional(seq(";", optional($.lemma))),
        ),
      ),
    gterm_function_call: ($) =>
      prec.right(seq(field("name", $.ident), "(", _seq(",", $.gterm), ")", optional($._phase), optional($._at))),
    _phase: ($) => seq("phase", $.nat),
    _at: ($) => seq("@", $.ident),
    gterm: ($) =>
      choice(
        $.ident,
        $.nat,
        seq("(", _seq(",", $.gterm), ")"),
        $.gterm_function_call,
        seq(choice("choice", "diff"), "[", $.gterm, ",", $.gterm, "]"),
        ...binary($, $.gterm),
        ...arithmetic($, $.gterm),
        prec.right(
          seq(choice("event", "inj-event", "table"), "(", _seq(",", $.gterm), ")", optional($._phase), optional($._at)),
        ),
        seq("not", "(", $.gterm, ")"),
        prec.right(PREC.before, seq($.gterm, "==>", $.gterm)),
        prec.right(seq("new", $.ident, optional(seq("[", optional($.binding), "]")))),
        prec.right(seq("let", $.ident, "=", $.gterm, "in", $.gterm)),
        prec.right(seq($.ident, "<-", $.gterm, ";", $.gterm)),
      ),

    // Figure A.6
    nounifdecl: ($) =>
      choice(
        seq("let", $.ident, "=", $.gformat, "in", $.nounifdecl),
        seq($.ident, "<-", $.gformat, ";", $.nounifdecl),
        $.ident,
        seq($.gformat_function_call, optional($._phase)),
        seq(choice("event", "table"), "(", _seq(",", $.gformat), ")", optional($._phase)),
      ),
    gformat_function_call: ($) => seq(field("name", $.ident), "(", _seq(",", $.gformat), ")"),
    gformat: ($) =>
      choice(
        $.ident,
        $.nat,
        seq("*", $.ident),
        $.gformat_function_call,
        seq(choice("choice", "diff"), "[", $.gformat, ",", $.gformat, "]"),
        ...arithmetic($, $.gformat),
        seq("not", "(", _seq(",", $.gformat), ")"),
        seq("(", _seq(",", $.gformat), ")"),
        prec.right(seq("new", $.ident, optional(seq("[", optional(alias($._fbinding, $.binding)), "]")))),
        prec.right(seq("let", $.ident, "=", $.gformat, "in", $.gformat)),
        prec.right(seq($.ident, "<-", $.gformat, ";", $.gformat)),
      ),
    _fbinding: ($) => _seq1(";", choice(seq("!", $.nat, "=", $.gformat), seq($.ident, "=", $.gformat))),
    nounifoption: ($) =>
      choice(
        "hypothesis",
        "conclusion",
        "ignoreAFewTimes",
        seq("inductionOn", "=", $.ident),
        seq("inductionOn", "=", "{", _seq1(",", $.ident), "}"),
        $.option,
      ),

    // Figure A.7
    clauses: ($) =>
      seq(optional(seq("forall", $.failtypedecl, ";")), $.clause, optional(seq(";", optional($.clauses)))),
    clause: ($) => choice($.term, seq($.term, "->", $.term), seq($.term, "<->", $.term), seq($.term, "<=>", $.term)),

    // Figure A.8
    process_input: ($) => seq("in", "(", $.pterm, ",", $.pattern, ")", optional($.options)),
    process_output: ($) => seq("out", "(", $.pterm, ",", $.pterm, ")"),
    process_new: ($) => seq("new", $.ident, optional($._new_arguments), ":", $.typeid),
    process_item: ($) =>
      prec.right(
        choice(
          seq($.ident, "<-R", $.typeid),
          $.process_input,
          // CryptoVerif closes an implementation block after an output.
          seq($.process_output, optional("}")),
          $.process_new,
          seq(choice($.ident, "_"), optional(seq(":", $.typeid)), "<-", $.pterm),
          seq("insert", $.ident, "(", _seq(",", $.pterm), ")"),
          seq("event", $.ident, optional(seq("(", _seq(",", $.pterm), ")")), optional($._new_arguments)),
          seq("phase", $.nat),
          seq("sync", $.nat, optional(seq("[", $.tag, "]"))),
        ),
      ),
    process_function_call: ($) => seq(field("name", $.ident), "(", _seq(",", $.pterm), ")", optional($._sync_tag)),
    // `[sync: no tag prefix]` or `[sync: tag prefix name]` after a macro call.
    _sync_tag: ($) => seq("[", "sync", ":", repeat1($.ident), "]"),
    process_final_item: ($) => choice("0", "yield", $.process_function_call, seq($.ident, optional($._sync_tag))),
    process_replication: ($) =>
      choice(
        // As in ProVerif: `!` binds tighter than `|`, and `|` tighter than a `;`, `in` or `else` body ends.
        prec.right(1, seq($.process, "|", $.process)),
        prec(2, seq("!", $.process)),
        prec(2, seq("!", $.ident, "<=", $.ident, $.process)),
      ),
    process_let: ($) =>
      prec.right(
        choice(
          seq("let", $.pattern, "=", $.pterm, optional($._in_process)),
          seq("let", $.typedecl, "suchthat", $.pterm, optional($.options), optional($._in_process)),
        ),
      ),
    _in_process: ($) => prec.right(seq("in", $.process, optional(seq("else", $.process)))),
    process_foreach: ($) => prec(2, seq("foreach", $.ident, "<=", $.ident, "do", $.process)),
    process_get: ($) =>
      prec.right(
        seq(
          "get",
          $.ident,
          "(",
          _seq(",", $.pattern),
          ")",
          optional(seq("suchthat", $.pterm)),
          optional($.options),
          optional($._in_process),
        ),
      ),
    // `Name [x>f, y<g] {` before a process starts a CryptoVerif implementation block, which ProVerif ignores.
    annotation: ($) =>
      seq(field("name", $.ident), optional(seq("[", _seq1(",", seq($.ident, choice(">", "<"), $.ident)), "]")), "{"),
    process: ($) =>
      choice(
        seq($.annotation, $.process),
        prec.right(seq($.process_item, optional(seq(";", $.process)))),
        $.process_final_item,
        $.process_let,
        $.process_foreach,
        $.process_get,
        prec.right(seq("if", $.pterm, "then", $.process, optional(seq("else", $.process)))),
        seq("(", $.process, ")"),
        $.process_replication,
      ),

    // Add missing tag (not defined in appedix)
    tag: ($) => $.ident,
  },
});
