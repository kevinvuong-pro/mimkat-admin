const tsParser = require('@typescript-eslint/parser');
const prettierPlugin = require('eslint-plugin-prettier');
const perfectionist = require('eslint-plugin-perfectionist');

const customFormatRules = require('./eslint-format-rules.cjs');

const lineLengthAsc = {
  order: 'asc',
  type: 'line-length',
  fallbackSort: {
    order: 'asc',
    type: 'alphabetical',
  },
};

module.exports = [
  {
    ignores: ['.next/**', 'dist/**', 'coverage/**', 'node_modules/**', 'next-env.d.ts'],
  },
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    linterOptions: {
      noInlineConfig: true,
    },
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      prettier: prettierPlugin,
      perfectionist,
      'custom-format': customFormatRules,
    },
    rules: {
      // 1. Imports: push to top, group external vs internal with 1 blank line, sort by line-length asc -> alpha asc
      'custom-format/imports-first': 'error',
      'perfectionist/sort-imports': [
        'error',
        {
          ...lineLengthAsc,
          maxLineLength: 100,
          newlinesInside: 0,
          newlinesBetween: 1,
          sortSideEffects: false,
          internalPattern: ['^@/.*'],
          groups: [
            ['value-builtin', 'value-external', 'type-builtin', 'type-external'],
            [
              'value-internal',
              'value-parent',
              'value-sibling',
              'value-index',
              'type-internal',
              'type-parent',
              'type-sibling',
              'type-index',
            ],
            'unknown',
          ],
        },
      ],
      'perfectionist/sort-named-imports': ['error', lineLengthAsc],

      // 2. React hooks: top of function, same hook grouped, blank line between different hook groups
      'custom-format/react-hooks-order': 'error',

      // 3. Objects: sort fields (including values) by line-length asc -> alpha asc
      // Keep queryFn/mutationFn before callbacks whose TS parameter types are inferred from them
      'perfectionist/sort-objects': [
        'error',
        {
          ...lineLengthAsc,
          partitionByNewLine: false,
          partitionByComment: false,
          groups: ['unknown', 'query-fn', 'query-dependent'],
          customGroups: [
            {
              groupName: 'query-fn',
              elementNamePattern: '^(queryFn|mutationFn)$',
            },
            {
              groupName: 'query-dependent',
              elementNamePattern: '^(getNextPageParam|getPreviousPageParam|select|onSuccess|onSettled)$',
            },
          ],
        },
      ],

      // 4. JSX props: sort props (including values) by line-length asc -> alpha asc
      'perfectionist/sort-jsx-props': ['error', lineLengthAsc],

      // 5. Enums, interfaces, object types, union/intersection types
      'perfectionist/sort-enums': ['error', lineLengthAsc],
      'perfectionist/sort-interfaces': ['error', lineLengthAsc],
      'perfectionist/sort-object-types': ['error', lineLengthAsc],
      'perfectionist/sort-union-types': ['error', lineLengthAsc],
      'perfectionist/sort-intersection-types': ['error', lineLengthAsc],

      // Keep Prettier formatting 100% consistent so save-on-format never conflicts
      'prettier/prettier': 'error',
    },
  },
];
