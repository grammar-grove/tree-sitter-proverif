#include <wctype.h>

#include "tree_sitter/parser.h"

// ProVerif comments nest, which a regular expression cannot match.
enum TokenType { COMMENT, UNTERMINATED_COMMENT };

void *tree_sitter_proverif_external_scanner_create(void) { return NULL; }

void tree_sitter_proverif_external_scanner_destroy(void *payload) { (void)payload; }

unsigned tree_sitter_proverif_external_scanner_serialize(void *payload, char *buffer) {
    (void)payload;
    (void)buffer;
    return 0;
}

void tree_sitter_proverif_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {
    (void)payload;
    (void)buffer;
    (void)length;
}

bool tree_sitter_proverif_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
    (void)payload;
    if (!valid_symbols[COMMENT]) {
        return false;
    }
    while (iswspace(lexer->lookahead)) {
        lexer->advance(lexer, true);
    }
    if (lexer->lookahead != '(') {
        return false;
    }
    lexer->advance(lexer, false);
    if (lexer->lookahead != '*') {
        return false;
    }
    lexer->advance(lexer, false);

    unsigned depth = 1;
    while (depth > 0) {
        if (lexer->eof(lexer)) {
            // Rejecting would rescan to the end of input from every later `(*`, which is quadratic. No rule accepts
            // this token, so it is still a parse error.
            lexer->result_symbol = UNTERMINATED_COMMENT;
            return true;
        }
        int32_t current = lexer->lookahead;
        lexer->advance(lexer, false);
        if (current == '(' && lexer->lookahead == '*') {
            lexer->advance(lexer, false);
            depth++;
        } else if (current == '*' && lexer->lookahead == ')') {
            lexer->advance(lexer, false);
            depth--;
        }
    }
    lexer->result_symbol = COMMENT;
    return true;
}
